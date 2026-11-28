/* Shared logic (browser + node): time helpers, travel rules, conflicts, ICS, Google links. */
var RI = (function () {
  var TZ = 'America/Los_Angeles';
  var CAMPUS = { CP: 1, CF: 1, VEN: 1, WYNN: 1 };
  var VENUE_NAMES = { CP: 'Caesars Palace', CF: 'Caesars Forum', VEN: 'Venetian', WYNN: 'Wynn/Encore', MGM: 'MGM Grand', ALL: 'Allegiant Stadium', A15: 'Area15', LINQ: 'The Linq / Category 10', OTHER: 'Other' };
  var COMMITTED = { reserved: 1, planned: 1, going: 1 };

  function toMin(s) { // 'YYYY-MM-DDTHH:MM' -> minutes since 2026-11-29 00:00 (local wall clock)
    var d = Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
    var base = Date.UTC(2026, 10, 29);
    var hm = s.length > 10 ? (+s.slice(11, 13)) * 60 + (+s.slice(14, 16)) : 0;
    return Math.round((d - base) / 60000) + hm;
  }
  function fmtTime(s) {
    var h = +s.slice(11, 13), m = s.slice(14, 16);
    var ap = h >= 12 ? 'PM' : 'AM'; var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + (m === '00' ? '' : ':' + m) + ' ' + ap;
  }
  function travelRule(a, b) {
    // Minutes needed between end of a and start of b, INCLUDING a 30-min early arrival.
    if (!a.venue || !b.venue) return { min: 45, label: 'unknown venue', est: true };
    var same = a.venue === b.venue && (a.venue !== 'OTHER' || (a.address && a.address === b.address));
    if (same) return { min: 45, label: 'same property' };
    // Category 10 / Brooklyn Bowl are at The Linq, next to Caesars (3555 vs 3570 S Las Vegas Blvd).
    // Only apply when LINQ is involved so existing CP↔CF (75) and other campus pairs stay unchanged.
    if (a.venue === 'LINQ' || b.venue === 'LINQ') {
      var other = a.venue === 'LINQ' ? b.venue : a.venue;
      if (other === 'LINQ' || other === 'CP' || other === 'CF') return { min: 45, label: 'The Linq / Category 10 next to Caesars' };
      if (other === 'MGM') return { min: 90, label: 'involves MGM Grand' };
      return { min: 75, label: 'The Linq to another Strip or off-campus venue' };
    }
    if (a.venue === 'MGM' || b.venue === 'MGM') return { min: 90, label: 'involves MGM Grand' };
    if (CAMPUS[a.venue] && CAMPUS[b.venue]) return { min: 75, label: 'between campus properties' };
    return { min: 60, label: 'off-campus estimate (rideshare ~15–25 min + 30-min early arrival)', est: true };
  }
  function effStatus(e, ov) { return e._st || (ov && ov[e.id] && ov[e.id].status) || e.status; }
  function isTimed(e) { return e.start && e.end && !e.allDay; }
  function overlaps(a, b) { return toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end); }
  function isRegistered(e) { return !!(e && e.registered); }
  function isCommitted(e, ov) { var s = effStatus(e, ov); if (s === 'info' || s === 'skipped' || s === 'stillres') return false; return !!COMMITTED[s] || s === 'custom' || e._role === 'main' || isRegistered(e); }

  // Slot groups ("alternatives"): groups = {gid: {members:[ids], primary, label, note, star}}, prim = {gid: chosenId}
  function plan(events, groups, prim, ov) {
    var byId = {}; events.forEach(function (e) { byId[e.id] = e; });
    var gOf = {}, mainOf = {};
    Object.keys(groups || {}).forEach(function (gid) {
      var g = groups[gid]; var mem = g.members.filter(function (id) { return byId[id]; });
      var anchor = g.anchor && byId[g.anchor] ? g.anchor : null;
      if (mem.length < 2 && !(anchor && mem.length >= 1 && mem.indexOf(anchor) < 0)) return;
      var p = prim && prim[gid] && (mem.indexOf(prim[gid]) >= 0 || prim[gid] === anchor) ? prim[gid]
        : ((mem.indexOf(g.primary) >= 0 || g.primary === anchor) ? g.primary : (anchor || mem[0]));
      mainOf[gid] = p; mem.forEach(function (id) { if (!gOf[id]) gOf[id] = gid; });
    });
    return events.map(function (e) {
      var c = {}; for (var k in e) c[k] = e[k];
      var s = (ov && ov[e.id] && ov[e.id].status) || e.status; c._st = s; c._alts = [];
      if (e.selectedParty) c._role = 'main';
      var gid = e.selectedParty ? null : gOf[e.id];
      if (gid) {
        var g = groups[gid]; c._group = gid; c._groupLabel = g.label || ''; c._mainId = mainOf[gid];
        c._role = mainOf[gid] === e.id ? 'main' : 'alt';
        c._alts = g.members.filter(function (x) { return x !== e.id && byId[x]; });
        c._orig = g.primary;
        if (c._role === 'alt' && s === 'reserved') c._st = 'stillres';
        if (g.star) c.picks = c._role === 'main';
        c._altTitles = c._alts.map(function (x) { var o = byId[x]; return (o.code ? o.code + ' ' : '') + o.title + (o.start ? ' (' + o.start.slice(5, 10) + ' ' + fmtTime(o.start) + ')' : ''); });
        if (c._role === 'alt') { var m = byId[mainOf[gid]]; c._mainTitle = (m.code ? m.code + ' ' : '') + m.title; }
      }
      if (ov && ov[e.id] && typeof ov[e.id].pick === 'boolean') c.picks = ov[e.id].pick;
      return c;
    });
  }
  function active(list) { return list.filter(function (e) { return e._role !== 'alt' || e._st === 'stillres'; }); }

  function analyze(events, ov) {
    // events: ideally plan()+active() output. returns {conflicts: id->[ids], chain, legs, feas}
    var timed = events.filter(isTimed);
    var committed = timed.filter(function (e) { return isCommitted(e, ov); })
      .sort(function (a, b) { return toMin(a.start) - toMin(b.start); });
    var conflicts = {};
    timed.forEach(function (e) {
      var st = effStatus(e, ov); if (st === 'info' || st === 'skipped') return;
      committed.forEach(function (c) {
        if (c.id !== e.id && overlaps(e, c)) (conflicts[e.id] = conflicts[e.id] || []).push(c.id);
      });
    });
    var legs = [];
    for (var i = 1; i < committed.length; i++) {
      var a = committed[i - 1], b = committed[i];
      if (a.start.slice(0, 10) !== b.start.slice(0, 10)) continue;
      var gap = toMin(b.start) - toMin(a.end); var r = travelRule(a, b);
      legs.push({ from: a.id, to: b.id, gap: gap, need: r.min, label: r.label, est: !!r.est, ok: gap >= r.min, overlap: gap < 0 });
    }
    var feas = {};
    timed.forEach(function (e) {
      if (isCommitted(e, ov)) return;
      var day = e.start.slice(0, 10); var notes = [];
      var prev = null, next = null;
      committed.forEach(function (c) {
        if (c.start.slice(0, 10) !== day || c.id === e.id) return;
        if (toMin(c.end) <= toMin(e.start)) prev = c;
        if (!next && toMin(c.start) >= toMin(e.end)) next = c;
      });
      if (prev) { var r1 = travelRule(prev, e), g1 = toMin(e.start) - toMin(prev.end); notes.push({ dir: 'from', other: prev.id, gap: g1, need: r1.min, ok: g1 >= r1.min, label: r1.label, est: !!r1.est }); }
      if (next) { var r2 = travelRule(e, next), g2 = toMin(next.start) - toMin(e.end); notes.push({ dir: 'to', other: next.id, gap: g2, need: r2.min, ok: g2 >= r2.min, label: r2.label, est: !!r2.est }); }
      feas[e.id] = notes;
    });
    return { conflicts: conflicts, chain: committed, legs: legs, feas: feas };
  }

  // ---------- ICS ----------
  var VTZ = ['BEGIN:VTIMEZONE', 'TZID:America/Los_Angeles', 'X-LIC-LOCATION:America/Los_Angeles',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0800', 'TZOFFSETTO:-0700', 'TZNAME:PDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:-0700', 'TZOFFSETTO:-0800', 'TZNAME:PST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
    'END:VTIMEZONE'];
  function esc(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n'); }
  function utf8len(ch) { var c = ch.codePointAt(0); return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }
  function fold(line) {
    var out = [], cur = '', len = 0, limit = 75;
    Array.from(line).forEach(function (ch) {
      var l = utf8len(ch);
      if (len + l > limit) { out.push(cur); cur = ' '; len = 1; limit = 75; }
      cur += ch; len += l;
    });
    out.push(cur); return out.join('\r\n');
  }
  function dt(s) { return s.replace(/[-:]/g, '').slice(0, 13) + '00'; } // 2026-11-30T13:30 -> 20261130T133000
  function stamp() { var d = new Date(); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
  var STATUS_LABEL = { reserved: 'Reserved', planned: 'Planned (no reservation)', walkin: 'Walk-in target', wishlist: 'Wishlist', social: 'Evening/Social (prospective)', partner: 'Partner party (needs RSVP; not registered)', info: 'Info', skipped: 'Skipped', going: 'Going (my plan)', custom: 'Custom', stillres: 'Still reserved in the portal (not my main pick)' };
  function titlePrefix(e) {
    var p = '';
    if (e.workInvite) p += '[Work invite] ';
    if (e.techTweeter) p += '[Tech tweeter] ';
    return p;
  }
  function describe(e, st, ov) {
    var parts = [];
    if (e.workInvite) parts.push('Work event / invite');
    if (e.techTweeter) parts.push(e.techTweeterLabel || 'Cool tech tweeter leaders');
    if (e.tweetSource) parts.push('Source tweet: ' + e.tweetSource);
    parts.push('Status: ' + (e.statusLabel && st === e.status ? e.statusLabel : STATUS_LABEL[st] || st) + (e.picks ? ' ★ Abraham\'s pick' : ''));
    if (e.code) parts.push('Code: ' + e.code + (e.catType ? ' · ' + e.catType : '') + (e.level ? ' · ' + e.level : ''));
    if (e.room) parts.push('Room: ' + e.room);
    if (e.reminder) parts.push(e.reminder);
    if (e._role === 'alt') parts.push('Alternative to: ' + e._mainTitle + (e._groupLabel ? ' (' + e._groupLabel + ')' : ''));
    if (e._role === 'main' && e._altTitles && e._altTitles.length) parts.push('Alternatives: ' + e._altTitles.join('; '));
    if (e._st === 'stillres') parts.push('⚠ Seat still reserved in the AWS portal. Release it there yourself if you will not attend; this app never unreserves anything.');
    if (e.conflictNote) parts.push('⚠ ' + e.conflictNote);
    if (e.venueNote) parts.push('⚠ ' + e.venueNote);
    if (e.rsvp) parts.push('RSVP: ' + e.rsvp + ' (' + (e.rsvpStatus || '') + ')');
    if (e.notes0) parts.push('Note: ' + e.notes0);
    var n = ov && ov[e.id] && ov[e.id].notes; if (n) parts.push('My notes: ' + n);
    if (e.unverified) parts.push('Some details unverified; check the AWS Events app.');
    if (e.desc) parts.push('', e.desc);
    if (e.address) parts.push('', 'Address: ' + e.address);
    parts.push('Map: ' + mapsUrl(e));
    if (e.source) parts.push('Source: ' + e.source);
    if (e.gcalInDesc) parts.push('Add to Google Calendar: ' + gcalUrl(e, ov));
    return parts.join('\n');
  }
  function locationOf(e) { return [e.venue && e.venue !== 'OTHER' ? VENUE_NAMES[e.venue] : '', e.room, e.address].filter(Boolean).join(', '); }
  function mapsUrl(e) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.mapsQuery || locationOf(e) || e.title); }
  function dirUrl(e) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(e.mapsQuery || locationOf(e) || e.title); }
  function gcalDetails(e, ov) {
    var st = effStatus(e, ov), p = [];
    if (e.workInvite) p.push('Work event / invite');
    if (e.techTweeter) p.push(e.techTweeterLabel || 'Cool tech tweeter leaders');
    if (e.tweetSource) p.push('Source tweet: ' + e.tweetSource);
    p.push((e.code ? e.code + ' · ' : '') + (e.statusLabel && st === e.status ? e.statusLabel : STATUS_LABEL[st] || st) + (e.picks ? ' · ★ pick' : ''));
    if (e.room) p.push('Room: ' + e.room);
    if (e.reminder) p.push(e.reminder);
    if (e._role === 'main' && e._altTitles && e._altTitles.length) p.push('Alternatives: ' + e._altTitles.join('; '));
    if (e._role === 'alt') p.push('Alternative to: ' + e._mainTitle);
    if (e._st === 'stillres') p.push('Seat still reserved in the AWS portal (release it there if not attending).');
    if (e.rsvp) p.push((isRegistered(e) ? 'Registered: ' : e.registrationStatus === 'Pending Approval' ? 'RSVP (pending host approval): ' : 'RSVP (not registered): ') + e.rsvp);
    var n = ov && ov[e.id] && ov[e.id].notes; if (n) p.push('My notes: ' + n);
    if (e.source) p.push('Link: ' + e.source);
    p.push('Map: ' + mapsUrl(e));
    if (e.desc) p.push('', e.desc.length > 350 ? e.desc.slice(0, 350) + '…' : e.desc);
    var t = p.join('\n'); return t.length > 1200 ? t.slice(0, 1200) + '…' : t;
  }
  function gcalUrl(e, ov) {
    var dates;
    if (e.allDay) dates = e.start.replace(/-/g, '') + '/' + e.end.replace(/-/g, '');
    else dates = dt(e.start) + '/' + dt(e.end);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent((e.picks ? '★ ' : '') + titlePrefix(e) + (e.code ? e.code + ' · ' : '') + e.title) +
      '&dates=' + dates + '&ctz=' + encodeURIComponent(TZ) + '&details=' + encodeURIComponent(gcalDetails(e, ov)) + '&location=' + encodeURIComponent(locationOf(e));
  }
  function subscribeUrl(httpsUrl) { return 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(String(httpsUrl).replace(/^https?:\/\//i, 'webcal://')); }
  function buildICS(events, opts) {
    opts = opts || {}; var ov = opts.overrides || {}; var alarms = opts.alarms == null ? [30, 10] : opts.alarms;
    var now = opts.dtstamp || stamp();
    var calName = opts.calName || 'AWS re:Invent 2026';
    var calDesc = opts.calDesc || 'Abraham\'s re:Invent 2026 trip calendar (Las Vegas, Nov 29 – Dec 4, 2026)';
    var calColor = opts.colorName || 'banana';
    var calHex = opts.colorHex || '#F6BF26';
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abraham Nnaji//reInvent 2026 Trip Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:' + esc(calName), 'X-WR-TIMEZONE:America/Los_Angeles', 'X-WR-CALDESC:' + esc(calDesc),
      'COLOR:' + calColor, 'X-APPLE-CALENDAR-COLOR:' + calHex].concat(VTZ);
    events.forEach(function (e) {
      if (!e.start || !e.end) return; // untimed entries are not exported
      var st = effStatus(e, ov);
      var sum = (st === 'reserved' ? '✓ ' : e.picks ? '★ ' : '') + titlePrefix(e) + (e.code ? e.code + ' · ' : '') + e.title;
      if (st === 'stillres') sum = '✓ ' + titlePrefix(e) + (e.code ? e.code + ' · ' : '') + e.title + ' [still reserved, not main pick]';
      else if (e._role === 'alt') sum = titlePrefix(e) + (e.code ? e.code + ' · ' : '') + e.title + ' [alternative]';
      else if (st === 'partner' && isRegistered(e)) sum += ' [registered]';
      else if (st === 'partner' && e.registrationStatus === 'Pending Approval') sum += ' [pending host approval]';
      else if (st === 'partner') sum += (ov[e.id] && ov[e.id].rsvpd) ? ' [I RSVP\'d]' : ' [RSVP needed]'; else if (st === 'walkin') sum += ' [walk-in]'; else if (st === 'wishlist') sum += ' [wishlist]';
      L.push('BEGIN:VEVENT');
      L.push('UID:' + 'reinvent2026-' + e.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase() + '@abraham-trip.local');
      L.push('DTSTAMP:' + now);
      if (e.allDay) { L.push('DTSTART;VALUE=DATE:' + e.start.replace(/-/g, '')); L.push('DTEND;VALUE=DATE:' + e.end.replace(/-/g, '')); }
      else { L.push('DTSTART;TZID=' + TZ + ':' + dt(e.start)); L.push('DTEND;TZID=' + TZ + ':' + dt(e.end)); }
      L.push('SUMMARY:' + esc(sum));
      var loc = locationOf(e); if (loc) L.push('LOCATION:' + esc(loc));
      L.push('DESCRIPTION:' + esc(describe(e, st, ov)));
      var url = e.rsvp || e.source; if (url) L.push('URL:' + url);
      var cats = ['re:Invent 2026', STATUS_LABEL[st] || st, e.type];
      if (e.workInvite) cats.push('Work event', 'Invite');
      if (e.techTweeter) cats.push(e.techTweeterLabel || 'Cool tech tweeter leaders');
      L.push('CATEGORIES:' + esc(cats.filter(Boolean).join(',')).replace(/\\,/g, ','));
      var alt = e._role === 'alt';
      L.push('STATUS:' + (alt ? 'TENTATIVE' : (st === 'reserved' || isRegistered(e)) ? 'CONFIRMED' : st === 'skipped' ? 'CANCELLED' : 'TENTATIVE'));
      L.push('TRANSP:' + (!alt && (COMMITTED[st] || e._role === 'main' || st === 'custom' || isRegistered(e)) ? 'OPAQUE' : 'TRANSPARENT'));
      L.push('COLOR:banana');
      if (!e.allDay && st !== 'skipped' && st !== 'info' && !alt && st !== 'stillres') alarms.forEach(function (m) {
        L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc((e.code || e.title) + ' in ' + m + ' min' + (st === 'reserved' ? ' (be there 10+ min early or the seat is released)' : '')), 'TRIGGER:-PT' + m + 'M', 'END:VALARM');
      });
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return L.map(fold).join('\r\n') + '\r\n';
  }
  function nameOf(e) { return (e && (e.code || e.title)) || 'an event'; }
  function sameDay(a, b) { return a && b && a.start && b.start && a.start.slice(0, 10) === b.start.slice(0, 10); }
  function subtractWindows(windows, blockStart, blockEnd) {
    var out = [];
    windows.forEach(function (w) {
      if (blockEnd <= w.start || blockStart >= w.end) { out.push(w); return; }
      if (w.start < blockStart) out.push({ start: w.start, end: Math.min(w.end, blockStart) });
      if (w.end > blockEnd) out.push({ start: Math.max(w.start, blockEnd), end: w.end });
    });
    return out.filter(function (w) { return w.end > w.start; });
  }
  function blockedAround(event, c) {
    var leaveBy = toMin(c.start) - travelRule(event, c).min;
    var backAt = toMin(c.end) + travelRule(c, event).min;
    return { start: leaveBy, end: backAt, needBefore: travelRule(event, c).min, needAfter: travelRule(c, event).min, other: c };
  }
  // Classify a candidate (e.g. a Cloudflare session) against Abraham's commitments.
  // groups: { hard, pending, optional } arrays of timed events (allDay entries are ignored).
  // event.flexible = walk-in window (Expert Bar / happy hour): a remaining usable slice can still Fit or be Tight.
  function fitAgainst(event, groups) {
    groups = groups || {};
    var hard = (groups.hard || []).filter(function (c) { return c && c.start && c.end && !c.allDay && c.id !== event.id; });
    var pending = (groups.pending || []).filter(function (c) { return c && c.start && c.end && !c.allDay && c.id !== event.id; });
    var optional = (groups.optional || []).filter(function (c) { return c && c.start && c.end && !c.allDay && c.id !== event.id; });
    function ov(list) { return list.filter(function (c) { return overlaps(event, c); }); }
    var hardOv = ov(hard), pendOv = ov(pending), optOv = ov(optional);
    function names(list) { return list.map(nameOf); }
    function travelNotes(list) {
      var notes = [];
      if (!event.start || !event.end || event.allDay) return notes;
      list.filter(function (c) { return sameDay(event, c); }).forEach(function (c) {
        var gap, dir, r;
        if (toMin(c.end) <= toMin(event.start)) { gap = toMin(event.start) - toMin(c.end); dir = 'after'; r = travelRule(c, event); }
        else if (toMin(c.start) >= toMin(event.end)) { gap = toMin(c.start) - toMin(event.end); dir = 'before'; r = travelRule(event, c); }
        else return;
        notes.push({ other: c, dir: dir, gap: gap, need: r.min, ok: gap > r.min, exact: gap === r.min, label: r.label });
      });
      return notes;
    }
    function windowNotes(list) {
      if (!event.start || !event.end) return { windows: [], notes: [] };
      var windows = [{ start: toMin(event.start), end: toMin(event.end) }];
      var notes = [];
      list.filter(function (c) { return sameDay(event, c); }).forEach(function (c) {
        var b = blockedAround(event, c);
        windows = subtractWindows(windows, b.start, b.end);
        notes.push({ other: c, blockedStart: b.start, blockedEnd: b.end, needBefore: b.needBefore, needAfter: b.needAfter });
      });
      return { windows: windows, notes: notes };
    }
    function fmtWindows(windows) {
      return windows.map(function (w) {
        var day = event.start.slice(0, 11);
        function clock(mins) {
          var base = toMin(day + '00:00');
          var t = mins - base, h = Math.floor(t / 60), m = t % 60;
          var d = event.start.slice(0, 10);
          if (t >= 24 * 60) { var nx = new Date(Date.UTC(+d.slice(0,4), +d.slice(5,7)-1, +d.slice(8,10)+1)); d = nx.toISOString().slice(0,10); t -= 24*60; h = Math.floor(t/60); m = t%60; }
          var ap = h >= 12 ? 'PM' : 'AM'; var h12 = h % 12 === 0 ? 12 : h % 12;
          return h12 + (m ? ':' + String(m).padStart(2, '0') : '') + ' ' + ap;
        }
        return clock(w.start) + '–' + clock(w.end) + ' (' + (w.end - w.start) + ' min)';
      });
    }
    var committed = hard.concat(pending);
    if (event.flexible) {
      var usable = windowNotes(hard.concat(pending)).windows;
      var winTxt = fmtWindows(usable);
      var reason;
      if (!usable.length) {
        var who = hardOv.length ? hardOv : (pendOv.length ? pendOv : hard.concat(pending).filter(function (c) { return sameDay(event, c); }));
        return { verdict: 'clash-hard', label: 'Clashes with a reserved or registered event', reason: 'No walk-in window remains around ' + names(who).join(', ') + ' after the 45/75/90-min travel buffer (includes 30-min early arrival).', clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: winTxt, longest: 0 };
      }
      // Prefer slices of the walk-in window that also avoid optional parties already on the calendar.
      var free = usable;
      optional.filter(function (c) { return sameDay(event, c); }).forEach(function (c) {
        free = subtractWindows(free, toMin(c.start), toMin(c.end));
      });
      var longestFree = free.reduce(function (n, w) { return Math.max(n, w.end - w.start); }, 0);
      var longestUsable = usable.reduce(function (n, w) { return Math.max(n, w.end - w.start); }, 0);
      var freeTxt = fmtWindows(free);
      if (free.length && longestFree > 45) {
        reason = 'Walk-in; go during ' + freeTxt.join(' or ') + ', leaving the 45/75/90-min travel buffer (includes 30-min early arrival) around reserved/registered commitments.';
        if (optOv.length && freeTxt.join() !== winTxt.join()) reason += ' Avoid ' + names(optOv).join(', ') + ' if you want those optional parties.';
        return { verdict: 'fits', label: 'Fits', reason: reason, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: freeTxt, longest: longestFree };
      }
      if (free.length && longestFree <= 45) {
        reason = 'Walk-in only during ' + freeTxt.join(' and ') + ', a short window after travel buffers and optional parties on your calendar.';
        return { verdict: 'tight', label: 'Tight', reason: reason, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: freeTxt, longest: longestFree };
      }
      if (longestUsable <= 45) {
        reason = 'Walk-in only during ' + winTxt.join(' and ') + ', which is a short window after travel buffers.';
        if (optOv.length) reason += ' That window also overlaps optional: ' + names(optOv).join(', ') + '.';
        return { verdict: 'tight', label: 'Tight', reason: reason, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: winTxt, longest: longestUsable };
      }
      reason = 'Walk-in hours that clear reserved/registered travel (' + winTxt.join(' or ') + ') still overlap optional: ' + names(optOv).join(', ') + '.';
      return { verdict: 'clash-optional', label: 'Clashes only with an unregistered or optional party', reason: reason, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: winTxt, longest: longestUsable };
    }
    if (hardOv.length) {
      return { verdict: 'clash-hard', label: 'Clashes with a reserved or registered event', reason: 'Overlaps ' + names(hardOv).join(', ') + '.', clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: [], longest: 0 };
    }
    if (pendOv.length) {
      return { verdict: 'clash-hard', label: 'Clashes with a reserved or registered event', reason: 'Overlaps the pending request for ' + names(pendOv).join(', ') + '.', clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: travelNotes(committed), windows: [], longest: 0 };
    }
    var tn = travelNotes(committed);
    var tight = tn.filter(function (n) { return !n.ok; });
    if (tight.length) {
      reason = tight.map(function (n) { return (n.exact ? 'Exactly ' : 'Only ') + n.gap + ' min ' + n.dir + ' ' + nameOf(n.other) + ' (needs ' + n.need + ' min, ' + n.label + ')'; }).join('; ') + '.';
      if (optOv.length) reason += ' Also overlaps optional: ' + names(optOv).join(', ') + '.';
      return { verdict: 'tight', label: 'Tight', reason: reason, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: tn, windows: [], longest: 0 };
    }
    if (optOv.length) {
      return { verdict: 'clash-optional', label: 'Clashes only with an unregistered or optional party', reason: 'Overlaps ' + names(optOv).join(', ') + '. No reserved or registered conflict, and travel to those commitments is clear.', clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: tn, windows: [], longest: 0 };
    }
    var travelTxt = tn.length ? ' Travel to nearby commitments is clear (' + tn.map(function (n) { return n.gap + ' min ' + n.dir + ' ' + nameOf(n.other) + ', need ' + n.need; }).join('; ') + ').' : ' No reserved or registered commitment that day conflicts, including travel buffers.';
    return { verdict: 'fits', label: 'Fits', reason: 'Free, including the 45/75/90-min travel buffer (includes 30-min early arrival).' + travelTxt, clashes: { hard: hardOv, pending: pendOv, optional: optOv }, travel: tn, windows: [], longest: 0 };
  }

  return { TZ: TZ, VENUE_NAMES: VENUE_NAMES, STATUS_LABEL: STATUS_LABEL, toMin: toMin, fmtTime: fmtTime, travelRule: travelRule, effStatus: effStatus,
    analyze: analyze, plan: plan, active: active, isCommitted: isCommitted, gcalDetails: gcalDetails, subscribeUrl: subscribeUrl, overlaps: overlaps, buildICS: buildICS, gcalUrl: gcalUrl, mapsUrl: mapsUrl, dirUrl: dirUrl, locationOf: locationOf, describe: describe, titlePrefix: titlePrefix, esc: esc, fold: fold, COMMITTED: COMMITTED, fitAgainst: fitAgainst };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = RI;
