/* Shared logic (browser + node): time helpers, travel rules, conflicts, ICS, Google links. */
var RI = (function () {
  var TZ = 'America/Los_Angeles';
  var CAMPUS = { CP: 1, CF: 1, VEN: 1, WYNN: 1 };
  var VENUE_NAMES = { CP: 'Caesars Palace', CF: 'Caesars Forum', VEN: 'Venetian', WYNN: 'Wynn/Encore', MGM: 'MGM Grand', ALL: 'Allegiant Stadium', A15: 'Area15', OTHER: 'Other' };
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
      if (mem.length < 2) return;
      var p = prim && prim[gid] && mem.indexOf(prim[gid]) >= 0 ? prim[gid] : (mem.indexOf(g.primary) >= 0 ? g.primary : mem[0]);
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
  function describe(e, st, ov) {
    var parts = [];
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
    return parts.join('\n');
  }
  function locationOf(e) { return [e.venue && e.venue !== 'OTHER' ? VENUE_NAMES[e.venue] : '', e.room, e.address].filter(Boolean).join(', '); }
  function mapsUrl(e) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.mapsQuery || locationOf(e) || e.title); }
  function dirUrl(e) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(e.mapsQuery || locationOf(e) || e.title); }
  function gcalDetails(e, ov) {
    var st = effStatus(e, ov), p = [];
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
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent((e.picks ? '★ ' : '') + (e.code ? e.code + ' · ' : '') + e.title) +
      '&dates=' + dates + '&ctz=' + encodeURIComponent(TZ) + '&details=' + encodeURIComponent(gcalDetails(e, ov)) + '&location=' + encodeURIComponent(locationOf(e));
  }
  function subscribeUrl(httpsUrl) { return 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(String(httpsUrl).replace(/^https?:\/\//i, 'webcal://')); }
  function buildICS(events, opts) {
    opts = opts || {}; var ov = opts.overrides || {}; var alarms = opts.alarms == null ? [30, 10] : opts.alarms;
    var now = opts.dtstamp || stamp();
    var L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Abraham Nnaji//reInvent 2026 Trip Calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALNAME:AWS re:Invent 2026', 'X-WR-TIMEZONE:America/Los_Angeles', 'X-WR-CALDESC:' + esc('Abraham\'s re:Invent 2026 trip calendar (Las Vegas, Nov 29 – Dec 4, 2026)'),
      'COLOR:banana', 'X-APPLE-CALENDAR-COLOR:#F6BF26'].concat(VTZ);
    events.forEach(function (e) {
      if (!e.start || !e.end) return; // untimed entries are not exported
      var st = effStatus(e, ov);
      var sum = (st === 'reserved' ? '✓ ' : e.picks ? '★ ' : '') + (e.code ? e.code + ' · ' : '') + e.title;
      if (st === 'stillres') sum = '✓ ' + (e.code ? e.code + ' · ' : '') + e.title + ' [still reserved, not main pick]';
      else if (e._role === 'alt') sum = (e.code ? e.code + ' · ' : '') + e.title + ' [alternative]';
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
      L.push('CATEGORIES:' + esc(['re:Invent 2026', STATUS_LABEL[st] || st, e.type].filter(Boolean).join(',')).replace(/\\,/g, ','));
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
  return { TZ: TZ, VENUE_NAMES: VENUE_NAMES, STATUS_LABEL: STATUS_LABEL, toMin: toMin, fmtTime: fmtTime, travelRule: travelRule, effStatus: effStatus,
    analyze: analyze, plan: plan, active: active, isCommitted: isCommitted, gcalDetails: gcalDetails, subscribeUrl: subscribeUrl, overlaps: overlaps, buildICS: buildICS, gcalUrl: gcalUrl, mapsUrl: mapsUrl, dirUrl: dirUrl, locationOf: locationOf, describe: describe, esc: esc, fold: fold, COMMITTED: COMMITTED };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = RI;
