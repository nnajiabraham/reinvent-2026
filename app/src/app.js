(function () {
'use strict';
var BASE = window.__EVENTS__, GUIDE_SRC = window.__SOURCES__, SEED_GROUPS = window.__GROUPS__ || {}, PARTIES = window.__PARTIES__ || [], CLOUDFLARE = window.__CLOUDFLARE__ || { events: [], meta: {} };
var LS = { ov: 'ri26.ov', custom: 'ri26.custom', ui: 'ri26.ui', check: 'ri26.check', groups: 'ri26.groups', prim: 'ri26.prim', padd: 'ri26.padd', gadd: 'ri26.gadded', sub: 'ri26.sub' };
function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
var OV = load(LS.ov, {}), CUSTOM = load(LS.custom, []), CHECK = load(LS.check, {});
function clone(o) { return JSON.parse(JSON.stringify(o)); }
var GR = load(LS.groups, null) || clone(SEED_GROUPS), PRIM = load(LS.prim, {}), PADD = load(LS.padd, []), GADD = load(LS.gadd, {});
var TRIP_DAYS = ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
var MON_DAYS = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'];
var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var GROUPS = [['reserved', 'Reserved'], ['planned', 'Planned'], ['walkin', 'Walk-in target'], ['wishlist', 'Wishlist'], ['social', 'Evening/Social'], ['partner', 'Partner party'], ['info', 'Info/Tips'], ['skipped', 'Skipped']];
var GROUP_OF = { stillres: 'reserved', reserved: 'reserved', planned: 'planned', going: 'planned', custom: 'planned', walkin: 'walkin', wishlist: 'wishlist', social: 'social', partner: 'partner', info: 'info', skipped: 'skipped' };
var VENUES = [['CP', 'Caesars Palace'], ['CF', 'Caesars Forum'], ['MGM', 'MGM Grand'], ['VEN', 'Venetian'], ['WYNN', 'Wynn/Encore'], ['ALL', 'Allegiant Stadium'], ['A15', 'Area15'], ['OTHER', 'Other']];
var TYPES = ['Session', 'Workshop', 'Keynote', 'Jam/Game', 'Social', 'Partner party', 'Activity', 'Food', 'Logistics', 'Hotel', 'Custom'];
var ICON = { stillres: 'check', reserved: 'check', planned: 'cal', going: 'cal', custom: 'cal', walkin: 'walk', wishlist: 'heart', social: 'moon', partner: 'ticket', info: 'info', skipped: 'x' };
var LABEL = { stillres: 'Still reserved (not my main pick)', reserved: 'Reserved', planned: 'Planned (no reservation)', going: 'Going (my plan)', custom: 'My event', walkin: 'Walk-in target', wishlist: 'Wishlist', social: 'Evening/Social', partner: 'Partner party · RSVP needed', info: 'Info/Tip', skipped: 'Skipped' };
var ui = Object.assign({ view: null, day: '2026-11-30', week: 'trip', theme: 'system', status: ['reserved', 'planned', 'walkin', 'wishlist', 'social', 'partner'], days: [], venues: [], types: [], q: '', picks: false, showAlts: false, pf: {} }, load(LS.ui, {}));
ui.pf = Object.assign({ day: '', open: false, fit: 0, kind: 'all', hideClash: false, q: '', sort: 'time', rsvpd: false }, ui.pf || {});
if (!ui.view) ui.view = matchMedia('(min-width:720px)').matches ? 'week' : 'day';
var state = { select: false, selected: {}, an: null, P: [], map: {}, stack: [], cur: null, find: {}, qaDay: 'all', qaLast: null };

function $(s, r) { return (r || document).querySelector(s); }
function h(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ic(n) { return '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
function addMin(iso, m) { var d = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10), +iso.slice(11, 13), +iso.slice(14, 16)) + m * 60000); return d.toISOString().slice(0, 16); }
function partyById(id) { return PARTIES.find(function (p) { return p.id === id; }); }
function partyEvent(p) {
  return { id: p.id, code: '', title: p.title, host: p.host, status: p.official ? 'social' : 'partner', type: p.official ? 'Social' : 'Partner party', start: p.start, end: p.end || addMin(p.start, 120),
    venue: p.venue, room: p.location, address: '', mapsQuery: p.mapsQuery || p.location, rsvp: p.rsvp, rsvpStatus: p.regText, fromParty: true, picks: false, tags: ['From Parties list'],
    desc: 'Hosted by ' + p.host + '. ' + (p.noEnd ? 'End time not listed (shown as 2 h). ' : '') + (p.official ? '' : 'NOT registered. RSVP is a form in your name; the app never submits it. ') + 'Fit: ' + p.why,
    source: p.source, unverified: p.confirmed === 'third-party listing', alternatives: [], altGroup: null };
}
function raw() { return BASE.concat(CUSTOM, PADD.map(partyById).filter(function (p) { return p && p.start && !p.calId; }).map(partyEvent)); }
function refreshPlan() {
  state.P = RI.plan(raw(), GR, PRIM, OV); state.map = {}; state.P.forEach(function (e) { state.map[e.id] = e; });
  state.an = RI.analyze(RI.active(state.P), OV);
}
function all() { return state.P; }
function byId(id) { return state.map[id]; }
function saveGroups() { save(LS.groups, GR); save(LS.prim, PRIM); }
function st(e) { return RI.effStatus(e, OV); }
function persist() { save(LS.ui, ui); }
function dayLabel(d, long) { var dt = new Date(d + 'T12:00:00'); var s = DOW[dt.getDay()] + ' ' + (long ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][dt.getMonth()] + ' ' : '') + dt.getDate(); return s; }
function laNow() {
  var p = {}; new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute;
}
var toastFn = null;
function toast(msg, action, fn) { var t = $('#toast'); t.innerHTML = h(msg) + (action ? ' <button type="button" class="btn sm" id="toastAct">' + h(action) + '</button>' : ''); toastFn = fn || null; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('show'); toastFn = null; }, action ? 7000 : 2600); }
function applyTheme() { if (ui.theme === 'system') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', ui.theme); $('#themeBtn').setAttribute('aria-label', 'Theme: ' + ui.theme); $('#themeBtn').title = 'Theme: ' + ui.theme; }

function visible(e, ignoreDay) {
  var s = st(e); var g = GROUP_OF[s] || 'planned';
  if (e._role === 'alt' && s !== 'stillres' && !ui.showAlts) return false;
  if (ui.status.indexOf(g) < 0) return false;
  if (ui.picks && !e.picks) return false;
  if (ui.venues.length && ui.venues.indexOf(e.venue || 'OTHER') < 0) return false;
  if (ui.types.length && ui.types.indexOf(e.type) < 0) return false;
  if (!ignoreDay && ui.days.length && e.start && ui.days.indexOf(e.start.slice(0, 10)) < 0) return false;
  if (ui.q) { var hay = [e.code, e.title, e.desc, e.room, e.host, e.address, (e.tags || []).join(' '), RI.VENUE_NAMES[e.venue]].join(' ').toLowerCase(); if (ui.q.toLowerCase().split(/\s+/).some(function (w) { return w && hay.indexOf(w) < 0; })) return false; }
  return true;
}
function sorted(list) { return list.slice().sort(function (a, b) { return (a.start || 'z').localeCompare(b.start || 'z') || (a.end || '').localeCompare(b.end || ''); }); }

// ---------- filters UI ----------
function chip(group, val, label, on) { return '<button type="button" class="chip" data-f="' + group + '" data-v="' + h(val) + '" aria-pressed="' + on + '">' + label + '</button>'; }
function renderFilters() {
  var f = '';
  f += '<div class="fgroup" role="group" aria-label="Status"><label>Status</label>' + GROUPS.map(function (g) { return chip('status', g[0], ic(ICON[g[0]]) + ' ' + g[1], ui.status.indexOf(g[0]) >= 0); }).join('') + chip('picks', '1', ic('star') + ' Abraham\'s picks only', ui.picks) + chip('alts', '1', '⇄ Show alternatives on grid', ui.showAlts) + '</div>';
  f += '<div class="fgroup" role="group" aria-label="Day"><label>Day (agenda/week; none = all)</label>' + TRIP_DAYS.map(function (d) { return chip('days', d, dayLabel(d), ui.days.indexOf(d) >= 0); }).join('') + '</div>';
  f += '<div class="fgroup" role="group" aria-label="Venue"><label>Venue (none = all)</label>' + VENUES.map(function (v) { return chip('venues', v[0], v[1], ui.venues.indexOf(v[0]) >= 0); }).join('') + '</div>';
  f += '<div class="fgroup" role="group" aria-label="Type"><label>Type (none = all)</label>' + TYPES.map(function (t) { return chip('types', t, t, ui.types.indexOf(t) >= 0); }).join('') + '</div>';
  f += '<div class="fgroup"><button type="button" class="btn sm" id="resetF">Reset filters</button></div>';
  $('#fbody').innerHTML = f;
  var n = (GROUPS.length - ui.status.length) + ui.days.length + ui.venues.length + ui.types.length + (ui.picks ? 1 : 0) + (ui.q ? 1 : 0) + (ui.showAlts ? 1 : 0);
  $('#fcount').textContent = n ? '(' + n + ' active)' : '';
}
document.addEventListener('click', function (ev) {
  var c = ev.target.closest('.chip[data-f]'); if (!c) return;
  var g = c.dataset.f, v = c.dataset.v;
  if (g === 'picks') ui.picks = !ui.picks;
  else if (g === 'alts') ui.showAlts = !ui.showAlts;
  else { var arr = ui[g]; var i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); else arr.push(v); }
  persist(); renderFilters(); render();
});

// ---------- header/day strip ----------
function renderDays() {
  var today = laNow().slice(0, 10);
  $('#days').innerHTML = TRIP_DAYS.map(function (d) {
    var dt = new Date(d + 'T12:00:00');
    return '<button type="button" data-day="' + d + '"' + (d === ui.day && ui.view === 'day' ? ' aria-current="date"' : '') + ' class="' + (d === today ? 'today' : '') + '" aria-label="' + dayLabel(d, true) + '"><span>' + DOW[dt.getDay()] + '</span><b>' + dt.getDate() + '</b></button>';
  }).join('');
  document.querySelectorAll('nav.views button').forEach(function (b) { if (b.dataset.view === ui.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
}
function go(delta) { var i = TRIP_DAYS.indexOf(ui.day); i = Math.max(0, Math.min(TRIP_DAYS.length - 1, i + delta)); ui.day = TRIP_DAYS[i]; if (ui.view !== 'day' && ui.view !== 'agenda') ui.view = 'day'; persist(); render(); }

// ---------- event bits ----------
function evIcons(e) {
  var s = st(e), x = ic(ICON[s] || 'cal');
  if (e.picks) x += ic('star');
  if (e._group) x += '<span class="altmark" title="' + (e._role === 'alt' ? 'Alternative' : 'Has alternatives') + '">⇄</span>';
  if (OV[e.id] && OV[e.id].rsvpd) x += '<span class="altmark" title="You marked RSVP\'d">R✓</span>';
  if (state.an.conflicts[e.id]) x += '<span class="warn" title="Conflict">' + ic('warn') + '</span>';
  return x;
}
function srLabel(e) { var s = st(e); return (e.code ? e.code + ', ' : '') + e.title + ', ' + LABEL[s] + (e.workInvite ? ', Work event / invite' : '') + (e.techTweeter ? ', ' + (e.techTweeterLabel || 'Cool tech tweeter leaders') : '') + (e._role === 'alt' ? ', alternative' : e._group ? ', has alternatives' : '') + (e.picks ? ', Abraham\'s pick' : '') + (state.an.conflicts[e.id] ? ', has conflict' : '') + (e.start ? ', ' + dayLabel(e.start.slice(0, 10), true) + ' ' + (e.allDay ? 'all day' : RI.fmtTime(e.start) + ' to ' + RI.fmtTime(e.end)) : ''); }
function workClass(e) { return e && e.techTweeter ? ' tech-tweeter' : e && e.workInvite ? ' work-invite' : ''; }
function workBadge(e) { return e && e.techTweeter ? '<span class="badge source-tweeter">' + (e.techTweeterLabel || 'Cool tech tweeter leaders') + '</span>' : e && e.workInvite ? '<span class="badge source-work">Work event / invite</span>' : ''; }
function venueText(e) { return [e.venue && e.venue !== 'OTHER' ? RI.VENUE_NAMES[e.venue] : '', e.room].filter(Boolean).join(' · '); }

// ---------- timeline (day/week) ----------
function prio(e) { var x = st(e); return RI.isCommitted(e, OV) ? 0 : e.picks ? 1 : x === 'stillres' ? 1 : x === 'walkin' ? 2 : e._role === 'alt' ? 3 : 4; }
function layout(evs, maxCols) { // returns placed items (+ overflow chips when a cluster needs more than maxCols lanes)
  var items = sorted(evs).map(function (e) { return { e: e, s: RI.toMin(e.start), en: Math.max(RI.toMin(e.end), RI.toMin(e.start) + 20) }; });
  var clusters = [], cur = null, curEnd = -1, out = [];
  items.forEach(function (it) { if (!cur || it.s >= curEnd) { cur = []; clusters.push(cur); curEnd = it.en; } else curEnd = Math.max(curEnd, it.en); cur.push(it); });
  function place(list, limit) {
    var colsEnd = [], placed = [], over = [];
    list.forEach(function (it) { var c = colsEnd.findIndex(function (end) { return end <= it.s; }); if (c < 0) { if (colsEnd.length >= limit) { over.push(it); return; } c = colsEnd.length; colsEnd.push(it.en); } else colsEnd[c] = it.en; it.col = c; placed.push(it); });
    return { placed: placed, over: over, n: colsEnd.length };
  }
  clusters.forEach(function (cl) {
    var r = place(cl, 99);
    if (maxCols && r.n > maxCols) {
      var ord = cl.slice().sort(function (a, b) { return prio(a.e) - prio(b.e) || a.s - b.s; });
      r = place(ord, maxCols - 1);
      if (r.over.length) {
        var s0 = Math.min.apply(null, r.over.map(function (i) { return i.s; })), e0 = Math.max.apply(null, r.over.map(function (i) { return i.en; }));
        r.placed.push({ more: r.over.map(function (i) { return i.e.id; }), s: s0, en: Math.max(e0, s0 + 45), col: maxCols - 1 });
        r.n = maxCols;
      } else r.n = Math.min(r.n, maxCols);
    }
    r.placed.forEach(function (it) { it.cols = r.n; out.push(it); });
  });
  return out;
}
function timeline(days, compact) {
  var H = compact ? 40 : 56;
  var evs = all().filter(function (e) { return e.start && !e.allDay && visible(e, true) && days.indexOf(e.start.slice(0, 10)) >= 0; });
  var sH = 7, eH = 22;
  evs.forEach(function (e) { var s = +e.start.slice(11, 13); var en = e.end.slice(0, 10) > e.start.slice(0, 10) ? 24 : Math.ceil(+e.end.slice(11, 13) + (+e.end.slice(14, 16)) / 60); sH = Math.min(sH, s); eH = Math.max(eH, en); });
  eH = Math.min(24, eH);
  var px = function (hm) { return (hm - sH * 60) * H / 60; };
  var total = (eH - sH) * H;
  var now = laNow();
  var colPx = Math.max(120, (Math.min(window.innerWidth || 1024, 1400) - 70) / days.length);
  var out = '';
  // all-day row
  var ad = all().filter(function (e) { return e.allDay && visible(e, true) && days.some(function (d) { return d >= e.start && d < e.end; }); });
  if (ad.length) out += '<div class="allday"><div class="lbl">All day</div><div class="items">' + ad.map(function (e) { return '<button type="button" class="ev st st-' + st(e) + workClass(e) + '" data-id="' + e.id + '" aria-label="' + h(srLabel(e)) + '"><span class="t">' + evIcons(e) + ' ' + h(e.title) + '</span></button>'; }).join('') + '</div></div>';
  if (days.length > 1) out += '<div class="tl"><div></div><div class="colhead" style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr))">' + days.map(function (d) { return '<div><button type="button" data-day="' + d + '" data-goday="1">' + dayLabel(d) + '</button></div>'; }).join('') + '</div></div>';
  out += '<div class="tl' + (compact ? ' week' : '') + '"><div class="gutter" style="height:' + total + 'px">';
  for (var hr = sH; hr <= eH; hr++) out += '<div style="top:' + ((hr - sH) * H) + 'px">' + (hr === 24 ? '12a' : (hr % 12 || 12) + (hr < 12 ? 'a' : 'p')) + '</div>';
  out += '</div><div class="cols" style="grid-template-columns:repeat(' + days.length + ',minmax(0,1fr));height:' + total + 'px">';
  days.forEach(function (d) {
    out += '<div class="col" data-col="' + d + '">';
    for (var hr = sH; hr < eH; hr++) { out += '<div class="hr" style="top:' + ((hr - sH) * H) + 'px"></div><div class="hr half" style="top:' + ((hr - sH) * H + H / 2) + 'px"></div>'; }
    var dayEvs = evs.filter(function (e) { return e.start.slice(0, 10) === d; });
    var base = RI.toMin(d + 'T00:00');
    var maxC = Math.max(2, Math.floor(colPx / (compact ? 40 : 80)));
    layout(dayEvs, maxC).forEach(function (it) {
      var e = it.e, s = it.s - base, en = Math.min(it.en - base, 24 * 60), cont = (it.en - base) > 24 * 60;
      var w = 100 / it.cols;
      if (it.more) { out += '<button type="button" class="ev more" data-more="' + it.more.join(',') + '" aria-label="' + it.more.length + ' more overlapping events" style="top:' + px(s) + 'px;height:' + Math.max(22, px(en) - px(s) - 2) + 'px;left:calc(' + (it.col * w) + '% + 2px);width:calc(' + w + '% - 4px)"><b>+' + it.more.length + '</b><span class="t">more</span></button>'; return; }
      out += '<button type="button" class="ev st st-' + st(e) + workClass(e) + (e._role === 'alt' && st(e) !== 'stillres' ? ' ghost' : '') + (state.selected[e.id] ? ' sel' : '') + (cont ? ' cont' : '') + (colPx * w / 100 < 115 ? ' narrow' : '') + '" data-id="' + e.id + '" aria-label="' + h(srLabel(e)) + '" style="top:' + px(s) + 'px;height:' + Math.max(18, px(en) - px(s) - 2) + 'px;left:calc(' + (it.col * w) + '% + 2px);width:calc(' + w + '% - 4px)">' +
        '<span class="icons">' + evIcons(e) + '</span><span class="t">' + h(compact ? (e.code || e.title) : (e.code ? e.code + ' · ' : '') + e.title) + '</span>' +
        '<span class="m">' + RI.fmtTime(e.start) + '–' + RI.fmtTime(e.end) + ' · ' + h(venueText(e)) + '</span></button>';
    });
    if (!compact) state.an.legs.forEach(function (lg) {
      var a = byId(lg.from), b = byId(lg.to); if (!a || a.start.slice(0, 10) !== d || !visible(a, true) || !visible(b, true)) return;
      var top = px(RI.toMin(a.end) - base);
      out += '<div class="tchip' + (lg.ok ? '' : ' bad') + '" style="top:' + (top - 9) + 'px">' + ic(lg.ok ? 'walk' : 'warn') + ' ' + legText(lg, true) + '</div>';
    });
    if (now.slice(0, 10) === d) { var nm = RI.toMin(now) - base; if (nm >= sH * 60 && nm <= eH * 60) out += '<div class="now" style="top:' + px(nm) + 'px" aria-label="Current time"></div>'; }
    out += '</div>';
  });
  out += '</div></div>';
  if (!evs.length && !ad.length) out += '<p class="empty">No events match your filters for this range.</p>';
  return out;
}
function legText(lg, short) {
  var t = lg.overlap ? 'Overlap!' : lg.gap + ' min gap';
  return t + (short ? ' / need ' + lg.need : ' (need ' + lg.need + ' min: ' + lg.label + (lg.est ? ', estimate' : '') + ')') + (lg.ok ? ' ✓' : ' ⚠');
}
function wide() { return window.matchMedia && window.matchMedia('(min-width: 720px)').matches; }
function dayPanel(d, forPrint) {
  var legs = state.an.legs.filter(function (l) { return byId(l.from).start.slice(0, 10) === d; });
  var conf = Object.keys(state.an.conflicts).map(byId).filter(function (e) { return e && e.start && e.start.slice(0, 10) === d && visible(e, true); });
  if (!legs.length && !conf.length) return '';
  var bad = legs.filter(function (l) { return !l.ok; }).length;
  var o = '<details class="panel"' + (forPrint || wide() || bad ? ' open' : '') + '><summary><h3>' + ic('walk') + ' Travel & conflicts: ' + dayLabel(d, true) + ' <span class="pcount">' + legs.length + ' leg' + (legs.length === 1 ? '' : 's') + (bad ? ', ' + bad + ' tight' : '') + ' · ' + conf.length + ' conflict' + (conf.length === 1 ? '' : 's') + '</span></h3></summary><ul>';
  legs.forEach(function (l) { var a = byId(l.from), b = byId(l.to); o += '<li class="' + (l.ok ? '' : 'warn') + '">' + (l.ok ? '' : ic('warn') + ' ') + h(a.code || a.title) + ' (' + h(RI.VENUE_NAMES[a.venue]) + ') → ' + h(b.code || b.title) + ' (' + h(RI.VENUE_NAMES[b.venue]) + '): ' + legText(l) + '</li>'; });
  conf.forEach(function (e) { o += '<li><span class="warn">' + ic('warn') + ' Conflict:</span> <a href="#" data-open="' + e.id + '">' + h(e.code || e.title) + '</a> (' + LABEL[st(e)] + ') overlaps ' + state.an.conflicts[e.id].map(function (id) { var c = byId(id); return h(c.code || c.title); }).join(', ') + '</li>'; });
  return o + '</ul></details>';
}
function altBar() {
  var n = Object.keys(GR).length; if (!n) return '';
  var changed = Object.keys(PRIM).filter(function (g) { return GR[g] && PRIM[g] !== GR[g].primary; }).length;
  return '<div class="altbar"><button type="button" class="chip" data-f="alts" data-v="1" aria-pressed="' + ui.showAlts + '">⇄ Show alternatives on grid</button><span class="foot">' + n + ' slot groups' + (changed ? ' · ' + changed + ' swapped' : '') + '. Tap an event → Alternatives to switch.</span></div>';
}
function shortName(e) { return e ? (e.code || e.title) : '?'; }
function legend() {
  return '<details class="legendwrap"' + (wide() ? ' open' : '') + '><summary>Legend · ◆ Partner party / ■ Official AWS / ▣ Work event / ◉ Tech tweeter</summary><div class="legend" aria-label="Legend">' + ['reserved', 'planned', 'walkin', 'wishlist', 'social', 'partner', 'info'].map(function (s) { return '<span><i class="st-' + s + '"></i>' + ic(ICON[s]) + ' ' + LABEL[s].split(' ·')[0] + '</span>'; }).join('') + '<span><i class="st-stillres"></i>' + ic('check') + ' Still reserved</span><span><i class="work-invite-swatch"></i> Work event / invite</span><span><i class="tech-tweeter-swatch"></i> Cool tech tweeter leaders</span><span>' + ic('star') + ' Pick</span><span>⇄ Alternatives</span><span class="warn">' + ic('warn') + ' Conflict</span></div></details>';
}

// ---------- agenda ----------
function card(e) {
  var s = st(e);
  var tags = [];
  tags.push('<span class="badge source-' + (e.sourceCategory === 'partner-party' ? 'partner' : 'aws') + '">' + (e.sourceCategory === 'partner-party' ? '◆ Partner party' : '■ Official AWS / trip') + '</span>');
  if (e.workInvite || e.techTweeter) tags.push(workBadge(e));
  tags.push('<span class="badge">' + ic(ICON[s] || 'cal') + ' ' + h(e.statusLabel && s === e.status ? e.statusLabel : LABEL[s]) + '</span>');
  if (e.picks) tags.push('<span class="badge">' + ic('star') + ' Pick' + (e.pickNote ? ': ' + h(e.pickNote) : '') + '</span>');
  if (state.an.conflicts[e.id]) tags.push('<span class="badge warn">' + ic('warn') + ' Conflict: ' + state.an.conflicts[e.id].map(function (id) { var c = byId(id); return h(c.code || c.title); }).join(', ') + '</span>');
  if (e._role === 'alt') tags.push('<span class="badge">⇄ Alternative to ' + h(shortName(byId(e._mainId))) + '</span>');
  else if (e._group) tags.push('<span class="badge">⇄ ' + e._alts.length + ' alternative' + (e._alts.length === 1 ? '' : 's') + '</span>');
  if (OV[e.id] && OV[e.id].rsvpd) tags.push('<span class="badge">You marked: RSVP\'d</span>');
  if (e.unverified) tags.push('<span class="badge">Unverified</span>');
  if (e.rsvpStatus) tags.push('<span class="badge">' + h(e.rsvpStatus) + '</span>');
  (state.an.feas[e.id] || []).forEach(function (f) { if (!f.ok) { var o = byId(f.other); tags.push('<span class="badge warn">' + ic('walk') + ' ' + (f.dir === 'from' ? 'After ' : 'Before ') + h(o.code || o.title) + ': ' + f.gap + '/' + f.need + ' min</span>'); } });
  var time = e.allDay ? 'All day' : e.start ? RI.fmtTime(e.start) + '<small>' + RI.fmtTime(e.end) + '</small>' : 'Time TBD';
  var sel = state.select ? '<input type="checkbox" class="selbox" data-selid="' + e.id + '" aria-label="Select ' + h(e.title) + '"' + (state.selected[e.id] ? ' checked' : '') + '> ' : '';
  return '<div class="card st st-' + s + workClass(e) + (e._role === 'alt' && s !== 'stillres' ? ' ghost' : '') + (state.selected[e.id] ? ' sel' : '') + '" data-id="' + e.id + '" role="button" tabindex="0" aria-label="' + h(srLabel(e)) + '"><div class="time">' + sel + time + '</div><div><span class="t">' + (e.code ? h(e.code) + ' · ' : '') + h(e.title) + '</span><div class="meta">' + ic('pin') + ' ' + h(venueText(e) || 'Location TBD') + '</div><div class="tags">' + tags.join('') + '</div></div></div>';
}
function agenda(days) {
  var list = sorted(all().filter(function (e) { return visible(e) && (!days || (e.start && days.indexOf(e.start.slice(0, 10)) >= 0)); }));
  var o = '<div class="agenda">'; var lastDay = null, lastCommitted = null;
  list.forEach(function (e) {
    var d = e.start ? e.start.slice(0, 10) : 'none';
    if (d !== lastDay) { o += '<h2>' + (d === 'none' ? 'Unscheduled / time unverified' : dayLabel(d, true) + ' · PST (Las Vegas = Vancouver time)') + '</h2>'; lastDay = d; lastCommitted = null; }
    if (RI.isCommitted(e, OV) && !e.allDay) {
      if (lastCommitted) { var lg = state.an.legs.find(function (l) { return l.from === lastCommitted.id && l.to === e.id; }); if (lg) o += '<div class="leg' + (lg.ok ? '' : ' bad') + '">' + ic(lg.ok ? 'walk' : 'warn') + ' Travel ' + h(RI.VENUE_NAMES[lastCommitted.venue]) + ' → ' + h(RI.VENUE_NAMES[e.venue]) + ': ' + legText(lg) + '</div>'; }
      lastCommitted = e;
    }
    o += card(e);
  });
  if (!list.length) o += '<p class="empty">No events match your filters.</p>';
  return o + '</div>';
}

// ---------- main render ----------
function render() {
  refreshPlan();
  renderDays();
  var m = $('#main'), o = '';
  if (state.select) o += '<div class="selbar"><span><b>' + Object.keys(state.selected).length + '</b> selected</span><span><button class="btn sm" id="selAll">Select visible</button> <button class="btn sm primary" id="selExport">Export selected</button> <button class="btn sm" id="selDone">Done</button></span></div>';
  if (ui.view === 'day') {
    o += '<div class="bar" style="margin-bottom:6px"><button class="btn sm" id="prevDay" aria-label="Previous day">' + ic('left') + '</button><h2 style="flex:1;margin:0;font-size:17px">' + dayLabel(ui.day, true) + ' <span class="foot">PST</span></h2><button class="btn sm hide-m" id="printDay">' + ic('print') + ' Print day</button><button class="btn sm" id="nextDay" aria-label="Next day">' + ic('right') + '</button></div>';
    o += legend() + altBar() + dayPanel(ui.day) + timeline([ui.day], false);
  } else if (ui.view === 'week') {
    o += '<div class="bar" style="margin-bottom:6px;flex-wrap:wrap"><h2 style="flex:1;margin:0;font-size:17px">' + (ui.week === 'trip' ? 'Trip: Sun Nov 29 – Fri Dec 4' : 'Week of Mon Nov 30') + '</h2><button class="btn sm" id="weekMode" aria-pressed="' + (ui.week === 'mon') + '">Mon-based week</button></div>' + legend() + altBar();
    o += timeline(ui.week === 'trip' ? TRIP_DAYS : MON_DAYS, true);
  } else if (ui.view === 'agenda') {
    o += '<div class="bar" style="margin-bottom:6px"><h2 style="flex:1;margin:0;font-size:17px">Agenda</h2><button class="btn sm" id="selMode" aria-pressed="' + state.select + '">' + ic('check') + ' Select</button></div>' + agenda(null);
  } else if (ui.view === 'parties') o += partiesView();
  else if (ui.view === 'cloudflare') o += cloudflareView();
  else o += guide();
  m.innerHTML = o;
  $('#filtersWrap').style.display = ui.view === 'guide' || ui.view === 'parties' || ui.view === 'cloudflare' ? 'none' : '';
}

// ---------- detail sheet ----------
var lastFocus = null;
function openSheet(html, keep) { if (!keep) { state.stack = []; state.cur = null; } if (!$('#sheet').classList.contains('open')) lastFocus = document.activeElement; $('#sheet').innerHTML = '<button class="btn close" data-close aria-label="Close">' + ic('x') + '</button>' + html; $('#sheet').classList.add('open'); $('#scrim').classList.add('open'); $('#sheet').scrollTop = 0; $('#sheet').focus(); }
function closeSheet() { state.stack = []; state.cur = null; $('#sheet').classList.remove('open'); $('#scrim').classList.remove('open'); if (lastFocus && lastFocus.focus) lastFocus.focus(); }
function link(href, label, cls) { return '<a class="btn sm ' + (cls || '') + '" href="' + h(href) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>'; }
function timeText(x) { return x.start ? dayLabel(x.start.slice(0, 10)) + ' ' + (x.allDay ? 'all day' : RI.fmtTime(x.start) + '–' + RI.fmtTime(x.end)) : 'time TBD'; }
function feasNote(x, an) {
  // conflicts + travel for event x under analysis an
  var parts = [], bad = false;
  var cf = (an.conflicts[x.id] || []).map(byId).filter(Boolean);
  if (cf.length) { bad = true; parts.push(ic('warn') + ' Clashes with ' + cf.map(function (c) { return h(shortName(c)) + (c._st === 'reserved' || c.status === 'reserved' ? ' (reserved)' : ''); }).join(', ')); }
  var legs = an.legs.filter(function (l) { return l.from === x.id || l.to === x.id; }).map(function (l) { return { dir: l.from === x.id ? 'to' : 'from', other: l.from === x.id ? l.to : l.from, gap: l.gap, need: l.need, ok: l.ok, est: l.est }; });
  if (!legs.length) legs = an.feas[x.id] || [];
  legs.forEach(function (f) { var o = byId(f.other); if (!o) return; if (!f.ok) bad = true; parts.push((f.ok ? ic('walk') : ic('warn')) + ' ' + (f.dir === 'from' ? 'after ' : 'before ') + h(shortName(o)) + ': ' + (f.gap < 0 ? 'overlap' : f.gap + '/' + f.need + ' min') + (f.est ? ' (est.)' : '') + (f.ok ? ' ✓' : ' tight')); });
  if (!parts.length) parts.push(ic('check') + ' No clash with your plan');
  return '<span class="' + (bad ? 'warn' : '') + '">' + parts.join(' · ') + '</span>';
}
function simulate(gid, id) { var p2 = Object.assign({}, PRIM); p2[gid] = id; var P2 = RI.plan(raw(), GR, p2, OV); return RI.analyze(RI.active(P2), OV); }
function miniCard(x, opts) {
  opts = opts || {}; var s = st(x);
  var role = x._role === 'main' ? '<span class="badge">Main pick</span>' : x._st === 'stillres' ? '<span class="badge warn">' + ic('check') + ' Still reserved</span>' : x._role === 'alt' ? '<span class="badge">Alternative</span>' : '';
  var o = '<div class="mini st-' + s + (x._role === 'alt' && s !== 'stillres' ? ' ghostm' : '') + '"><button type="button" class="minimain" data-open="' + x.id + '"><span class="t">' + (x.code ? h(x.code) + ' · ' : '') + h(x.title) + '</span>' +
    '<span class="m">' + h(timeText(x)) + ' · ' + h(venueText(x) || RI.VENUE_NAMES[x.venue] || '') + '</span>' +
    '<span class="tags"><span class="badge">' + ic(ICON[s] || 'cal') + ' ' + h(x.statusLabel && s === x.status ? x.statusLabel : LABEL[s] || s) + '</span>' + role + (x.picks ? '<span class="badge">' + ic('star') + ' Pick</span>' : '') + '</span>' +
    (opts.feas ? '<span class="m fz">' + opts.feas + '</span>' : '') + '</button>';
  var btns = '';
  if (opts.swap) btns += '<button type="button" class="btn sm primary" data-swap="' + opts.swap + '|' + x.id + '">⇄ Make this my main event</button>';
  if (opts.add || opts.addPair) btns += '<button type="button" class="btn sm" data-addalt="' + (opts.addPair || opts.add + '|' + x.id) + '">' + (opts.addPair ? '⇄ Choose this event' : '+ Add as alternative') + '</button>';
  if (opts.remove) btns += '<button type="button" class="btn sm ghostbtn" data-rmalt="' + opts.remove + '|' + x.id + '" aria-label="Remove ' + h(shortName(x)) + ' from this slot group">Remove</button>';
  return o + (btns ? '<div class="row">' + btns + '</div>' : '') + '</div>';
}
function slotCandidates(e, mode) {
  // mode 'find': overlapping this slot, no clash with reserved; 'suggest': nearest slots (±2h), same kind
  if (!e.start || e.allDay) return [];
  var kind = function (x) { return /Session|Workshop|Jam|Keynote/.test(x.type) ? 's' : 'p'; };
  var reserved = RI.active(all()).filter(function (c) { return c.start && !c.allDay && st(c) === 'reserved' && c.id !== e.id; });
  var inGroup = e._group ? GR[e._group].members : [];
  return all().filter(function (x) {
    if (x.id === e.id || !x.start || x.allDay || x.lock || inGroup.indexOf(x.id) >= 0) return false;
    var s = st(x); if (s === 'info' || s === 'skipped' || s === 'stillres' || s === 'reserved') return false;
    if (reserved.some(function (r) { return RI.overlaps(x, r); })) return false;
    if (mode === 'find') return RI.overlaps(x, e);
    return x.start.slice(0, 10) === e.start.slice(0, 10) && Math.abs(RI.toMin(x.start) - RI.toMin(e.start)) <= 120 && kind(x) === kind(e);
  }).sort(function (a, b) { return Math.abs(RI.toMin(a.start) - RI.toMin(e.start)) - Math.abs(RI.toMin(b.start) - RI.toMin(e.start)); });
}
function altSection(e) {
  var o = '<section class="alts" aria-labelledby="altH"><h3 id="altH">⇄ Alternatives</h3>';
  if (e.lock) {
    o += '<div class="note">' + ic('check') + ' ' + h(e.lockNote || 'Fixed event.') + '</div>';
    var cl = all().filter(function (x) { return x.id !== e.id && x.start && !x.allDay && st(x) !== 'info' && RI.overlaps(x, e); });
    if (cl.length) o += '<p class="foot">Other events at the same time clash with AMPED. Shown for information only, never as swap targets:</p>' + sorted(cl).map(function (x) { return miniCard(x, { feas: ic('warn') + ' Clashes with AMPED (fixed)' }); }).join('');
    return o + '</section>';
  }
  if (e._group) {
    var g = GR[e._group], mainE = byId(e._mainId);
    o += '<p class="foot"><b>' + h(g.label || 'Slot group') + '</b>' + (g.note ? ': ' + h(g.note) : '') + '</p>';
    if (e._role === 'alt') o += '<div class="note">' + (e._st === 'stillres' ? ic('warn') + ' <b>You switched away from this reserved seat.</b> It is still reserved in the AWS portal; release it there yourself if you will not attend (the app never unreserves anything). ' : '') + 'This is an alternative to <a href="#" data-open="' + mainE.id + '">' + h(shortName(mainE)) + '</a>.<div class="row"><button type="button" class="btn primary" data-swap="' + e._group + '|' + e.id + '">⇄ Make this my main event</button></div></div>';
    var still = all().filter(function (x) { return x._group === e._group && x._st === 'stillres'; });
    if (e._role === 'main' && still.length) o += '<div class="note danger">' + ic('warn') + ' Still reserved in the portal: ' + still.map(function (x) { return '<a href="#" data-open="' + x.id + '">' + h(shortName(x)) + '</a>'; }).join(', ') + '. Release it in the AWS portal yourself if you won\'t attend, or switch back. The app never unreserves anything.</div>';
    var others = g.members.filter(function (id) { return id !== e.id; }).map(byId).filter(Boolean);
    o += others.map(function (x) {
      var an = x._role === 'main' ? state.an : simulate(e._group, x.id);
      return miniCard(x, { feas: feasNote(x, an), swap: x._role === 'main' ? null : e._group, remove: e._group });
    }).join('');
    if (PRIM[e._group] && PRIM[e._group] !== g.primary && byId(g.primary)) o += '<div class="row"><button type="button" class="btn sm" data-revert="' + e._group + '">↺ Revert to original pick (' + h(shortName(byId(g.primary))) + ')</button></div>';
  } else {
    o += '<p class="foot">No alternatives yet.</p>';
    if (state.an.conflicts[e.id]) {
      var sug = slotCandidates(e, 'suggest').slice(0, 4);
      if (sug.length) o += '<p class="foot"><b>Suggested alternatives</b> (nearest slots, no clash with reserved seats):</p>' + sug.map(function (x) { return miniCard(x, { feas: feasNote(x, state.an), add: e.id }); }).join('');
    }
  }
  // generic helper + picker
  o += '<div class="row"><button type="button" class="btn sm" data-find="' + e.id + '" aria-expanded="' + !!state.find[e.id] + '">🔍 Find alternatives in this time slot</button></div>';
  if (state.find[e.id]) {
    var fl = slotCandidates(e, 'find');
    o += fl.length ? fl.map(function (x) { return miniCard(x, { feas: feasNote(x, state.an), add: e.id }); }).join('') : '<p class="foot">Nothing else in this time slot that avoids your reserved seats.</p>';
    var np = e.start ? PARTIES.filter(function (p) { return p.start && !p.calId && PADD.indexOf(p.id) < 0 && p.start.slice(0, 10) === e.start.slice(0, 10) && RI.overlaps({ start: p.start, end: p.end || addMin(p.start, 120) }, e); }).length : 0;
    if (np) o += '<p class="foot">' + np + ' more partner parties overlap this slot on the <a href="#" data-pday="' + e.start.slice(0, 10) + '">Parties tab</a> (add one to the calendar first, then use "Set as alternative of…").</p>';
  }
  var cands = sorted(all().filter(function (x) { return x.id !== e.id && x.start && !x.lock && st(x) !== 'info' && (!e._group || GR[e._group].members.indexOf(x.id) < 0); }));
  o += '<details class="picker"><summary>+ Add an alternative from all events</summary><label for="altPick" class="sr">Event</label><select id="altPick">' + cands.map(function (x) { return '<option value="' + x.id + '">' + h(timeText(x) + ' · ' + shortName(x) + (x.code ? ' · ' + x.title.slice(0, 40) : '')) + '</option>'; }).join('') + '</select><div class="row"><button type="button" class="btn sm" data-addpick="' + e.id + '">Add</button></div></details>';
  return o + '</section>';
}
function openEvent(id, push) {
  var e = byId(id); if (!e) return; var s = st(e);
  if (push && state.cur && state.cur !== id && $('#sheet').classList.contains('open')) state.stack.push(state.cur);
  if (!push) state.stack = [];
  state.cur = id;
  var o = '';
  if (state.stack.length) { var prev = byId(state.stack[state.stack.length - 1]); o += '<nav class="crumb" aria-label="Breadcrumb"><button type="button" class="btn sm" data-back="1">' + ic('left') + ' Back to ' + h(shortName(prev)) + '</button>' + (state.stack.length > 1 ? '<span class="foot"> ' + state.stack.map(function (x) { return h(shortName(byId(x))); }).join(' › ') + ' › ' + h(shortName(e)) + '</span>' : '') + '</nav>'; }
  o += '<div class="badge" style="margin-bottom:6px">' + ic(ICON[s] || 'cal') + ' ' + h(e.statusLabel && s === e.status ? e.statusLabel : LABEL[s]) + '</div>' + (e.workInvite || e.techTweeter ? ' ' + workBadge(e) : '') + (e.picks ? ' <span class="badge">' + ic('star') + ' Abraham\'s pick</span>' : '') + (e._role === 'main' ? ' <span class="badge">⇄ Main pick · ' + e._alts.length + ' alt.</span>' : e._role === 'alt' ? ' <span class="badge">⇄ Alternative</span>' : '') + (OV[id] && OV[id].rsvpd ? ' <span class="badge">You marked: RSVP\'d</span>' : '');
  o += '<h2 id="sheetTitle">' + (e.techTweeter ? '[Tech tweeter] ' : e.workInvite ? '[Work invite] ' : '') + h(e.title) + '</h2>';
  o += '<div class="row">' + (e.start ? link(RI.gcalUrl(e, OV), ic('cal') + ' Add to Google Calendar', 'primary big') : '') + link(RI.mapsUrl(e), ic('pin') + ' Maps') + link(RI.dirUrl(e), ic('walk') + ' Directions') + '</div>';
  if (e.start) o += '<p class="foot">Opens Google Calendar\'s "new event" page for this one event (date, time in Los Angeles time, place and notes pre-filled). It goes to your <b>default</b> calendar unless you pick "AWS re:Invent 2026" in the calendar menu before saving. On Android it may open in the browser or the Calendar app (unverified).</p>';
  o += '<dl>' + (e.code ? '<dt>Code</dt><dd>' + h(e.code) + '</dd>' : '') + '<dt>Type</dt><dd>' + h([e.catType || e.type, e.level].filter(Boolean).join(' · ')) + '</dd>';
  o += '<dt>When</dt><dd>' + (e.start ? dayLabel(e.start.slice(0, 10), true) + ', ' + (e.allDay ? 'all day' : RI.fmtTime(e.start) + ' – ' + RI.fmtTime(e.end) + (e.end.slice(0, 10) !== e.start.slice(0, 10) ? ' (next day)' : '')) + ' · PST (Las Vegas = Vancouver time)' : '<span class="unv">time unverified</span>') + '</dd>';
  o += '<dt>Venue</dt><dd>' + h(RI.VENUE_NAMES[e.venue] || 'Other') + (e.room ? ' · ' + h(e.room) : '') + '</dd>';
  if (e.address) o += '<dt>Address</dt><dd>' + h(e.address) + '</dd>';
  if (e.host) o += '<dt>Host</dt><dd>' + h(e.host) + '</dd>';
  o += '</dl>';
  if (e.reminder) o += '<div class="note">' + ic('info') + ' ' + h(e.reminder) + '</div>';
  if (e.rsvp) o += '<div class="note danger">' + ic('ticket') + ' <b>' + (OV[id] && OV[id].rsvpd ? 'You marked this as RSVP\'d (local note).' : 'Not registered.') + '</b> ' + h(e.rsvpStatus || '') + ' RSVP is a form in your name; only submit it yourself if you want to go.<div class="row">' + link(e.rsvp, 'Open RSVP page') + '<label class="inl"><input type="checkbox" data-rsvpd="' + id + '"' + (OV[id] && OV[id].rsvpd ? ' checked' : '') + '> I RSVP\'d myself</label></div></div>';
  if (e.venueNote) o += '<div class="note danger">' + ic('warn') + ' ' + h(e.venueNote) + '</div>';
  if (e.conflictNote) o += '<div class="note danger">' + ic('warn') + ' ' + h(e.conflictNote) + '</div>';
  var cf = state.an.conflicts[e.id];
  if (cf && e._role !== 'alt') o += '<div class="note danger"><b class="warn">' + ic('warn') + ' Overlaps:</b> ' + cf.map(function (cid) { var c = byId(cid); return '<a href="#" data-open="' + cid + '">' + h(c.code || c.title) + '</a> (' + RI.fmtTime(c.start) + ', ' + h(RI.VENUE_NAMES[c.venue]) + ')'; }).join('; ') + '</div>';
  if (e._role === 'alt' && e._st !== 'stillres') o += '<div class="note"><b>' + ic('walk') + ' If you make this your main event:</b> ' + feasNote(e, simulate(e._group, e.id)) + '</div>';
  var fz = state.an.feas[e.id];
  if (fz && fz.length && e._role !== 'alt') o += '<div class="note"><b>' + ic('walk') + ' Travel feasibility</b> (rules: 45 min same property, 75 between Caesars Palace/Forum/Venetian/Wynn, 90 with MGM; all including 30-min early arrival; off-campus = estimate)<ul>' + fz.map(function (f) { var c = byId(f.other); return '<li class="' + (f.ok ? '' : 'warn') + '">' + (f.dir === 'from' ? 'After ' : 'Before ') + h(c.code || c.title) + ' (' + h(RI.VENUE_NAMES[c.venue]) + '): ' + (f.gap < 0 ? 'overlaps' : f.gap + ' min gap') + ', need ' + f.need + ' (' + h(f.label) + ')' + (f.ok ? ' ✓' : ' ⚠ not feasible') + '</li>'; }).join('') + '</ul></div>';
  var legs = state.an.legs.filter(function (l) { return l.from === e.id || l.to === e.id; });
  if (legs.length) o += '<div class="note"><b>' + ic('walk') + ' Travel in your plan</b><ul>' + legs.map(function (l) { var a = byId(l.from), b = byId(l.to); return '<li class="' + (l.ok ? '' : 'warn') + '">' + h(a.code || a.title) + ' → ' + h(b.code || b.title) + ': ' + legText(l) + '</li>'; }).join('') + '</ul></div>';
  o += altSection(e);
  if (e.notes0) o += '<div class="note">' + h(e.notes0) + '</div>';
  if (e.desc) o += '<label>Description</label><div class="desc">' + h(e.desc) + '</div>';
  if (e.unverified) o += '<p class="foot"><span class="unv">Some details unverified</span>. Confirm in the AWS Events app or on the host page.</p>';
  o += '<label for="stSel">My status (saved on this device only; doesn\'t change anything in the AWS portal)</label><select id="stSel" data-id="' + e.id + '">' + [['', 'Original: ' + (LABEL[e.status] || e.status)], ['reserved', 'Reserved'], ['going', 'Going (my plan)'], ['walkin', 'Walk-in target'], ['wishlist', 'Wishlist'], ['skipped', 'Skipped']].map(function (x) { var cur = OV[e.id] && OV[e.id].status; return '<option value="' + x[0] + '"' + ((cur || '') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  if (!e._group || !GR[e._group].star) o += '<label class="inl"><input type="checkbox" data-pick="' + id + '"' + (e.picks ? ' checked' : '') + '> ★ Mark as my pick</label>';
  o += '<label for="noteTa">Personal notes</label><textarea id="noteTa" data-id="' + e.id + '" rows="3" placeholder="e.g. walk-up line at 2:45">' + h(OV[e.id] && OV[e.id].notes || '') + '</textarea>';
  o += '<div class="row">' + (e.start ? '<button class="btn sm" data-ics1="' + e.id + '">' + ic('down') + ' Download .ics for this event</button>' : '') + (e.source ? link(e.source, ic('ext') + ' Source') : '') + '</div>';
  if (e.start) o += '<p class="foot">On Android, tapping a downloaded single-event .ics may offer to open it in Google Calendar, depending on the phone and apps installed (unverified). The "Add to Google Calendar" button above is the reliable one-tap path.</p>';
  if (e.custom) o += '<div class="row"><button class="btn sm" data-edit="' + e.id + '">Edit</button><button class="btn sm" data-del="' + e.id + '">Delete</button></div>';
  if (e.fromParty) o += '<div class="row"><button class="btn sm" data-prem="' + e.id + '">Remove from my calendar</button></div>';
  openSheet(o, true);
}
function makeMain(gid, id) {
  var g = GR[gid]; if (!g) return; refreshPlan();
  var curId = (all().find(function (x) { return x._group === gid && x._role === 'main'; }) || {}).id; if (curId === id) return;
  var cur = byId(curId), nxt = byId(id);
  if ((cur && cur.lock) || (nxt && nxt.lock)) { toast('AMPED is fixed; no swaps'); return; }
  if (cur && st(cur) === 'reserved') {
    if (!confirm('"' + shortName(cur) + '" is a RESERVED seat.\n\nSwitching keeps it on your calendar as a "still reserved" marker. Your seat stays reserved in the AWS portal: release it there yourself if you will not attend. This app never unreserves anything.\n\nMake "' + shortName(nxt) + '" your main event?')) return;
  }
  var prev = PRIM[gid];
  if (id === g.primary) delete PRIM[gid]; else PRIM[gid] = id;
  saveGroups(); render(); openEvent(id, false);
  toast('Main event: ' + shortName(nxt), 'Undo', function () { if (prev) PRIM[gid] = prev; else delete PRIM[gid]; saveGroups(); render(); openEvent(prev || g.primary, false); toast('Reverted'); });
}
function removeFromGroups(id) {
  Object.keys(GR).forEach(function (gid) { var g = GR[gid]; var i = g.members.indexOf(id); if (i < 0) return; g.members.splice(i, 1); if (PRIM[gid] === id) delete PRIM[gid]; if (g.primary === id) g.primary = g.members[0]; if (g.members.length < 2) { delete GR[gid]; delete PRIM[gid]; } });
}
function addAlt(hostId, altId) {
  refreshPlan(); var host = byId(hostId), alt = byId(altId); if (!host || !alt || hostId === altId) return;
  if (host.lock || alt.lock) { toast('AMPED is fixed and can\'t be part of a swap'); return; }
  var gid = host._group;
  if (alt._group && alt._group === gid) { toast('Already an alternative'); return; }
  if (alt._group) { if (!confirm(shortName(alt) + ' is already in "' + (GR[alt._group].label || 'another group') + '". Move it here?')) return; removeFromGroups(altId); refreshPlan(); gid = byId(hostId)._group; }
  if (!gid) { gid = 'u-' + hostId; GR[gid] = { label: 'My alternatives for ' + shortName(host), primary: hostId, members: [hostId], note: '', user: true }; }
  GR[gid].members.push(altId); saveGroups(); render(); toast('Added ' + shortName(alt) + ' as an alternative');
}
document.addEventListener('change', function (ev) {
  if (ev.target.id === 'stSel') { var id = ev.target.dataset.id; OV[id] = OV[id] || {}; if (ev.target.value) OV[id].status = ev.target.value; else delete OV[id].status; save(LS.ov, OV); render(); openEvent(id); toast('Status saved on this device'); }
  if (ev.target.classList.contains('selbox')) { var sid = ev.target.dataset.selid; if (ev.target.checked) state.selected[sid] = 1; else delete state.selected[sid]; render(); }
  if (ev.target.dataset.check) { CHECK[ev.target.dataset.check] = ev.target.checked; save(LS.check, CHECK); }
  if (ev.target.id === 'importFile') importBackup(ev.target.files[0]);
  if (ev.target.dataset.rsvpd || ev.target.dataset.prsvp) {
    var rid = ev.target.dataset.rsvpd || partyEid(partyById(ev.target.dataset.prsvp)); OV[rid] = OV[rid] || {}; OV[rid].rsvpd = ev.target.checked; if (!ev.target.checked) delete OV[rid].rsvpd; save(LS.ov, OV);
    toast(ev.target.checked ? 'Marked RSVP\'d (local note only; nothing was sent)' : 'RSVP mark removed');
    if (ev.target.dataset.rsvpd) { render(); openEvent(rid, true); } else render();
  }
  if (ev.target.dataset.pick) { var pid2 = ev.target.dataset.pick; OV[pid2] = OV[pid2] || {}; OV[pid2].pick = ev.target.checked; save(LS.ov, OV); render(); openEvent(pid2, true); }
  if (ev.target.id === 'pfFit') { ui.pf.fit = +ev.target.value; persist(); render(); }
  if (ev.target.id === 'pfKind') { ui.pf.kind = ev.target.value; persist(); render(); }
  if (ev.target.id === 'pfSort') { ui.pf.sort = ev.target.value; persist(); render(); }
});
document.addEventListener('input', function (ev) {
  if (ev.target.id === 'noteTa') { var id = ev.target.dataset.id; OV[id] = OV[id] || {}; OV[id].notes = ev.target.value; save(LS.ov, OV); }
  if (ev.target.id === 'subUrl') { save(LS.sub, ev.target.value.trim()); $('#subOut').innerHTML = subLink(ev.target.value.trim()); }
  if (ev.target.id === 'pfQ') { ui.pf.q = ev.target.value; persist(); clearTimeout(window._pq); window._pq = setTimeout(function () { var pos = ev.target.selectionStart; render(); var q = $('#pfQ'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} } }, 250); }
  if (ev.target.id === 'q') { ui.q = ev.target.value; persist(); clearTimeout(window._qt); window._qt = setTimeout(function () { renderFilters(); render(); }, 150); }
});

// ---------- downloads/export ----------
function download(name, text, type) { var b = new Blob([text], { type: type }); var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
function inPlan(e) { var s = st(e); return s !== 'info' && s !== 'skipped' && s !== 'stillres' && e._role !== 'alt' && (RI.isCommitted(e, OV) || e.picks || (OV[e.id] && OV[e.id].rsvpd)); }
function exportSet(scope, withAlts) {
  var evs = all().filter(function (e) { return e.start; });
  if (scope === 'plan') evs = evs.filter(function (e) { return inPlan(e) || st(e) === 'stillres' || (withAlts && e._role === 'alt' && byId(e._mainId) && inPlan(byId(e._mainId))); });
  else if (scope === 'filtered') evs = evs.filter(function (e) { return visible(e); });
  else if (scope === 'selected') evs = evs.filter(function (e) { return state.selected[e.id]; });
  else if (scope === 'status') { var on = [].slice.call(document.querySelectorAll('[data-exst]:checked')).map(function (x) { return x.value; }); evs = evs.filter(function (e) { return on.indexOf(GROUP_OF[st(e)]) >= 0; }); }
  else { var inc = $('#exInfo') && $('#exInfo').checked; evs = evs.filter(function (e) { return inc || st(e) !== 'info'; }); }
  if (!withAlts) evs = evs.filter(function (e) { return e._role !== 'alt' || st(e) === 'stillres'; });
  return evs;
}
function alarmsChosen() { return [].slice.call(document.querySelectorAll('[data-alarm]:checked')).map(function (x) { return +x.value; }); }
function quickList() { return sorted(all().filter(function (e) { return e.start && inPlan(e); })); }
function qaRows() {
  var list = quickList().filter(function (e) { return state.qaDay === 'all' || e.start.slice(0, 10) === state.qaDay; });
  var done = list.filter(function (e) { return GADD[e.id] === 'done'; }).length;
  var o = '<div class="row" role="group" aria-label="Day for quick add">' + [['all', 'All days']].concat(TRIP_DAYS.map(function (d) { return [d, dayLabel(d)]; })).map(function (x) { return '<button type="button" class="chip" data-qaday="' + x[0] + '" aria-pressed="' + (state.qaDay === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
  o += '<div class="row"><button type="button" class="btn primary" id="qaNext">' + ic('cal') + ' ' + (state.qaDay === 'all' ? 'Add next' : 'Add this day\'s events: next') + '</button><span class="foot" id="qaCount">' + done + ' of ' + list.length + ' marked added</span><button type="button" class="btn sm" id="qaReset">Reset marks</button></div>';
  var lastDay = null;
  o += '<ol class="qa">' + list.map(function (e) {
    var d = e.start.slice(0, 10), hd = d !== lastDay && state.qaDay === 'all' ? '<li class="qahd">' + dayLabel(d, true) + '</li>' : ''; lastDay = d;
    var m = GADD[e.id];
    return hd + '<li class="qarow' + (m === 'done' ? ' done' : '') + '"><span><b>' + h(e.allDay ? 'All day' : RI.fmtTime(e.start)) + '</b> ' + h(shortName(e)) + (e.code ? ' · ' + h(e.title.slice(0, 48)) : '') + (m === 'done' ? ' <span class="badge">✓ added</span>' : m === 'opened' ? ' <span class="badge">opened</span>' : '') + '</span><span class="row"><button type="button" class="btn sm" data-qa="' + e.id + '">Add</button><button type="button" class="btn sm ghostbtn" data-qadone="' + e.id + '" aria-label="Toggle added mark">' + (m === 'done' ? 'Undo mark' : 'Mark done') + '</button></span></li>';
  }).join('') + '</ol>';
  return o;
}
function qaOpen(id) { var e = byId(id); if (!e) return; GADD[id] = GADD[id] === 'done' ? 'done' : 'opened'; state.qaLast = id; save(LS.gadd, GADD); window.open(RI.gcalUrl(e, OV), '_blank', 'noopener'); var box = $('#qaBox'); if (box) box.innerHTML = qaRows(); }
function qaNext() {
  if (state.qaLast && GADD[state.qaLast] === 'opened') GADD[state.qaLast] = 'done';
  var list = quickList().filter(function (e) { return state.qaDay === 'all' || e.start.slice(0, 10) === state.qaDay; });
  var nx = list.find(function (e) { return !GADD[e.id]; });
  save(LS.gadd, GADD);
  if (!nx) { $('#qaBox').innerHTML = qaRows(); toast('All events in this list are marked added'); return; }
  qaOpen(nx.id);
}
function listText() {
  var lastDay = null;
  return quickList().map(function (e) { var d = e.start.slice(0, 10); var hd = d !== lastDay ? '\n' + dayLabel(d, true) + ' (PST)\n' : ''; lastDay = d; return hd + '- ' + (e.allDay ? 'All day' : RI.fmtTime(e.start) + '–' + RI.fmtTime(e.end)) + ' · ' + (e.code ? e.code + ' · ' : '') + e.title + ' · ' + (venueText(e) || RI.VENUE_NAMES[e.venue]) + '\n  Add: ' + RI.gcalUrl(e, OV) + '\n  Map: ' + RI.mapsUrl(e); }).join('\n').trim();
}
function copyText(t) {
  function fallback() { var ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); toast(ok ? 'Copied' : 'Copy blocked: select the text below and copy it'); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('Copied event list with links'); }, fallback); else fallback();
}
function openExport(preScope) {
  var nSel = Object.keys(state.selected).length;
  var o = '<h2>Export & add to Google Calendar</h2>';
  o += '<nav class="toc"><a href="#exQuick">One-tap add (Android)</a> · <a href="#exIcs">.ics file (bulk import)</a> · <a href="#exSub">Subscribe link</a> · <a href="#exCopy">Copy list</a> · <a href="#exBk">Backup</a></nav>';
  // quick add
  o += '<section id="exQuick"><h3>' + ic('cal') + ' Quick add: one event per tap</h3><p class="foot">Each <b>Add</b> opens Google Calendar\'s pre-filled "new event" page (Los Angeles time) for <b>one</b> event; tap <b>Save</b> there. Google\'s link adds one event at a time; there is no single link that bulk-adds several events (use the .ics import below for bulk). Events go to your <b>default</b> calendar unless you choose "AWS re:Invent 2026" in the calendar menu before saving; the link can\'t pick the calendar. <b>Add next</b> marks the previous one done and opens the next. Marks are saved on this device only and don\'t check what Google actually saved. Showing your current plan: main picks only, no alternatives.</p><div id="qaBox">' + qaRows() + '</div></section>';
  // ics
  o += '<section id="exIcs"><h3>' + ic('down') + ' .ics file (bulk import)</h3><fieldset style="border:0;padding:0"><legend><b>What to export</b></legend>' +
    [['plan', 'My plan: reserved, planned, main picks (' + quickList().length + ')'], ['all', 'All events (' + exportSet('all', false).length + ', info layer optional)'], ['filtered', 'Current filters (' + all().filter(function (e) { return e.start && visible(e); }).length + ')'], ['selected', 'Selected (' + nSel + '). Use Select in Agenda'], ['status', 'By status:']].map(function (x) { return '<label class="inl blk"><input type="radio" name="scope" value="' + x[0] + '"' + ((preScope || 'plan') === x[0] ? ' checked' : '') + '> ' + x[1] + '</label>'; }).join('') +
    '<div class="row" style="padding-left:30px">' + GROUPS.map(function (g) { return '<label class="inl"><input type="checkbox" data-exst value="' + g[0] + '"' + (['reserved', 'planned'].indexOf(g[0]) >= 0 ? ' checked' : '') + '> ' + g[1] + '</label>'; }).join('') + '</div>' +
    '<label class="inl blk"><input type="checkbox" id="exAlts"> Include alternatives as tentative (marked [alternative], free/busy = free, no reminders)</label>' +
    '<label class="inl blk"><input type="checkbox" id="exInfo"> Include Info/Tips layer when exporting "All"</label></fieldset>';
  o += '<fieldset style="border:0;padding:0"><legend><b>Reminders</b></legend><div class="row">' + [[60, '60 min'], [30, '30 min'], [10, '10 min']].map(function (a) { return '<label class="inl"><input type="checkbox" data-alarm value="' + a[0] + '"' + (a[0] !== 60 ? ' checked' : '') + '> ' + a[1] + ' before</label>'; }).join('') + '</div><p class="foot">Google Calendar may ignore reminders inside imported files and use the calendar\'s default notifications instead (unverified).</p></fieldset>';
  o += '<div class="row"><button class="btn primary" id="doExport">' + ic('down') + ' Download .ics</button>' + (navigator.share ? '<button class="btn" id="doShare">' + ic('ext') + ' Share…</button>' : '') + '</div>';
  o += '<div class="note"><b>Bulk import: once, on the Google Calendar website.</b> The Google Calendar Android app can\'t import .ics files. Use <b>calendar.google.com</b> in a computer browser, or in Chrome on your phone with ⋮ → <b>Desktop site</b> (usually works; unverified).<ol style="margin:6px 0;padding-left:20px"><li>Left sidebar: <b>Other calendars ＋ → Create new calendar</b>, name it <b>AWS re:Invent 2026</b> → Create calendar.</li><li><b>Settings ⚙ → Settings → Import &amp; export → Import</b>: choose the .ics file and set <b>Add to calendar</b> = <b>AWS re:Invent 2026</b> → Import.</li><li>Set the colour: in the sidebar under <b>My calendars</b>, hover/tap the calendar → ⋮ → <b>Banana</b> (or ＋ custom <b>#F6BF26</b>).</li><li>On Android it then syncs automatically. If it doesn\'t show up: Calendar app → ☰ → make sure <b>AWS re:Invent 2026</b> is ticked; in Settings → your account, check the calendar\'s sync is on.</li></ol>Google does <b>not</b> import per-event colours; the calendar colour is what makes these banana yellow. Re-importing the same file can create duplicates, so delete that calendar and import into a fresh one instead. Menu labels may differ slightly if Google changed its UI.</div></section>';
  // subscribe
  var sub = load(LS.sub, '');
  o += '<section id="exSub"><h3>' + ic('ext') + ' Subscribe link (optional, needs a hosted .ics)</h3><p class="foot">Only if you later put the .ics at a private <b>https</b> URL (e.g. a pre-signed S3 link). Google polls subscribed calendars on its own schedule, which can take hours or more, so changes show up slowly (unverified). Subscribed calendars are read-only. The link works on the Google Calendar website; how the Android app handles it is unverified.</p><label for="subUrl">https URL of your hosted .ics</label><input id="subUrl" type="url" inputmode="url" placeholder="https://…/reinvent-2026-all.ics" value="' + h(sub) + '"><div class="row" id="subOut">' + subLink(sub) + '</div></section>';
  // copy
  o += '<section id="exCopy"><h3>Copy event list with links</h3><p class="foot">Fallback: copies your plan as text with one "Add" link and one Map link per event. Paste it into Keep, email or a chat with yourself, then tap the links one by one.</p><div class="row"><button type="button" class="btn sm" id="copyList">Copy list</button></div><details><summary>Show text</summary><textarea readonly rows="8" id="copyTa">' + h(listText()) + '</textarea></details></section>';
  o += '<section id="exBk"><h3>Backup of my changes</h3><p class="foot">Status changes, notes, picks, alternatives and swaps, added parties, custom events, quick-add marks and checklist ticks are stored in this browser only.</p><div class="row"><button class="btn sm" id="bkExport">' + ic('down') + ' Export JSON backup</button><label class="btn sm" style="margin:0;color:var(--text)">' + ic('up') + ' Import JSON<input type="file" id="importFile" accept="application/json,.json" class="sr"></label><button class="btn sm" id="resetAlts">Reset alternatives to defaults</button></div></section>';
  openSheet(o);
}
function subLink(u) { return /^https:\/\/\S+$/i.test(u || '') ? '<a class="btn sm primary" id="subLink" href="' + h(RI.subscribeUrl(u)) + '" target="_blank" rel="noopener noreferrer">' + ic('cal') + ' Subscribe in Google Calendar (web)</a>' : '<span class="foot">Paste an https:// link to build the subscribe link.</span>'; }
function doExport(share) {
  var scope = (document.querySelector('[name=scope]:checked') || {}).value || 'plan';
  var evs = exportSet(scope, $('#exAlts') && $('#exAlts').checked); if (!evs.length) { toast('Nothing to export for that choice'); return; }
  var ics = RI.buildICS(evs, { overrides: OV, alarms: alarmsChosen() });
  var name = 'reinvent-2026-' + scope + '.ics';
  if (share && navigator.canShare) { var f = new File([ics], name, { type: 'text/calendar' }); if (navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: 'AWS re:Invent 2026' }).catch(function () {}); return; } }
  download(name, ics, 'text/calendar;charset=utf-8'); toast('Exported ' + evs.length + ' events');
}
function backupObj() { return { app: 'ri26', v: 2, saved: new Date().toISOString(), overrides: OV, custom: CUSTOM, checklist: CHECK, groups: GR, prim: PRIM, parties: PADD, gadded: GADD }; }
function importBackup(file) {
  if (!file) return; var r = new FileReader();
  r.onload = function () { try { var d = JSON.parse(r.result); if (d.app !== 'ri26') throw 0; OV = d.overrides || {}; CUSTOM = d.custom || []; CHECK = d.checklist || {}; GR = d.groups || clone(SEED_GROUPS); PRIM = d.prim || {}; PADD = d.parties || []; GADD = d.gadded || {};
    save(LS.ov, OV); save(LS.custom, CUSTOM); save(LS.check, CHECK); saveGroups(); save(LS.padd, PADD); save(LS.gadd, GADD); closeSheet(); render(); toast('Backup imported'); } catch (e) { toast('That file is not a valid backup'); } };
  r.readAsText(file);
}
// ---------- custom events ----------
function openCustom(id) {
  var e = id ? byId(id) : { title: '', start: ui.day + 'T18:00', end: ui.day + 'T19:00', venue: 'OTHER', room: '', address: '', desc: '', type: 'Custom' };
  var o = '<h2>' + (id ? 'Edit' : 'Add') + ' my event</h2><p class="foot">Flights, dinners, meetups… Saved on this device and included in exports.</p><form id="cform">' +
    '<label for="cf-t">Title</label><input id="cf-t" required value="' + h(e.title) + '">' +
    '<label for="cf-d">Date</label><input id="cf-d" type="date" min="2026-11-25" max="2026-12-08" required value="' + e.start.slice(0, 10) + '">' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><div><label for="cf-s">Start</label><input id="cf-s" type="time" required value="' + e.start.slice(11, 16) + '"></div><div><label for="cf-e">End</label><input id="cf-e" type="time" required value="' + e.end.slice(11, 16) + '"></div></div>' +
    '<label for="cf-v">Venue</label><select id="cf-v">' + VENUES.map(function (v) { return '<option value="' + v[0] + '"' + (e.venue === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') + '</select>' +
    '<label for="cf-r">Place / room</label><input id="cf-r" value="' + h(e.room) + '">' +
    '<label for="cf-a">Address (for Maps)</label><input id="cf-a" value="' + h(e.address) + '">' +
    '<label for="cf-n">Details</label><textarea id="cf-n" rows="3">' + h(e.desc) + '</textarea>' +
    '<div class="row"><button class="btn primary" type="submit">Save</button></div></form>';
  openSheet(o);
  $('#cform').addEventListener('submit', function (ev) {
    ev.preventDefault(); var d = $('#cf-d').value, s = $('#cf-s').value, en = $('#cf-e').value;
    var endD = en <= s ? new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10) : d;
    var ne = { id: id || 'c-' + Date.now().toString(36), custom: true, code: '', title: $('#cf-t').value.trim() || 'My event', status: 'going', type: 'Custom', start: d + 'T' + s, end: endD + 'T' + en, venue: $('#cf-v').value, room: $('#cf-r').value, address: $('#cf-a').value, desc: $('#cf-n').value, tags: ['Custom'], source: '', picks: false };
    ne.mapsQuery = [ne.room, ne.address].filter(Boolean).join(', ') || (ne.venue !== 'OTHER' ? RI.VENUE_NAMES[ne.venue] + ' Las Vegas' : ne.title);
    CUSTOM = CUSTOM.filter(function (x) { return x.id !== ne.id; }).concat([ne]); save(LS.custom, CUSTOM); closeSheet(); render(); toast('Saved');
  });
}
// ---------- guide ----------
function guide() {
  var G = window.__GUIDE__; var src = function (k) { var u = GUIDE_SRC[k]; return u ? '<sup><a href="' + h(u) + '" target="_blank" rel="noopener noreferrer">[' + h(k) + ']</a></sup>' : ''; };
  var o = '<div class="guide"><div class="panel"><b>First-timer guide</b>, offline. <span class="foot">Last updated Nov 2, 2026; verify in the AWS Events app. <span class="unv">⚠</span> = uncertain.</span></div>';
  G.forEach(function (sec, si) {
    o += '<details' + (si < 2 ? ' open' : '') + '><summary>' + ic(sec.icon || 'info') + ' ' + h(sec.title) + '</summary>';
    if (sec.table) o += '<table>' + sec.table.map(function (r, ri) { return '<tr>' + r.map(function (c) { return ri ? '<td>' + c + '</td>' : '<th>' + h(c) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table>';
    if (sec.items) o += '<ul class="' + (sec.check ? 'check' : '') + '">' + sec.items.map(function (it, ii) {
      var txt = it[0], s = it[1], unv = it[2];
      var body = txt + (unv ? ' <span class="unv">⚠ unverified</span>' : '') + (s ? ' ' + src(s) : '');
      if (sec.check) { var key = 'c' + si + '-' + ii; return '<li><label><input type="checkbox" data-check="' + key + '"' + (CHECK[key] ? ' checked' : '') + '> <span>' + body + '</span></label></li>'; }
      return '<li>' + body + '</li>';
    }).join('') + '</ul>';
    o += '</details>';
  });
  o += '<p class="foot">Sources: ' + Object.keys(GUIDE_SRC).map(function (k) { return '<a href="' + h(GUIDE_SRC[k]) + '" target="_blank" rel="noopener noreferrer">[' + h(k) + ']</a>'; }).join(' ') + '</p></div>';
  return o;
}
// ---------- parties tab ----------
var REG = { open: 'Open registration', approval: 'Approval required', invite: 'Invite only / restricted', waitlist: 'Waitlist active', full: 'At capacity', none: 'No registration (walk in)', unknown: 'Unknown' };
function partyEid(p) { return p.calId || p.id; }
function partyInCal(p) { return !!p.calId || PADD.indexOf(p.id) >= 0; }
function partyClash(p) {
  if (!p.start) return [];
  var w = { start: p.start, end: p.end || addMin(p.start, 120) }, self = partyEid(p);
  return state.an.chain.filter(function (c) { return c.id !== self && !c.allDay && RI.overlaps(w, c); });
}
function partiesView() {
  var f = ui.pf;
  var list = PARTIES.filter(function (p) {
    if (f.day && p.day !== f.day) return false;
    if (f.open && !(p.reg === 'open' || p.reg === 'none')) return false;
    if (f.fit && p.fit < f.fit) return false;
    if (f.kind === 'official' && !p.official) return false; if (f.kind === 'partner' && p.official) return false;
    if (f.kind === 'star' && !p.star) return false;
    if (f.rsvpd && !(OV[partyEid(p)] && OV[partyEid(p)].rsvpd)) return false;
    if (f.hideClash && partyClash(p).length) return false;
    if (f.q) { var hay = (p.title + ' ' + p.host + ' ' + p.location + ' ' + p.why).toLowerCase(); if (f.q.toLowerCase().split(/\s+/).some(function (w) { return w && hay.indexOf(w) < 0; })) return false; }
    return true;
  });
  var sorters = { time: function (a, b) { return (a.start || a.day + 'T99').localeCompare(b.start || b.day + 'T99'); }, fit: function (a, b) { return b.fit - a.fit || (a.start || '').localeCompare(b.start || ''); }, host: function (a, b) { return a.host.localeCompare(b.host); } };
  list.sort(sorters[f.sort] || sorters.time);
  var o = '<div class="parties"><div class="bar" style="flex-wrap:wrap"><h2 style="flex:1;margin:0;font-size:17px">Parties & socials <span class="foot">' + list.length + ' of ' + PARTIES.length + '</span></h2></div>';
  o += '<p class="foot">Every partner party from conferenceparties.com (pulled Nov 2, 2026) plus official AWS socials. <b>Nothing here is registered</b> unless you tick "I RSVP\'d" yourself; RSVP pages are forms in your name and the app never submits them. Times are PST. "Third-party listing" = not checked on the host page; verify there.</p>';
  o += '<div class="pf"><div class="row" role="group" aria-label="Day">' + [['', 'All days']].concat(TRIP_DAYS.map(function (d) { return [d, dayLabel(d)]; })).map(function (x) { return '<button type="button" class="chip" data-pf="day" data-v="' + x[0] + '" aria-pressed="' + (f.day === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div>';
  o += '<div class="row"><button type="button" class="chip" data-pf="open" aria-pressed="' + f.open + '">Show only open registration</button><button type="button" class="chip" data-pf="hideClash" aria-pressed="' + f.hideClash + '">Hide clashes with my plan</button><button type="button" class="chip" data-pf="rsvpd" aria-pressed="' + f.rsvpd + '">I RSVP\'d</button></div>';
  o += '<div class="row"><label class="inl">Fit <select id="pfFit">' + [[0, 'All'], [2, 'Good+'], [3, 'Best']].map(function (x) { return '<option value="' + x[0] + '"' + (f.fit === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label><label class="inl">Show <select id="pfKind">' + [['all', 'All'], ['star', '★ Recommended'], ['official', 'Official AWS'], ['partner', 'Partner parties']].map(function (x) { return '<option value="' + x[0] + '"' + (f.kind === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label><label class="inl">Sort <select id="pfSort">' + [['time', 'Day & time'], ['fit', 'Fit for me'], ['host', 'Host']].map(function (x) { return '<option value="' + x[0] + '"' + (f.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></label></div>';
  o += '<label for="pfQ" class="sr">Search parties</label><input id="pfQ" type="search" placeholder="Search host, venue, topic…" value="' + h(f.q) + '"></div>';
  var lastDay = null;
  list.forEach(function (p) {
    if (f.sort === 'time' && p.day !== lastDay) { o += '<h3 class="pday">' + dayLabel(p.day, true) + '</h3>'; lastDay = p.day; }
    var eid = partyEid(p), inCal = partyInCal(p), ev = byId(eid), clash = partyClash(p), rs = OV[eid] && OV[eid].rsvpd;
    var isPick = ev ? ev.picks : false;
    var time = p.start ? (f.sort === 'time' ? '' : dayLabel(p.day) + ' ') + RI.fmtTime(p.start) + (p.end && !p.noEnd ? '–' + RI.fmtTime(p.end) : ' (end not listed)') : h(p.timeText || 'Time not listed');
    o += '<article class="pcard' + (p.star ? ' star' : '') + workClass(p) + '" aria-label="' + h(p.title) + '">';
    o += '<div class="ptop"><span class="ptime">' + time + '</span>' + (p.workInvite || p.techTweeter ? workBadge(p) : '') + (p.star ? '<span class="badge">' + ic('star') + ' Recommended</span>' : '') + (isPick ? '<span class="badge">' + ic('star') + ' My pick</span>' : '') + '</div>';
    o += '<h4>' + h(p.title) + '</h4><div class="meta">' + h(p.host) + ' · ' + ic('pin') + ' ' + h(p.location || 'Location not listed') + (p.mapsQuery ? ' · <a href="' + h(RI.mapsUrl({ mapsQuery: p.mapsQuery })) + '" target="_blank" rel="noopener noreferrer">Maps</a>' : '') + '</div>';
    o += '<div class="tags"><span class="badge reg-' + p.reg + '">' + ic('ticket') + ' ' + h(REG[p.reg] || p.reg) + '</span><span class="badge">' + h(/confirmed|checked/.test(p.confirmed) ? '✓ ' + p.confirmed : p.confirmed) + '</span>' + (rs ? '<span class="badge">You marked: RSVP\'d</span>' : '') + (inCal ? '<span class="badge">' + ic('cal') + ' In my calendar</span>' : '') + '</div>';
    o += '<div class="fit">Fit ' + '<span aria-label="' + p.fit + ' of 3">' + '●●●'.slice(0, p.fit) + '○○○'.slice(0, 3 - p.fit) + '</span> ' + h(p.why) + '</div>';
    if (p.regText) o += '<div class="foot">' + h(p.regText) + (p.note ? ' · ' + h(p.note) : '') + '</div>';
    if (clash.length) o += '<div class="warn">' + ic('warn') + ' Clashes with ' + clash.map(function (c) { return h(shortName(c)) + (st(c) === 'reserved' ? ' (reserved)' : c.lock ? ' (fixed)' : ''); }).join(', ') + '</div>';
    o += '<div class="row">' + (inCal ? '<button type="button" class="btn sm" data-open="' + eid + '">Open in calendar</button>' : p.start ? '<button type="button" class="btn sm" data-padd="' + p.id + '">+ Add to my calendar</button>' : '') +
      (p.start ? '<button type="button" class="btn sm" data-ppick="' + p.id + '" aria-pressed="' + !!isPick + '">' + ic('star') + ' ' + (isPick ? 'My pick ✓' : 'Make my pick') + '</button><button type="button" class="btn sm" data-palt="' + p.id + '">⇄ Set as alternative of…</button>' : '') +
      '<label class="inl"><input type="checkbox" data-prsvp="' + p.id + '"' + (rs ? ' checked' : '') + '> I RSVP\'d</label></div>';
    o += '<div class="row">' + (p.rsvp ? '<a class="btn sm" href="' + h(p.rsvp) + '" target="_blank" rel="noopener noreferrer">' + ic('ext') + ' RSVP page</a>' : '') + (p.source ? '<a class="foot" href="' + h(p.source) + '" target="_blank" rel="noopener noreferrer">source</a>' : '') + '</div>';
    o += '</article>';
  });
  if (!list.length) o += '<p class="empty">No parties match these filters.</p>';
  return o + '</div>';
}
function ensureParty(pid) { var p = partyById(pid); if (!p) return null; if (!p.calId && PADD.indexOf(pid) < 0) { PADD.push(pid); save(LS.padd, PADD); } refreshPlan(); return partyEid(p); }
function openAltPicker(pid) {
  var eid = ensureParty(pid); var e = byId(eid); if (!e) return;
  var cands = all().filter(function (x) { return x.id !== eid && x.start && !x.allDay && !x.lock && st(x) !== 'info' && x.start.slice(0, 10) === e.start.slice(0, 10); })
    .sort(function (a, b) { return Math.abs(RI.toMin(a.start) - RI.toMin(e.start)) - Math.abs(RI.toMin(b.start) - RI.toMin(e.start)); });
  var o = '<h2 id="sheetTitle">Set "' + h(e.title) + '" as an alternative of…</h2><p class="foot">Pick the event it would replace (same day, nearest first). It joins that event\'s slot group; you can then switch your main event from either detail page. AMPED is fixed and not offered.</p>';
  o += cands.length ? cands.map(function (x) { return miniCard(x, { feas: feasNote(x, state.an), addPair: x.id + '|' + eid }); }).join('') : '<p class="empty">No other events that day.</p>';
  openSheet(o);
}

function cfFitClass(v) { return 'fit-' + (v || 'unknown'); }
function cfRegLabel(e) {
  if (e.registrationRequired === true) return 'Registration required';
  if (e.registrationRequired === false) return 'Walk-in · no registration';
  return 'Registration not listed';
}
function cloudflareView() {
  var data = CLOUDFLARE || { events: [], meta: {} };
  var meta = data.meta || {};
  var list = (data.events || []).slice();
  var o = '<div class="cloudflare parties"><div class="bar" style="flex-wrap:wrap"><h2 style="flex:1;margin:0;font-size:17px">Cloudflare · Region: Earth <span class="foot">separate from the main calendar</span></h2></div>';
  o += '<p class="foot">' + h(meta.when || 'Dec 1–3, 2026') + ' · ' + h(meta.where || 'Category 10, Las Vegas') + ' · Times are Pacific (PST, UTC−8). Checked ' + h(meta.checkedOn || '') + '. <b>These events are not on the main calendar and are not in reinvent-2026-all.ics.</b> Nothing has been registered for you. Use the Google Calendar quick-add links (ctz=America/Los_Angeles) or download the separate Cloudflare .ics and import it from Google Calendar on the web.</p>';
  if (meta.note) o += '<p class="foot">' + h(meta.note) + '</p>';
  o += '<div class="row">' + (meta.register ? '<a class="btn sm primary" href="' + h(meta.register) + '" target="_blank" rel="noopener noreferrer">' + ic('ext') + ' Registration page</a>' : '') + (meta.page ? '<a class="btn sm" href="' + h(meta.page) + '" target="_blank" rel="noopener noreferrer">' + ic('ext') + ' Event page</a>' : '') + '<button type="button" class="btn sm" id="cfIcs">' + ic('down') + ' Download Cloudflare .ics</button></div>';
  var rec = list.filter(function (e) { return e.fitVerdict === 'fits'; });
  if (rec.length) {
    o += '<h3 class="pday">Recommended · Fits your availability</h3>';
    rec.forEach(function (e) { o += cfCard(e, true); });
  }
  var rest = list.filter(function (e) { return e.fitVerdict !== 'fits'; });
  var last = null;
  rest.forEach(function (e) {
    var head = e.fitLabel || 'Other';
    if (head !== last) { o += '<h3 class="pday">' + h(head) + '</h3>'; last = head; }
    o += cfCard(e, false);
  });
  if (!list.length) o += '<p class="empty">No Cloudflare events loaded.</p>';
  return o + '</div>';
}
function cfCard(e, recommended) {
  var time = e.start ? dayLabel(e.start.slice(0, 10), true) + ' · ' + RI.fmtTime(e.start) + (e.end ? '–' + RI.fmtTime(e.end) : '') + ' PST' : 'Time not listed';
  var loc = [e.room, e.address].filter(Boolean).join(' · ') || 'Location not listed';
  var o = '<article class="pcard cfcard ' + cfFitClass(e.fitVerdict) + (recommended ? ' star' : '') + '" aria-label="' + h(e.title) + '">';
  o += '<div class="ptop"><span class="ptime">' + h(time) + '</span><span class="badge ' + cfFitClass(e.fitVerdict) + '">' + h(e.fitLabel || 'Unscored') + '</span>' + (recommended ? '<span class="badge">' + ic('star') + ' Recommended</span>' : '') + '</div>';
  o += '<h4>' + h(e.title) + '</h4><div class="meta">' + h(e.host || 'Cloudflare') + ' · ' + ic('pin') + ' ' + h(loc) + (e.mapsQuery || e.address ? ' · <a href="' + h(RI.mapsUrl(e)) + '" target="_blank" rel="noopener noreferrer">Maps</a>' : '') + '</div>';
  o += '<div class="tags"><span class="badge reg-' + (e.registrationRequired === false ? 'none' : e.registrationRequired ? 'approval' : 'unknown') + '">' + ic('ticket') + ' ' + h(cfRegLabel(e)) + '</span>';
  if (e.capacityNote) o += '<span class="badge">' + h(e.capacityNote.length > 90 ? e.capacityNote.slice(0, 90) + '…' : e.capacityNote) + '</span>';
  o += '</div>';
  if (e.fitReason) o += '<div class="fit">' + h(e.fitReason) + '</div>';
  if (e.desc) o += '<div class="foot">' + h(e.desc) + '</div>';
  o += '<div class="row">';
  if (e.start && e.end) o += '<a class="btn sm primary" href="' + h(RI.gcalUrl(e, {})) + '" target="_blank" rel="noopener noreferrer">' + ic('cal') + ' Add to Google Calendar</a>';
  if (e.rsvp) o += '<a class="btn sm" href="' + h(e.rsvp) + '" target="_blank" rel="noopener noreferrer">' + ic('ext') + ' ' + (e.registrationRequired === false ? 'Event / register page' : 'Register') + '</a>';
  o += '</div></article>';
  return o;
}
function downloadCloudflareIcs() {
  var evs = (CLOUDFLARE.events || []).filter(function (e) { return e.start && e.end; });
  if (!evs.length) { toast('No timed Cloudflare events to export'); return; }
  var ics = RI.buildICS(evs, { alarms: [30, 10], calName: 'Cloudflare Region: Earth · re:Invent 2026', calDesc: 'Cloudflare Region: Earth events in Las Vegas during re:Invent week (Dec 1–3, 2026). Separate from the main re:Invent calendar. Times are Pacific (PST). Each event description includes a Google Calendar quick-add link (ctz=America/Los_Angeles).', colorName: 'orange', colorHex: '#EB5729' });
  download('reinvent-2026-cloudflare.ics', ics, 'text/calendar;charset=utf-8');
  toast('Exported ' + evs.length + ' Cloudflare events (separate calendar)');
}
function printDay() {
  var d = ui.day; var list = sorted(all().filter(function (e) { return e.start && e.start.slice(0, 10) === d && visible(e, true); }));
  $('#print').innerHTML = '<h1>AWS re:Invent 2026: ' + dayLabel(d, true) + ' (PST)</h1>' + dayPanel(d, true) + list.map(card).join('');
  window.print();
}

// ---------- events ----------
document.addEventListener('click', function (ev) {
  var t = ev.target;
  if (t.closest('[data-close]') || t.id === 'scrim') { closeSheet(); return; }
  var b;
  if ((b = t.closest('[data-goday]'))) { ui.day = b.dataset.day; ui.view = 'day'; persist(); render(); return; }
  if ((b = t.closest('#days [data-day]'))) { ui.day = b.dataset.day; if (ui.view === 'week' || ui.view === 'guide') ui.view = 'day'; if (ui.view === 'agenda') { ui.days = [b.dataset.day]; renderFilters(); } persist(); render(); return; }
  if ((b = t.closest('nav.views [data-view]'))) { ui.view = b.dataset.view; persist(); render(); window.scrollTo(0, 0); return; }
  if ((b = t.closest('[data-more]'))) { var ids = b.dataset.more.split(',').map(byId).filter(Boolean); openSheet('<h2 id="sheetTitle">' + ids.length + ' more overlapping events</h2><p class="foot">Hidden to keep the timeline readable. Reserved, planned, picks and walk-ins are always shown first.</p>' + sorted(ids).map(card).join('')); return; }
  if ((b = t.closest('#toastAct'))) { var fn = toastFn; toastFn = null; $('#toast').classList.remove('show'); if (fn) fn(); return; }
  if ((b = t.closest('[data-back]'))) { var pv = state.stack.pop(); state.cur = null; openEvent(pv, true); return; }
  if ((b = t.closest('[data-swap]'))) { var sw = b.dataset.swap.split('|'); makeMain(sw[0], sw[1]); return; }
  if ((b = t.closest('[data-revert]'))) { var rg = b.dataset.revert; delete PRIM[rg]; saveGroups(); render(); openEvent(GR[rg].primary, false); toast('Reverted to the original pick'); return; }
  if ((b = t.closest('[data-rmalt]'))) { var rm = b.dataset.rmalt.split('|'); var g0 = GR[rm[0]]; if (g0 && confirm('Remove ' + shortName(byId(rm[1])) + ' from this slot group? (The event itself stays.)')) { var keep = state.cur; removeFromGroups(rm[1]); saveGroups(); render(); openEvent(keep, true); } return; }
  if ((b = t.closest('[data-addalt]'))) { var aa = b.dataset.addalt.split('|'); addAlt(aa[0], aa[1]); openEvent(aa[0], false); return; }
  if ((b = t.closest('[data-addpick]'))) { var pk = $('#altPick'); if (pk && pk.value) { addAlt(b.dataset.addpick, pk.value); openEvent(b.dataset.addpick, false); } return; }
  if ((b = t.closest('[data-find]'))) { state.find[b.dataset.find] = !state.find[b.dataset.find]; var sc = $('#sheet').scrollTop; openEvent(b.dataset.find, true); $('#sheet').scrollTop = sc; return; }
  if ((b = t.closest('[data-pday]'))) { ev.preventDefault(); ui.pf.day = b.dataset.pday; ui.view = 'parties'; persist(); closeSheet(); render(); window.scrollTo(0, 0); return; }
  if ((b = t.closest('[data-qa]'))) { qaOpen(b.dataset.qa); return; }
  if ((b = t.closest('[data-qadone]'))) { var qd = b.dataset.qadone; if (GADD[qd] === 'done') delete GADD[qd]; else GADD[qd] = 'done'; save(LS.gadd, GADD); $('#qaBox').innerHTML = qaRows(); return; }
  if ((b = t.closest('[data-qaday]'))) { state.qaDay = b.dataset.qaday; state.qaLast = null; $('#qaBox').innerHTML = qaRows(); return; }
  if ((b = t.closest('[data-padd]'))) { ensureParty(b.dataset.padd); render(); toast('Added to your calendar (not registered)'); return; }
  if ((b = t.closest('[data-prem]'))) { var pr = b.dataset.prem; PADD = PADD.filter(function (x) { return x !== pr; }); save(LS.padd, PADD); removeFromGroups(pr); saveGroups(); closeSheet(); render(); toast('Removed from your calendar'); return; }
  if ((b = t.closest('[data-ppick]'))) { var pe = ensureParty(b.dataset.ppick); var cur0 = byId(pe); if (cur0 && cur0._group && GR[cur0._group].star) { makeMain(cur0._group, pe); return; } OV[pe] = OV[pe] || {}; OV[pe].pick = !(cur0 && cur0.picks); save(LS.ov, OV); render(); toast(OV[pe].pick ? 'Marked as my pick' : 'Pick removed'); return; }
  if ((b = t.closest('[data-palt]'))) { openAltPicker(b.dataset.palt); return; }
  if ((b = t.closest('[data-pf]'))) { var k = b.dataset.pf; if (k === 'day') ui.pf.day = b.dataset.v; else ui.pf[k] = !ui.pf[k]; persist(); render(); return; }
  if ((b = t.closest('[data-open]'))) { ev.preventDefault(); openEvent(b.dataset.open, !!t.closest('.sheet')); return; }
  if ((b = t.closest('[data-ics1]'))) { var e1 = byId(b.dataset.ics1); download('reinvent-2026-' + e1.id + '.ics', RI.buildICS([e1], { overrides: OV }), 'text/calendar;charset=utf-8'); return; }
  if ((b = t.closest('[data-edit]'))) { openCustom(b.dataset.edit); return; }
  if ((b = t.closest('[data-del]'))) { if (confirm('Delete this event from this device?')) { CUSTOM = CUSTOM.filter(function (x) { return x.id !== b.dataset.del; }); save(LS.custom, CUSTOM); closeSheet(); render(); } return; }
  if (t.closest('.selbox')) return;
  if ((b = t.closest('[data-id]')) && (!t.closest('.sheet') || b.classList.contains('card'))) { var id = b.dataset.id; if (state.select) { if (state.selected[id]) delete state.selected[id]; else state.selected[id] = 1; render(); } else openEvent(id, !!t.closest('.sheet')); return; }
  var id2 = (t.closest('button,a,label') || {}).id;
  switch (id2) {
    case 'prevDay': go(-1); break; case 'nextDay': go(1); break;
    case 'todayBtn': var n = laNow().slice(0, 10); if (TRIP_DAYS.indexOf(n) >= 0) { ui.day = n; } else { ui.day = '2026-11-30'; toast('Not trip time yet. Showing Day 1 (Mon Nov 30)'); } if (ui.view !== 'agenda') ui.view = 'day'; persist(); render(); break;
    case 'weekMode': ui.week = ui.week === 'trip' ? 'mon' : 'trip'; persist(); render(); break;
    case 'themeBtn': ui.theme = { system: 'light', light: 'dark', dark: 'system' }[ui.theme]; persist(); applyTheme(); toast('Theme: ' + ui.theme); break;
    case 'exportBtn': openExport(); break; case 'addBtn': openCustom(); break;
    case 'doExport': doExport(false); break; case 'doShare': doExport(true); break;
    case 'cfIcs': downloadCloudflareIcs(); break;
    case 'bkExport': download('reinvent-2026-backup.json', JSON.stringify(backupObj(), null, 2), 'application/json'); break;
    case 'resetAlts': if (confirm('Reset all slot groups and main-event choices to the defaults?')) { GR = clone(SEED_GROUPS); PRIM = {}; saveGroups(); render(); toast('Alternatives reset'); } break;
    case 'qaNext': qaNext(); break;
    case 'qaReset': GADD = {}; save(LS.gadd, GADD); state.qaLast = null; $('#qaBox').innerHTML = qaRows(); break;
    case 'copyList': copyText(listText()); break;
    case 'selMode': state.select = !state.select; render(); break;
    case 'selDone': state.select = false; render(); break;
    case 'selAll': all().forEach(function (e) { if (e.start && visible(e)) state.selected[e.id] = 1; }); render(); break;
    case 'selExport': openExport('selected'); break;
    case 'resetF': ui.status = ['reserved', 'planned', 'walkin', 'wishlist', 'social', 'partner']; ui.days = []; ui.venues = []; ui.types = []; ui.q = ''; ui.picks = false; $('#q').value = ''; persist(); renderFilters(); render(); break;
    case 'printDay': printDay(); break;
  }
});
document.addEventListener('keydown', function (ev) {
  if (ev.key === 'Escape' && $('#sheet').classList.contains('open')) { closeSheet(); return; }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('card')) { ev.preventDefault(); ev.target.click(); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName) || $('#sheet').classList.contains('open')) return;
  if (ui.view === 'day' && ev.key === 'ArrowLeft') go(-1);
  if (ui.view === 'day' && ev.key === 'ArrowRight') go(1);
});
var tx = null, ty = null;
document.addEventListener('touchstart', function (e) { if (ui.view !== 'day' || !e.target.closest('#main')) return; tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', function (e) { if (tx == null) return; var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty; tx = null; if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) go(dx < 0 ? 1 : -1); }, { passive: true });

$('#q').value = ui.q || '';
applyTheme(); renderFilters(); render();
setInterval(function () { if (ui.view === 'day' || ui.view === 'week') { var y = window.scrollY; render(); window.scrollTo(0, y); } }, 5 * 60 * 1000);
window.__RI_APP__ = { render: render, openEvent: openEvent, openExport: openExport, ui: ui, state: state, exportSet: exportSet, makeMain: makeMain, addAlt: addAlt, groups: function () { return GR; }, prim: function () { return PRIM; }, listText: listText, quickList: quickList };
})();
