// Self-tests: node --experimental-websocket tests/test.mjs
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = '/workspace/reinvent-2026/app';
const RI = require(D + '/src/lib.js');
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log('  FAIL', m); } };
const section = (t) => console.log('\n== ' + t);

// ---------- ICS ----------
function checkICS(raw, name, nameOpts) {
  section('ICS ' + name);
  ok(raw.endsWith('\r\n'), 'ends with CRLF');
  ok(!/[^\r]\n/.test(raw) && !/\r(?!\n)/.test(raw), 'all line endings CRLF');
  const phys = raw.split('\r\n').slice(0, -1);
  const long = phys.filter(l => Buffer.byteLength(l, 'utf8') > 75);
  ok(long.length === 0, 'physical lines <= 75 octets (' + long.length + ' too long)');
  ok(!phys.some(l => /[\x00-\x08\x0b-\x1f\x7f]/.test(l)), 'no control chars');
  // no split UTF-8 sequences: every line must be valid UTF-8 on its own
  ok(phys.every(l => Buffer.from(l, 'utf8').toString('utf8') === l && !l.includes('\ufffd')), 'folding preserves UTF-8');
  const lines = []; for (const l of phys) { if (/^[ \t]/.test(l)) lines[lines.length - 1] += l.slice(1); else lines.push(l); }
  ok(lines[0] === 'BEGIN:VCALENDAR' && lines.at(-1) === 'END:VCALENDAR', 'VCALENDAR wrapper');
  const stack = []; let bad = 0;
  for (const l of lines) { if (l.startsWith('BEGIN:')) stack.push(l.slice(6)); else if (l.startsWith('END:')) { if (stack.pop() !== l.slice(4)) bad++; } }
  ok(!bad && !stack.length, 'BEGIN/END balanced');
  ok(lines.every(l => /^[A-Z][A-Z0-9-]*(;[A-Z0-9-]+=("[^"]*"|[^;:,]*)(,("[^"]*"|[^;:,]*))*)*:/.test(l)), 'every content line is NAME[;PARAM=..]:value');
  const expectCal = nameOpts || {};
  for (const p of ['VERSION:2.0', 'PRODID:', 'CALSCALE:GREGORIAN', expectCal.calName || 'X-WR-CALNAME:AWS re:Invent 2026', 'X-WR-TIMEZONE:America/Los_Angeles', expectCal.color || 'COLOR:banana', expectCal.colorHex || 'X-APPLE-CALENDAR-COLOR:#F6BF26'])
    ok(lines.some(l => l.startsWith(p)), 'calendar has ' + p);
  const tz = raw.indexOf('BEGIN:VTIMEZONE'), firstEv = raw.indexOf('BEGIN:VEVENT');
  ok(tz > 0 && tz < firstEv, 'VTIMEZONE present before events');
  ok(/TZID:America\/Los_Angeles/.test(raw) && /BEGIN:STANDARD[\s\S]*TZOFFSETTO:-0800[\s\S]*RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU/.test(raw) && /BEGIN:DAYLIGHT[\s\S]*TZOFFSETTO:-0700[\s\S]*BYMONTH=3;BYDAY=2SU/.test(raw), 'VTIMEZONE STANDARD/DAYLIGHT rules');
  const evs = []; let cur = null, inAl = false, al = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = { props: [], alarms: [] };
    else if (l === 'END:VEVENT') { evs.push(cur); cur = null; }
    else if (l === 'BEGIN:VALARM') { inAl = true; al = []; }
    else if (l === 'END:VALARM') { inAl = false; cur.alarms.push(al); }
    else if (cur) (inAl ? al : cur.props).push(l);
  }
  const g = (e, n) => e.props.find(l => l.startsWith(n + ':') || l.startsWith(n + ';'));
  const uids = new Set(); let dup = 0;
  for (const e of evs) {
    const uid = g(e, 'UID'); if (uids.has(uid)) dup++; uids.add(uid);
    const name = (g(e, 'SUMMARY') || '').slice(0, 50);
    for (const p of ['UID', 'DTSTAMP', 'DTSTART', 'SUMMARY']) ok(!!g(e, p), name + ' has ' + p);
    ok(/^DTSTAMP:\d{8}T\d{6}Z$/.test(g(e, 'DTSTAMP')), name + ' DTSTAMP UTC');
    const s = g(e, 'DTSTART'), en = g(e, 'DTEND');
    if (/VALUE=DATE:/.test(s)) { ok(/^DTSTART;VALUE=DATE:\d{8}$/.test(s) && /^DTEND;VALUE=DATE:\d{8}$/.test(en), name + ' all-day DATE form'); ok(en.slice(-8) > s.slice(-8), name + ' all-day DTEND exclusive > DTSTART'); }
    else { ok(/^DTSTART;TZID=America\/Los_Angeles:\d{8}T\d{6}$/.test(s), name + ' DTSTART TZID form'); ok(/^DTEND;TZID=America\/Los_Angeles:\d{8}T\d{6}$/.test(en), name + ' DTEND TZID form'); ok(en.split(':')[1] > s.split(':')[1], name + ' DTEND > DTSTART'); }
    const stv = (g(e, 'STATUS') || '').split(':')[1]; ok(['CONFIRMED', 'TENTATIVE', 'CANCELLED'].includes(stv), name + ' STATUS valid');
    for (const p of ['SUMMARY', 'DESCRIPTION', 'LOCATION']) { const v = g(e, p); if (v) { const val = v.slice(v.indexOf(':') + 1); ok(!/(^|[^\\])[;,]/.test(val.replace(/\\\\/g, '')), name + ' ' + p + ' escaped ;,'); } }
    for (const a of e.alarms) { ok(a.includes('ACTION:DISPLAY') && a.some(l => /^TRIGGER:-PT\d+M$/.test(l)) && a.some(l => l.startsWith('DESCRIPTION:')), name + ' VALARM has ACTION/TRIGGER/DESCRIPTION'); }
  }
  ok(!dup, 'UIDs unique (' + dup + ' dups)');
  return evs;
}
const ics = fs.readFileSync(D + '/reinvent-2026-all.ics', 'utf8');
const evs = checkICS(ics, 'reinvent-2026-all.ics');
const sum = e => (e.props.find(l => l.startsWith('SUMMARY')) || '');
const amped = evs.find(e => /AMPED/i.test(sum(e)));
ok(amped && amped.props.includes('STATUS:CONFIRMED') && amped.props.some(l => l === 'DTSTART;TZID=America/Los_Angeles:20261202T190000') && amped.props.some(l => l === 'DTEND;TZID=America/Los_Angeles:20261202T223000'), 'AMPED confirmed Wed Dec 2 19:00–22:30');
ok(amped && amped.alarms.length === 2 && amped.alarms.some(a => a.includes('TRIGGER:-PT30M')) && amped.alarms.some(a => a.includes('TRIGGER:-PT10M')), 'AMPED has 30 & 10 min alarms');
const hotel = evs.find(e => /Caesars Palace check-in/i.test(sum(e)));
ok(hotel && hotel.props.includes('DTSTART;VALUE=DATE:20261129') && hotel.props.includes('DTEND;VALUE=DATE:20261130'), 'Hotel all-day Nov 29');
const parts = evs.filter(e => e.props.some(l => l.startsWith('CATEGORIES') && /Partner party/.test(l)));
const registeredParts = parts.filter(e => /\[registered\]/.test(sum(e)));
const pendingParts = parts.filter(e => /pending host approval/.test(sum(e)));
const neededParts = parts.filter(e => /RSVP needed/.test(sum(e)));
ok(neededParts.length && neededParts.every(e => e.props.includes('STATUS:TENTATIVE') && !e.props.includes('STATUS:CONFIRMED')), 'unregistered partner parties TENTATIVE + [RSVP needed]');
ok(pendingParts.length === 4 && pendingParts.every(e => e.props.includes('STATUS:TENTATIVE')), 'Pit Stop, Coder, Tailscale, and ClickHouse remain pending host approval, not confirmed');
  ok(pendingParts.every(e => /p-render-mastra|selected-goslojhx|selected-n68xcyez|p-clickhouse/.test(e.props.find(l => l.startsWith('UID:')) || '')), 'pending-in-all.ics events are Pit Stop, Coder, Tailscale, and ClickHouse');
ok(registeredParts.length === 4 && registeredParts.every(e => /p-opsguru-dinner|selected-stripe-at-reinvent2026|p-housekube|p-cohere/.test(e.props.find(l => l.startsWith('UID:')) || '') && e.props.includes('STATUS:CONFIRMED')), 'OpsGuru dinner, Stripe Day Party, House of Kube, and Cohere Speakeasy are the confirmed partner events on the main calendar');
const wl = evs.filter(e => /\[wishlist\]/.test(sum(e)));
ok(wl.length && wl.every(e => e.props.includes('STATUS:TENTATIVE') && e.props.includes('TRANSP:TRANSPARENT') && !sum(e).includes('✓')), 'wishlist tentative/transparent, no ✓');
console.log('  VEVENTs in all.ics:', evs.length);
const uidOf = e => (e.props.find(l => l.startsWith('UID:')) || '').slice(4);
const ALTS = ['act001', 'act056-s', 'act054-s', 'act006', 'act007', 'dat416-r', 'aws010', 'opn307-r1', 'p-redis-arena', 'act017', 'p-fireworks-tempura', 'p-fireworks-afterparty', 'p-cloudflare-after-dark'];
const uidsAll = new Set(evs.map(uidOf));
ok(ALTS.every(id => !uidsAll.has('reinvent2026-' + id + '@abraham-trip.local')), 'all.ics: alternatives excluded (main picks only)');
ok(['act055-s', 'aim401-r', 'aws009', 'aim416-r1', 'opn304-r1', 'act066', 'amped', 'aim2227'].every(id => uidsAll.has('reinvent2026-' + id + '@abraham-trip.local')), 'all.ics: main picks present');
const icsAlt = fs.readFileSync(D + '/reinvent-2026-with-alternatives.ics', 'utf8');
const evsAlt = checkICS(icsAlt, 'reinvent-2026-with-alternatives.ics');
const altEvs = evsAlt.filter(e => ALTS.includes(uidOf(e).replace(/^reinvent2026-|@abraham-trip\.local$/g, '')));
ok(altEvs.length === ALTS.length && altEvs.every(e => /\[alternative\]/.test(sum(e)) && e.props.includes('STATUS:TENTATIVE') && e.props.includes('TRANSP:TRANSPARENT') && e.alarms.length === 0), 'with-alternatives.ics: alternatives tentative, free, no alarms');
const nv = evs.find(e => uidOf(e).includes('act055-s'));
ok(nv && /Alternatives: .*Trivia Night/.test(nv.props.find(l => l.startsWith('DESCRIPTION')) || '') && sum(nv).startsWith('SUMMARY:★'), 'NVIDIA main pick lists Trivia as alternative in description');
// Google template links
const PLAN = RI.plan(JSON.parse(fs.readFileSync(D + '/data.json', 'utf8')), JSON.parse(fs.readFileSync(D + '/index.html', 'utf8').match(/window\.__GROUPS__=(.*?);window\.__PARTIES__/s)[1]), {}, {});
const urls = PLAN.filter(e => e.start).map(e => [e, RI.gcalUrl(e, {})]);
ok(urls.every(([, u]) => u.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE&text=') && u.includes('&ctz=America%2FLos_Angeles') && /&dates=(\d{8}T\d{6}\/\d{8}T\d{6}|\d{8}\/\d{8})&/.test(u) && u.includes('&details=') && u.includes('&location=')), 'gcal TEMPLATE links well-formed (dates, ctz, details, location)');
const maxLen = Math.max(...urls.map(([, u]) => u.length)); console.log('  longest gcal link:', maxLen, 'chars'); ok(maxLen < 4000, 'gcal links reasonable length');
const tri = urls.find(([e]) => e.id === 'act001')[1]; ok(decodeURIComponent(tri).includes('Alternative to: ACT055-S') && tri.includes('dates=20261201T190000/20261201T210000'), 'Trivia link: correct dates + alternative note');
ok(RI.subscribeUrl('https://example.com/a.ics') === 'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fexample.com%2Fa.ics', 'subscribe link format');

// escaping/folding unit tests
section('lib unit tests');
const t = RI.buildICS([{ id: 'x', title: 'A, B; C\\D\nE ' + 'é'.repeat(80), status: 'custom', type: 'Custom', start: '2026-12-01T10:00', end: '2026-12-01T11:00', venue: 'VEN', desc: 'line1\nline2' }], { dtstamp: '20261102T000000Z' });
checkICS(t, 'unit');
ok(t.replace(/\r\n[ \t]/g, '').includes('SUMMARY:A\\, B\\; C\\\\D\\nE é'), 'TEXT escaping \\, \\; \\\\ \\n');
const tr = (a, b) => RI.travelRule({ venue: a }, { venue: b }).min;
ok(tr('CP', 'CP') === 45 && tr('CP', 'VEN') === 75 && tr('WYNN', 'CF') === 75 && tr('CF', 'CP') === 75 && tr('MGM', 'VEN') === 90 && tr('MGM', 'MGM') === 45 && tr('A15', 'MGM') === 90, 'travel rules 45/75/90');
ok(tr('LINQ', 'CP') === 45 && tr('LINQ', 'CF') === 45 && tr('LINQ', 'VEN') === 75 && tr('LINQ', 'MGM') === 90 && tr('LINQ', 'A15') === 75 && tr('LINQ', 'LINQ') === 45 && tr('CF', 'CP') === 75, 'Category 10 / The Linq travel; existing campus rules unchanged');

// ---------- HTML ----------
section('index.html');
const html = fs.readFileSync(D + '/index.html', 'utf8');
const m = html.match(/<script>window\.__EVENTS__=(.*?);window\.__GUIDE__=(.*?);window\.__SOURCES__=(.*?);window\.__GROUPS__/s);
ok(!!m, 'embedded data block found');
const E = JSON.parse(m[1]), G = JSON.parse(m[2]), S = JSON.parse(m[3]);
ok(Array.isArray(E) && E.length > 50 && Array.isArray(G) && G.length > 5 && typeof S === 'object', 'embedded JSON parses');
ok(new Set(E.map(e => e.id)).size === E.length, 'event ids unique');
ok(!/<script[^>]+src=|<link[^>]+href="https?:|@import|url\(\s*["']?https?:|<iframe|<img[^>]+src="https?:/i.test(html), 'no external resources loaded (scripts/css/fonts/images)');
ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|navigator\.serviceWorker|new WebSocket|EventSource/.test(html), 'no network APIs in code');
ok(/Content-Security-Policy[^>]*connect-src 'none'/.test(html), 'CSP blocks connections');
const by = (st) => E.filter(e => e.status === st);
for (const c of ['DVT337-R1', 'STG332-R', 'OPN309', 'AIM407-R1', 'SEC343', 'AIM401-R', 'OPN304-R1']) ok(E.find(e => e.code === c)?.status === 'reserved', c + ' reserved');
ok(E.find(e => e.id === 'amped')?.status === 'reserved', 'AMPED reserved (confirmed invitation)');
const DROPPED = ['STG332-R1','GHJ308-S-R1','GHJ315','AIM405','AIM386-S','AIM440','AIM378','AIM289-S','IND329-R1','IND375','IND352-R','AIM429-R','SVS333-R','SVS333-R1','CON320-R1','CON320-R','DAT416-R1','OPN304-R','OPN307-R','AIM401-R1','AIM416-R','OPN307'];
for (const c of DROPPED) ok(!E.some(e => e.code === c), c + ' dropped (repeat/clash)');
ok(E.filter(e => e.status === 'wishlist').map(e => e.code).join() === 'IND329-R', 'wishlist = IND329-R only (fits free time, same building as SEC343)');
ok(E.find(e => e.code === 'AIM401-R')?.statusLabel === 'Reserved Nov 10', 'AIM401-R reserved Nov 10');
for (const c of ['AIM416-R1', 'OPN307-R1', 'DAT416-R']) ok(E.find(e => e.code === c)?.status === 'walkin', c + ' kept as walk-in/alternate');
const opn304 = E.find(e => e.code === 'OPN304-R1');
ok(opn304 && opn304.status === 'reserved' && opn304.venue === 'WYNN' && /Brahms 4/.test(opn304.room || '') && opn304.start === '2026-12-03T15:00' && opn304.end === '2026-12-03T17:00' && (opn304.tags || []).includes('Reserved seat') && /arrive 10\+ minutes early/.test(opn304.reminder || ''), 'OPN304-R1 reserved Thu 3–5 PM at Wynn/Encore Level 1, Brahms 4');
const ergo = E.find(e => e.id === 'aim2227');
ok(ergo && ergo.code === 'AIM2227' && ergo.status === 'walkin' && ergo.role !== 'alternative' && ergo.catType === 'Breakout session' && ergo.venue === 'MGM' && ergo.start === '2026-12-02T12:00' && ergo.end === '2026-12-02T13:00', 'AIM2227 walk-up New launch on the main calendar');
ok(ergo && /Per Brooke Jamieson\'s post/.test(ergo.notes0) && /Sam Palani/.test(ergo.desc) && /no clash/.test(ergo.notes0), 'AIM2227 notes distinguish catalog speakers from Brooke Jamieson\'s post');
const FRI_FAV = ['IND345','INV508-R1','BIZ322-R1','AIM3314-R2','DAT438-R1','AIM362-R1','IND347-R1','SVS403-R1','STG307-R1','COP404','AIM3314-R3','SVS401-R1'];
for (const c of FRI_FAV) {
  const e = E.find(x => x.code === c);
  ok(e && e.status === 'walkin' && e.venue === 'WYNN' && e.start.startsWith('2026-12-04T') && (e.tags || []).includes('Favorited') && e.status !== 'reserved' && !/\breserved\b/i.test(e.statusLabel || ''), c + ' favorited Friday walk-in at Wynn, not reserved');
}
ok(E.filter(e => FRI_FAV.includes(e.code)).length === 12, 'exactly 12 Friday favorited sessions, no duplicates');
const ind345 = E.find(e => e.code === 'IND345');
ok(ind345 && ind345.role !== 'alternative' && ind345.catType === 'Breakout session' && ind345.level === '300 – Advanced' && ind345.start === '2026-12-04T08:30' && ind345.end === '2026-12-04T09:30' && /Encore Ballroom 5/.test(ind345.room || '') && ind345.portalStatus === 'Walk up only' && /Chris Keane/.test(ind345.desc) && /Walk-up only/.test(ind345.reminder || ''), 'IND345 main walk-up 8:30–9:30 at Encore Ballroom 5');
const dat438 = E.find(e => e.code === 'DAT438-R1');
ok(dat438 && dat438.role !== 'alternative' && /Workshop/.test(dat438.catType) && dat438.level === '400 – Expert' && dat438.start === '2026-12-04T10:30' && dat438.end === '2026-12-04T12:30' && /Cristal 3/.test(dat438.room || '') && dat438.portalStatus === 'Reserve a seat' && /Aditya Samant/.test(dat438.desc) && /Not reserved/.test(dat438.reminder || ''), 'DAT438-R1 main reservable (not reserved) 10:30–12:30 at Cristal 3');
const inv508 = E.find(e => e.code === 'INV508-R1');
ok(inv508 && inv508.role === 'alternative' && /Chalk talk/.test(inv508.catType) && inv508.level === '500 – Distinguished' && inv508.start === '2026-12-04T09:00' && inv508.end === '2026-12-04T10:00' && /Debussy 1/.test(inv508.room || '') && inv508.portalStatus === 'Full' && /Walk-up attempt/.test(inv508.notes0 || '') && /Dimitra Giannakopoulou/.test(inv508.desc), 'INV508-R1 Full walk-up-attempt alternative 9:00–10:00 at Debussy 1');
const aim362 = E.find(e => e.code === 'AIM362-R1');
ok(aim362 && aim362.role === 'alternative' && /Chalk talk/.test(aim362.catType) && aim362.start === '2026-12-04T10:00' && aim362.end === '2026-12-04T11:00' && /Latour 5/.test(aim362.room || '') && aim362.portalStatus === 'Reserve a seat' && /Not reserved/.test(aim362.reminder || '') && /Jaewon Choi/.test(aim362.desc), 'AIM362-R1 reservable (not reserved) alternative 10:00–11:00 at Latour 5');
ok(E.find(e => e.id === 'i-bfast-Fri')?.status === 'info' && E.find(e => e.id === 'i-fri-end')?.status === 'info', 'existing Friday info items kept');
const GRP = JSON.parse(html.match(/window\.__GROUPS__=(.*?);window\.__PARTIES__/s)[1]);
const PT = JSON.parse(html.match(/window\.__PARTIES__=(.*?);window\.__BUILT__/s)[1]);
ok(GRP['g-tue-eve'].primary === 'act055-s' && GRP['g-tue-eve'].members.includes('act001'), 'Tue group: NVIDIA main, Trivia alternative');
ok(GRP['g-tue-eve'].members[1] === 'p-fireworks-tempura', 'Tue group: Tokens & Tempura is the top alternative');
ok(GRP['g-wed-eve'] && GRP['g-wed-eve'].anchor === 'amped' && GRP['g-wed-eve'].members.join() === 'p-fireworks-afterparty,p-cloudflare-after-dark' && !GRP['g-wed-eve'].members.includes('amped'), 'Wed evening: Afterparty is the top alternative, Cloudflare After Dark is lowest; AMPED is the anchor, not a member');
ok(GRP['g-wed-pm'].primary === 'aim416-r1' && GRP['g-wed-pm'].members.includes('aws010'), 'Wed group: AIM416-R1 ⇄ Expo Happy Hour');
ok(GRP['g-mon-am'].members.join() === 'aim401-r,dat416-r' && GRP['g-thu-pm'].members.includes('opn307-r1') && GRP['g-thu-pm'].members.includes('p-redis-arena') && GRP['g-thu-eve'].members.includes('act017') && GRP['g-mon-eve'].members.includes('p-housekube'), 'Mon/Thu groups seeded');
ok(GRP['g-fri-am'] && GRP['g-fri-am'].primary === 'ind345' && GRP['g-fri-am'].members.join() === 'ind345,inv508-r1,biz322-r1,aim3314-r2', 'Fri morning group: IND345 main, INV508-R1/BIZ322-R1/AIM3314-R2 alternatives');
ok(GRP['g-fri-mid'] && GRP['g-fri-mid'].primary === 'dat438-r1' && GRP['g-fri-mid'].members[0] === 'dat438-r1' && GRP['g-fri-mid'].members.includes('aim362-r1') && GRP['g-fri-mid'].members.length === 8, 'Fri late-morning group: DAT438-R1 main, AIM362-R1 and six other alternatives');
ok(!Object.values(GRP).some(g => g.members.includes('amped')), 'AMPED in no swap group');
ok(E.find(e => e.id === 'amped').lock === true, 'AMPED locked');
ok(E.every(e => Array.isArray(e.alternatives) && 'altGroup' in e), 'every event has alternatives[] + altGroup');
ok(E.find(e => e.id === 'act055-s').alternatives.includes('act001') && E.find(e => e.id === 'act001').alternatives.includes('act055-s'), 'alternatives symmetric');
ok(PT.length >= 100, 'parties list complete (' + PT.length + ')');
ok(PT.every(p => p.day && p.host && p.title && p.reg && p.confirmed && typeof p.fit === 'number' && p.why), 'party fields present');
ok(new Set(PT.map(p => p.id)).size === PT.length, 'party ids unique');
const REGISTERED_IDS = new Set(['p-opsguru-dinner', 'selected-stripe-at-reinvent2026', 'p-cloudflare-after-dark', 'p-housekube', 'p-cohere']);
ok(!PT.some(p => !REGISTERED_IDS.has(p.calId) && /registered/i.test(p.regText) && !/not/i.test(p.regText)), 'no unregistered party marked registered');
ok(E.filter(e => e.status === 'partner').every(e => PT.some(p => p.calId === e.id)), 'calendar partner events linked to Parties list');
ok(PT.find(p => /House of Kube @/.test(p.title)).reg === 'registered' && PT.find(p => /Duckbill/.test(p.title)).reg === 'open', 'House of Kube registered; remaining open registrations flagged');
ok(!E.some(e => !REGISTERED_IDS.has(e.id) && ['partner', 'social'].includes(e.status) && /(?<!not )registered|(?<!not )confirmed|you're going|rsvp'd|accepted/i.test((e.rsvpStatus || '') + ' ' + (e.statusLabel || ''))), 'no other party/social marked registered');
ok(E.filter(e => e.status === 'partner').every(e => /^https:\/\//.test(e.rsvp || '')), 'every partner party has an RSVP link');
const play = E.find(e => e.code === 'ACT066'); ok(play && /Allegiant/i.test(play.room + play.title + (play.address || '')) && !/Festival Grounds/.test(play.room || ''), 're:Play at Allegiant Stadium');
const counts = {}; E.forEach(e => counts[e.status] = (counts[e.status] || 0) + 1);
console.log('  counts:', JSON.stringify(counts));

// ---------- contrast ----------
section('contrast (WCAG)');
const lum = h => { const c = h.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const css = fs.readFileSync(D + '/src/app.css', 'utf8');
const pairs = [['#1f1f1f', '#F6BF26', 'text on banana'], ['#8a6500', '#ffffff', 'banana-deep on white'], ['#8a6500', '#f7f6f2', 'banana-deep on light bg'], ['#F6BF26', '#121212', 'banana on dark bg']];
const vars = (blk) => Object.fromEntries([...blk.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(x => [x[1], x[2]]));
const light = vars(css.split('\n').slice(0, 3).join('\n'));
pairs.push(['#b3261e', '#ffffff', 'danger on white'], ['#ff8a80', '#1b1c1f', 'danger on dark surface'], ['#1f1f1f', '#FDF0C2', 'text on banana-tint'], ['#1f1f1f', '#eceae4', 'text on info-bg'], ['#8a104e', '#fce4f0', 'tech-tweeter badge text on bg'], ['#6e0d3e', '#f8d7e8', 'tech-tweeter card text on bg']);
if (light.text && light.bg) pairs.push([light.text, light.bg, 'light text/bg']);
if (light.muted && light.bg) pairs.push([light.muted, light.bg, 'light muted/bg']);
if (light.muted && light.surface) pairs.push([light.muted, light.surface, 'light muted/surface']);
const darkBlk = css.match(/:root\[data-theme=dark\]\{([^}]*)\}/); if (darkBlk) { const dv = vars(darkBlk[1]); if (dv.text && dv.bg) pairs.push([dv.text, dv.bg, 'dark text/bg']); if (dv.muted && dv.bg) pairs.push([dv.muted, dv.bg, 'dark muted/bg']); if (dv.muted && dv.surface) pairs.push([dv.muted, dv.surface, 'dark muted/surface']); }
for (const [a, b, n] of pairs) { const r = cr(a, b); console.log(`  ${n}: ${a} on ${b} = ${r.toFixed(2)}:1`); ok(r >= 4.5, n + ' >= 4.5'); }

// ---------- analysis ----------
section('schedule analysis (default statuses)');
const an = RI.analyze(RI.active(PLAN), {});
// swap simulation: Wed Happy Hour as main
const anHH = RI.analyze(RI.active(RI.plan(E.filter(e => !e.selectedParty), GRP, { 'g-wed-pm': 'aws010' }, {})), {});
const hhLegs = anHH.legs.filter(l => l.from === 'aws010' || l.to === 'aws010');
console.log('  Swap sim Wed → Expo Happy Hour legs:', hhLegs.map(l => `${l.from}→${l.to} ${l.gap}/${l.need}${l.ok ? ' ok' : ' TIGHT'}`).join(' | '));
ok(hhLegs.length === 2 && hhLegs.every(l => l.ok), 'Happy Hour swap: travel legs recomputed and OK');
const anSR = RI.analyze(RI.active(RI.plan(E, { t: { primary: 'sec343', members: ['sec343', 'ind329-r'] } }, { t: 'ind329-r' }, {})), {});
ok(!anSR.chain.some(e => e.id === 'sec343'), 'swapped-away reserved seat leaves the travel chain (still-reserved marker)');
const lbl = e => (e.code || e.title) + ' [' + e.status + (e._role ? '/' + e._role : '') + ']';
const B = id => PLAN.find(e => e.id === id);
const confl = Object.entries(an.conflicts).map(([id, w]) => ({ e: B(id), w: w.map(B) })).filter(x => x.e).sort((a, b) => a.e.start < b.e.start ? -1 : 1);
console.log('  All overlaps with committed events (reserved/planned/main picks):');
for (const x of confl) console.log('   -', lbl(x.e), x.e.start, '↔', x.w.map(lbl).join(', '));
console.log('  Travel legs (committed chain):');
for (const l of an.legs) console.log('   ', l.ok ? 'ok  ' : 'WARN', lbl(B(l.from)), '→', lbl(B(l.to)), `gap ${l.gap} need ${l.need}${l.est ? ' (est)' : ''}${l.overlap ? ' OVERLAP' : ''}`);
console.log('  Walk-in feasibility:');
for (const e of PLAN.filter(x => x.status === 'walkin')) console.log('   ', e.code, e.start, e.venue, (an.feas[e.id] || []).map(f => `${f.dir} ${B(f.other).code || B(f.other).title}: gap ${f.gap}/${f.need} ${f.ok ? 'ok' : 'TIGHT'}`).join(' | ') || '(no adjacent committed)', an.conflicts[e.id] ? ' CONFLICT w/ ' + an.conflicts[e.id].map(id => B(id).code || B(id).title).join(',') : '');
fs.writeFileSync(D + '/tests/analysis.json', JSON.stringify({ counts, conflicts: an.conflicts, legs: an.legs, feas: an.feas }, null, 1));

// ---------- browser ----------
section('headless Chrome');
if (typeof WebSocket === 'undefined') { console.log('  skipped (run with --experimental-websocket)'); }
else {
  const { launch } = await import('./cdp.mjs');
  const b = await launch(9335);
  const URL_ = 'file://' + D + '/index.html';
  try {
    await b.viewport(390, 844, true); await b.goto(URL_);
    ok((await b.eval(`document.querySelector('nav.views [aria-pressed="true"],nav.views [aria-current]')?.dataset.view`)) === 'day', 'mobile default view = Day');
    ok((await b.eval(`document.querySelector('#main').innerText.includes('Mon Nov 30')`)), 'mobile default day = Mon Nov 30');
    await b.shot(D + '/shots/mobile-day-mon.png');
    await b.eval(`document.querySelector('[data-day="2026-12-02"]').click()`); await new Promise(r => setTimeout(r, 200));
    await b.shot(D + '/shots/mobile-day-wed.png');
    await b.shot(D + '/shots/mobile-day-wed-full.png', true);
    ok(await b.eval(`(function(){var m=document.querySelector('.ev.more'); if(!m) return false; m.click(); var n=document.querySelectorAll('#sheet .card').length; document.querySelector('#sheet [data-close]').click(); return n>0;})()`), '"+N more" chip opens list of hidden overlaps');
    ok(await b.eval(`!!document.querySelector('.ev[data-id="amped"]') && !!document.querySelector('.ev[data-id="act066"]')===false`), 'AMPED always on Wed timeline');
    await b.eval(`(document.querySelector('.ev[data-id="amped"]')||document.querySelector('[data-id="amped"]')).click()`); await new Promise(r => setTimeout(r, 300));
    const sheetTxt = await b.eval(`document.querySelector('#sheet').innerText`);
    ok(/AMPED/.test(sheetTxt) && /Area15|AREA15/i.test(sheetTxt) && /Confirmed/i.test(sheetTxt), 'AMPED detail sheet');
    ok(await b.eval(`!!document.querySelector('#sheet a[href^="https://calendar.google.com/calendar/render?action=TEMPLATE"]') && !!document.querySelector('#sheet a[href*="google.com/maps/dir"]')`), 'sheet has GCal + Directions links');
    await b.shot(D + '/shots/mobile-sheet-amped.png');
    // status override persists to localStorage
    ok(await b.eval(`(function(){var sel=document.querySelector('#stSel'); return !!sel && [...sel.options].some(function(o){return /reserved/i.test(o.value)});})()`), 'status dropdown present');
    await b.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
    ok(await b.eval(`!document.querySelector('#sheet').classList.contains('open')`), 'Escape closes sheet');
    await b.eval(`document.querySelector('.ev[data-id="aim416-r1"]').click()`); await new Promise(r => setTimeout(r, 150));
    await b.eval(`(function(){var s=document.querySelector('#stSel'); s.value='going'; s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    ok(await b.eval(`JSON.parse(localStorage.getItem('ri26.ov')||'{}')['aim416-r1'].status==='going'`), 'status override saved in localStorage');
    await b.eval(`localStorage.removeItem('ri26.ov')`); await b.goto(URL_);
    for (const v of ['agenda', 'week', 'guide', 'parties']) {
      await b.eval(`document.querySelector('nav.views [data-view="${v}"]').click()`); await new Promise(r => setTimeout(r, 250));
      const sw = await b.eval('document.documentElement.scrollWidth'); ok(sw <= 390, `mobile ${v}: no horizontal scroll (${sw})`);
      await b.shot(D + `/shots/mobile-${v}.png`);
    }
    await b.eval(`document.querySelector('#exportBtn').click()`); await new Promise(r => setTimeout(r, 250));
    ok(/Banana/.test(await b.eval(`document.querySelector('#sheet').innerText`)), 'export sheet has Banana import instructions');
    await b.shot(D + '/shots/mobile-export.png');
    // ----- alternatives flow -----
    const W = ms => new Promise(r => setTimeout(r, ms));
    await b.eval(`localStorage.clear()`); await b.goto(URL_);
    await b.eval(`window.__confirms=[];window.confirm=function(m){__confirms.push(m);return true};window.__opened=[];window.open=function(u){__opened.push(u);return null}`);
    await b.eval(`document.querySelector('[data-day="2026-12-01"]').click()`); await W(200);
    ok(await b.eval(`!!document.querySelector('.ev[data-id="act055-s"]') && !document.querySelector('.ev[data-id="act001"]')`), 'Tue grid: NVIDIA shown, Trivia hidden (alternative)');
    await b.eval(`document.querySelector('.ev[data-id="act055-s"]').click()`); await W(200);
    ok(await b.eval(`!!document.querySelector('#sheet .alts [data-open="act001"]') && /Trivia Night/.test(document.querySelector('#sheet .alts').innerText) && /90 min/.test(document.querySelector('#sheet .alts').innerText)`), 'NVIDIA sheet lists Trivia alternative with travel note');
    await b.eval(`document.querySelector('#sheet .alts').scrollIntoView()`); await W(100);
    await b.shot(D + '/shots/mobile-alt-section.png');
    await b.eval(`document.querySelector('#sheet .alts [data-open="act001"]').click()`); await W(200);
    ok(await b.eval(`/Trivia Night with Jeff Barr/.test(document.querySelector('#sheetTitle').innerText) && !!document.querySelector('#sheet [data-back]') && /TAP Sports Bar/.test(document.querySelector('#sheet').innerText)`), 'tap alternative opens its full detail with Back');
    await b.shot(D + '/shots/mobile-alt-detail-trivia.png');
    await b.eval(`document.querySelector('#sheet [data-swap="g-tue-eve|act001"]').click()`); await W(300);
    ok(await b.eval(`JSON.parse(localStorage.getItem('ri26.prim'))['g-tue-eve']==='act001'`), 'swap persisted in localStorage');
    ok(await b.eval(`/Main pick/.test(document.querySelector('#sheet').innerText) && !!document.querySelector('#sheet .alts [data-open="act055-s"]')`), 'after swap: Trivia is main, NVIDIA listed as alternative (symmetric)');
    ok(await b.eval(`!!document.querySelector('#toast.show #toastAct')`), 'Undo offered in toast');
    await b.shot(D + '/shots/mobile-swap-done.png');
    ok(await b.eval(`(!!document.querySelector('.ev[data-id="act001"]') || [].some.call(document.querySelectorAll('.ev.more'), function(m){return (m.dataset.more||'').split(',').indexOf('act001')>=0})) && !document.querySelector('.ev[data-id="act055-s"]:not(.ghost)')`), 'grid shows new main only');
    ok(await b.eval(`__RI_APP__.state.an.legs.some(function(l){return l.to==='act001'})`), 'travel chain recomputed with new main');
    ok(await b.eval(`__RI_APP__.quickList().some(function(e){return e.id==='act001'}) && !__RI_APP__.quickList().some(function(e){return e.id==='act055-s'})`), 'export/quick-add use the chosen main');
    await b.eval(`document.querySelector('#toastAct').click()`); await W(300);
    ok(await b.eval(`!JSON.parse(localStorage.getItem('ri26.prim')||'{}')['g-tue-eve']`), 'Undo restores original pick');
    // show alternatives toggle
    await b.eval(`document.querySelector('[data-close]').click(); document.querySelector('.altbar .chip').click()`); await W(200);
    ok(await b.eval(`!!document.querySelector('.ev.ghost[data-id="act001"]') || [].some.call(document.querySelectorAll('.ev.more'), function(m){return m.dataset.more.indexOf('act001')>=0})`) && await b.eval(`__RI_APP__.ui.showAlts && (document.querySelectorAll('.ev.ghost').length>0 || document.querySelectorAll('.ev.more').length>0)`), 'toggle shows alternatives ghosted on grid');
    await b.shot(D + '/shots/mobile-alts-on-grid.png');
    ok(await b.eval(`!!document.querySelector('.ev.ghost[data-id="p-fireworks-tempura"]') || [].some.call(document.querySelectorAll('.ev.more'), function(m){return (m.dataset.more||'').indexOf('p-fireworks-tempura')>=0})`), 'Tokens & Tempura appears as an alternative on the Tue grid');
    await b.eval(`__RI_APP__.openEvent('p-fireworks-tempura')`); await W(200);
    ok(await b.eval(`/Cool tech tweeter leaders/.test(document.querySelector('#sheet').innerText) && /\[Tech tweeter\]/.test(document.querySelector('#sheetTitle').innerText) && !!document.querySelector('#sheet .badge.source-tweeter')`), 'Tokens & Tempura sheet shows Cool tech tweeter leaders badge');
    ok(await b.eval(`/Pending host approval/.test(document.querySelector('#sheet').innerText) && !!document.querySelector('#sheet [data-swap="g-tue-eve|p-fireworks-tempura"]')`), 'Tokens & Tempura can be swapped in as main; status is pending host approval');
    await b.shot(D + '/shots/mobile-tech-tweeter-badge.png');
    await b.eval(`document.querySelector('[data-close]').click(); document.querySelector('.altbar .chip').click()`); await W(150);
    // Wed: AIM416-R1 ⇄ Happy Hour
    await b.eval(`__RI_APP__.openEvent('aim416-r1')`); await W(200);
    ok(await b.eval(`!!document.querySelector('#sheet .alts [data-open="aws010"]') && /AMPED/.test(document.querySelector('#sheet .alts').innerText)`), 'AIM416-R1 shows Expo Happy Hour alternative + AMPED note');
    // AMPED is fixed
    await b.eval(`__RI_APP__.openEvent('amped')`); await W(200);
    ok(await b.eval(`!document.querySelector('#sheet [data-swap]') && !document.querySelector('#sheet [data-addalt]') && /information only/i.test(document.querySelector('#sheet .alts').innerText)`), 'AMPED: no swaps; clashes info-only');
    await b.shot(D + '/shots/mobile-amped-fixed.png');
    // reserved swap warning
    await b.eval(`__RI_APP__.addAlt('sec343','ind329-r'); __RI_APP__.makeMain('u-sec343','ind329-r')`); await W(300);
    ok(await b.eval(`__confirms.some(function(m){return /RESERVED/.test(m) && /never unreserves/.test(m)})`), 'swapping away from reserved seat warns first');
    ok(await b.eval(`__RI_APP__.state.map['sec343']._st==='stillres'`), 'reserved seat kept as still-reserved marker');
    await b.eval(`document.querySelector('[data-close]').click(); document.querySelector('[data-day="2026-12-03"]').click()`); await W(200);
    ok(await b.eval(`!!document.querySelector('.ev.st-stillres[data-id="sec343"]')`), 'still-reserved marker visible on grid');
    await b.shot(D + '/shots/mobile-still-reserved.png');
    await b.eval(`localStorage.removeItem('ri26.groups'); localStorage.removeItem('ri26.prim')`); await b.goto(URL_);
    await b.eval(`window.confirm=function(){return true};window.__opened=[];window.open=function(u){__opened.push(u);return null}`);
    // parties
    await b.eval(`document.querySelector('nav.views [data-view="parties"]').click()`); await W(300);
    const nCards = await b.eval(`document.querySelectorAll('.pcard').length`); ok(nCards === PT.length, 'Parties tab lists all ' + PT.length + ' (' + nCards + ')');
    ok(await b.eval(`document.documentElement.scrollWidth`) <= 390, 'parties: no horizontal scroll');
    await b.shot(D + '/shots/mobile-parties.png');
    await b.eval(`document.querySelector('[data-pf="open"]').click()`); await W(200);
    const nOpen = await b.eval(`document.querySelectorAll('.pcard').length`); ok(nOpen > 0 && nOpen < nCards, 'open-registration filter (' + nOpen + ')');
    await b.eval(`document.querySelector('[data-pf="open"]').click(); document.querySelector('[data-pf="day"][data-v="2026-12-01"]').click()`); await W(200);
    await b.shot(D + '/shots/mobile-parties-tue.png');
    const pid = await b.eval(`(function(){var c=[].slice.call(document.querySelectorAll('[data-padd]')).find(function(x){return true});return c.dataset.padd})()`);
    await b.eval(`document.querySelector('[data-padd="${pid}"]').click()`); await W(200);
    ok(await b.eval(`JSON.parse(localStorage.getItem('ri26.padd')).indexOf('${pid}')>=0 && !!__RI_APP__.state.map['${pid}'] && __RI_APP__.state.map['${pid}'].status==='partner'`), 'Add to calendar stores party locally as "partner (RSVP needed)"');
    await b.eval(`document.querySelector('[data-prsvp="${pid}"]').click()`); await W(200);
    ok(await b.eval(`JSON.parse(localStorage.getItem('ri26.ov'))['${pid}'].rsvpd===true`), "I RSVP'd toggle is local");
    await b.eval(`document.querySelector('[data-palt="${pid}"]').click()`); await W(200);
    ok(await b.eval(`document.querySelectorAll('#sheet [data-addalt]').length>0`), 'Set as alternative of… picker');
    await b.eval(`document.querySelector('#sheet [data-addalt]').click()`); await W(200);
    ok(await b.eval(`!!__RI_APP__.state.map['${pid}']._group`), 'party joined a slot group');
    await b.eval(`document.querySelector('[data-close]').click()`);
    // export / quick add / subscribe / copy
    await b.eval(`document.querySelector('#exportBtn').click()`); await W(250);
    ok(/Banana/.test(await b.eval(`document.querySelector('#sheet').innerText`)) && /Android app can.t import/.test(await b.eval(`document.querySelector('#sheet').innerText`)), 'export sheet: Android + Banana import instructions');
    ok(!/iPhone|Safari|AirDrop/.test(await b.eval(`document.querySelector('#sheet').innerText`)), 'no iPhone advice');
    await b.eval(`document.querySelector('#qaNext').click()`); await W(150); await b.eval(`document.querySelector('#qaNext').click()`); await W(150);
    const opened = await b.eval(`__opened`); ok(opened.length === 2 && opened.every(u => u.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE')), 'Add next opens one Google template link per tap');
    ok(await b.eval(`Object.values(JSON.parse(localStorage.getItem('ri26.gadded'))).filter(function(v){return v==='done'}).length===1`), 'Add next marks the previous one done');
    await b.shot(D + '/shots/mobile-export-quickadd.png');
    await b.eval(`(function(){var i=document.querySelector('#subUrl'); i.value='https://example.com/cal.ics'; i.dispatchEvent(new Event('input',{bubbles:true}))})()`); await W(100);
    ok(await b.eval(`document.querySelector('#subLink').href`) === 'https://calendar.google.com/calendar/r?cid=webcal%3A%2F%2Fexample.com%2Fcal.ics', 'subscribe link built from pasted URL');
    ok(/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/.test(await b.eval(`__RI_APP__.listText()`)), 'copy list contains add links');
    await b.eval(`document.querySelector('#exSub').scrollIntoView()`); await W(100);
    await b.shot(D + '/shots/mobile-export-subscribe.png');
    await b.eval(`document.querySelector('[data-close]').click(); localStorage.clear()`); await b.goto(URL_);
    // 360px overflow on all views
    await b.viewport(360, 740, true);
    for (const v of ['day', 'week', 'agenda', 'guide', 'parties', 'cloudflare']) { await b.goto(URL_); await b.eval(`document.querySelector('nav.views [data-view="${v}"]').click()`); await new Promise(r => setTimeout(r, 200)); const sw = await b.eval('document.documentElement.scrollWidth'); ok(sw <= 360, `360px ${v}: no horizontal scroll (${sw})`); }
    // status override persists
    await b.eval(`localStorage.setItem('ri26.ui', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('ri26.ui')||'{}'),{view:'day',day:'2026-11-30'})))`);
    // ICS generated in-browser equals node output in structure
    const bics = await b.eval(`RI.buildICS(RI.plan(window.__EVENTS__,window.__GROUPS__,{},{}).filter(function(e){return e.status!=='info'&&e._role!=='alt'}),{dtstamp:'20261102T180000Z'})`);
    ok(bics === ics, 'in-browser ICS identical to file');
    // desktop
    await b.viewport(1440, 900, false); await b.eval(`localStorage.clear()`); await b.goto(URL_);
    ok((await b.eval(`document.querySelector('nav.views [aria-pressed="true"],nav.views [aria-current]')?.dataset.view`)) === 'week', 'desktop default view = Week');
    await b.shot(D + '/shots/desktop-week.png');
    await b.eval(`document.querySelector('nav.views [data-view="day"]').click()`); await new Promise(r => setTimeout(r, 200));
    await b.shot(D + '/shots/desktop-day.png');
    await b.eval(`document.querySelector('nav.views [data-view="agenda"]').click()`); await new Promise(r => setTimeout(r, 200));
    await b.shot(D + '/shots/desktop-agenda.png');
    await b.eval(`document.documentElement.dataset.theme='dark'; document.querySelector('nav.views [data-view="week"]').click()`); await new Promise(r => setTimeout(r, 200));
    await b.shot(D + '/shots/desktop-week-dark.png');
    const errs = b.logs.filter(l => !/favicon/.test(l)); ok(errs.length === 0, 'no console errors: ' + errs.join(' | '));
    const ext = b.net.filter(u => !/^(file:|data:|blob:|about:)/.test(u)); ok(ext.length === 0, 'no network requests: ' + ext.join(','));
  } finally { b.close(); }
}
const oldEvents = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/app-before-selected-parties-2026-11-08/data.json', 'utf8'));
for (const old of oldEvents.filter(e => e.status === 'reserved')) { const now = E.find(e => e.id === old.id); ok(now && now.status === old.status && now.start === old.start && now.end === old.end, 'held event preserved: ' + old.id); }
for (const e of E.filter(e => e.selectedParty)) { ok(PLAN.find(p => p.id === e.id)._role !== 'alt', 'selected party not hidden as alternative: ' + e.id); ok(uidsAll.has('reinvent2026-' + e.id + '@abraham-trip.local'), 'selected party in ICS: ' + e.id); const expectedReg = e.id === 'p-opsguru-dinner' ? 'Registered (by Abraham)' : ((e.rsvp || '').includes('stripe') || (e.rsvp || '').includes('platform-wsip') || (e.rsvp || '').includes('cohere-welcome-reception') || e.id === 'p-housekube' || e.id === 'p-cohere') ? 'Registered' : (e.rsvp === 'https://luma.com/ul0tgyw9' || /goslojhx|n68xcyez|85fo8u3e/.test(e.rsvp || '') || e.id === 'p-clickhouse') ? 'Pending Approval' : 'Not registered — awaiting details';
  ok(e.registrationStatus === expectedReg, 'selected RSVP accurate: ' + e.id); }


const dinner = E.find(e => e.id === 'p-opsguru-dinner');
ok(dinner && dinner.status === 'partner' && dinner.sourceCategory === 'partner-party' && dinner.registered && dinner.registrationStatus === 'Registered (by Abraham)', 'OpsGuru dinner is a registered partner event');
ok(dinner.start === '2026-12-01T18:00' && dinner.end === '2026-12-01T20:00' && dinner.start_at === '2026-12-02T02:00:00.000Z' && dinner.end_at === '2026-12-02T04:00:00.000Z', 'OpsGuru dinner canonical times');
ok(PLAN.find(p => p.id === 'p-opsguru-dinner')._role !== 'alt', 'OpsGuru dinner stays on the main calendar');
ok(['p-render-mastra', 'goslojhx', 'act055-s'].every(id => E.some(e => e.id === id || (e.rsvp || '').endsWith(id))), 'overlapping Pit Stop, Coder party, and NVIDIA retained');
const dinnerGcal = new URL(RI.gcalUrl(dinner, {}));
ok(dinnerGcal.searchParams.get('ctz') === 'America/Los_Angeles' && dinnerGcal.searchParams.get('dates') === '20261201T180000/20261201T200000', 'OpsGuru dinner Google quick-add uses America/Los_Angeles');
for (const file of ['reinvent-2026-all.ics', 'reinvent-2026-with-alternatives.ics']) {
  const ics = fs.readFileSync(D + '/' + file, 'utf8').replace(/\r?\n /g, '');
  const ev = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-opsguru-dinner@'));
  ok(!!ev && ev.includes('DTSTART;TZID=America/Los_Angeles:20261201T180000') && ev.includes('DTEND;TZID=America/Los_Angeles:20261201T200000') && ev.includes('STATUS:CONFIRMED') && /\[registered\]/.test(ev), 'OpsGuru dinner in ' + file);
  ok(!!ev && ev.includes('[Work invite]') && ev.includes('Work event / invite') && /CATEGORIES:.*Work event/.test(ev) && /CATEGORIES:.*Invite/.test(ev), 'OpsGuru dinner tagged Work event / invite in ' + file);
  const aim = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-aim401-r@'));
  ok(!!aim && aim.includes('DTSTART;TZID=America/Los_Angeles:20261130T083000') && aim.includes('DTEND;TZID=America/Los_Angeles:20261130T093000') && !/\[walk-in\]/.test(aim), 'AIM401-R reserved in ' + file);
  ok(!/\[Work invite\]/.test(aim), 'AIM401-R is not tagged as a work invite in ' + file);
  const opn = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-opn304-r1@'));
  ok(!!opn && opn.includes('DTSTART;TZID=America/Los_Angeles:20261203T150000') && opn.includes('DTEND;TZID=America/Los_Angeles:20261203T170000') && !/\[walk-in\]/.test(opn) && /SUMMARY:.*OPN304-R1/.test(opn), 'OPN304-R1 reserved in ' + file);
  const ind = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-ind345@'));
  const dat = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-dat438-r1@'));
  if (file === 'reinvent-2026-all.ics') {
    ok(!!ind && ind.includes('DTSTART;TZID=America/Los_Angeles:20261204T083000') && ind.includes('DTEND;TZID=America/Los_Angeles:20261204T093000') && /\[walk-in\]/.test(ind) && !/\[alternative\]/.test(ind), 'IND345 walk-in on main ICS');
    ok(!!dat && dat.includes('DTSTART;TZID=America/Los_Angeles:20261204T103000') && dat.includes('DTEND;TZID=America/Los_Angeles:20261204T123000') && /\[walk-in\]/.test(dat) && !/\[alternative\]/.test(dat), 'DAT438-R1 walk-in on main ICS');
    ok(!ics.includes('UID:reinvent2026-inv508-r1@') && !ics.includes('UID:reinvent2026-aim362-r1@') && !ics.includes('UID:reinvent2026-biz322-r1@'), 'Friday alternatives are not in all.ics');
  } else {
    ok(!!ind && /\[walk-in\]/.test(ind) && !/\[alternative\]/.test(ind), 'IND345 remains main in alternatives ICS');
    const inv = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-inv508-r1@'));
    const aim = ics.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-aim362-r1@'));
    ok(!!inv && /\[alternative\]/.test(inv) && inv.includes('DTSTART;TZID=America/Los_Angeles:20261204T090000'), 'INV508-R1 is an alternative in alternatives ICS');
    ok(!!aim && /\[alternative\]/.test(aim) && aim.includes('DTSTART;TZID=America/Los_Angeles:20261204T100000'), 'AIM362-R1 is an alternative in alternatives ICS');
  }
}

ok(dinner.workInvite === true && dinner.workLabel === 'Work event / invite' && dinner.tags.includes('Work event / invite'), 'OpsGuru dinner has workInvite flag and visible tag');
ok(dinnerGcal.searchParams.get('text').includes('[Work invite]'), 'OpsGuru dinner Google quick-add title has [Work invite]');
ok(/Work event \/ invite/.test(RI.describe(dinner, dinner.status, {})), 'OpsGuru dinner ICS/describe text includes Work event / invite');
const onlyDinnerWork = E.filter(e => e.workInvite);
ok(onlyDinnerWork.length === 1 && onlyDinnerWork[0].id === 'p-opsguru-dinner', 'only the OpsGuru dinner is tagged as a work invite');


section('Cool tech tweeter leaders (Fireworks) + Coder pending');
const tempura = E.find(e => e.id === 'p-fireworks-tempura');
const afterparty = E.find(e => e.id === 'p-fireworks-afterparty');
ok(tempura && afterparty && tempura.techTweeter && afterparty.techTweeter && tempura.techTweeterLabel === 'Cool tech tweeter leaders' && afterparty.tags.includes('Cool tech tweeter leaders'), 'both Fireworks events tagged Cool tech tweeter leaders');
ok(tempura.start === '2026-12-01T17:00' && tempura.end === '2026-12-01T20:00' && /SUSHISAMBA/i.test(tempura.room) && tempura.rsvp === 'https://luma.com/fireworks-qe9y', 'Tokens & Tempura time, venue, Luma link');
ok(afterparty.start === '2026-12-02T19:30' && afterparty.end === '2026-12-02T23:30' && /Allē Lounge on 66|Alle Lounge on 66/.test(afterparty.room) && afterparty.rsvp === 'https://luma.com/fireworks-4r1z', 'The Afterparty time, venue, Luma link');
ok(tempura.rsvpStatus === 'Pending host approval' && afterparty.rsvpStatus === 'Pending host approval' && tempura.registrationStatus === 'Pending Approval' && afterparty.registrationStatus === 'Pending Approval', 'Fireworks RSVP status is Pending host approval');
ok(/PolicyMe/.test(tempura.desc) && /nnajiabraham@gmail.com/.test(tempura.desc) && /Nov 28, 2026/.test(tempura.desc), 'Fireworks description records Nov 28 submission, email, company');
ok(tempura.tweetSource === 'https://x.com/techgirl1908/status/2126385348653494401' && afterparty.tweetSource === tempura.tweetSource, 'source tweet recorded');
const tempuraPlan = PLAN.find(e => e.id === 'p-fireworks-tempura');
const afterPlan = PLAN.find(e => e.id === 'p-fireworks-afterparty');
const ampedPlan = PLAN.find(e => e.id === 'amped');
ok(tempuraPlan._role === 'alt' && tempuraPlan._group === 'g-tue-eve' && tempuraPlan._mainId === 'act055-s', 'Tokens & Tempura is a Tue evening alternative to NVIDIA');
ok(afterPlan._role === 'alt' && afterPlan._group === 'g-wed-eve' && afterPlan._mainId === 'amped', 'The Afterparty is a Wed evening alternative to AMPED');
ok(ampedPlan._role !== 'alt' && ampedPlan.lock === true && !ampedPlan._group, 'AMPED stays reserved, locked, and outside the swap group');
ok(!uidsAll.has('reinvent2026-p-fireworks-tempura@abraham-trip.local') && !uidsAll.has('reinvent2026-p-fireworks-afterparty@abraham-trip.local'), 'Fireworks events are not in all.ics (alternatives)');
const coder = E.find(e => (e.rsvp || '').includes('goslojhx'));
const stripe = E.find(e => (e.rsvp || '').includes('stripe'));
const tailscale = E.find(e => (e.rsvp || '').includes('n68xcyez'));
ok(coder && coder.registrationStatus === 'Pending Approval' && /Pending host approval/i.test(coder.rsvpStatus || coder.statusLabel) && PLAN.find(p => p.id === coder.id)._role !== 'alt', 'Coder after party is pending host approval and stays on the main calendar');
ok(stripe && stripe.registered && stripe.registrationStatus === 'Registered' && PLAN.find(p => p.id === stripe.id)._role !== 'alt' && uidsAll.has('reinvent2026-' + stripe.id + '@abraham-trip.local'), 'Stripe Day Party is registered and stays on the main calendar');
const housekube = E.find(e => e.id === 'p-housekube');
ok(housekube && housekube.registered && housekube.registrationStatus === 'Registered' && housekube.selectedParty && PLAN.find(p => p.id === 'p-housekube')._role !== 'alt' && uidsAll.has('reinvent2026-p-housekube@abraham-trip.local'), 'House of Kube is registered and stays on the main calendar');
const cohere = E.find(e => e.id === 'p-cohere');
ok(cohere && cohere.registered && cohere.selectedParty && cohere.registrationStatus === 'Registered' && PLAN.find(p => p.id === 'p-cohere')._role !== 'alt' && uidsAll.has('reinvent2026-p-cohere@abraham-trip.local'), 'Cohere Welcome Speakeasy is registered and stays on the main calendar');
ok(cohere.start === '2026-11-30T18:00' && cohere.end === '2026-11-30T20:00' && cohere.venue === 'CP' && /Rock & Roe/.test((cohere.room || '') + ' ' + (cohere.address || '')) && /3570 Las Vegas Blvd S/.test((cohere.room || '') + ' ' + (cohere.address || '')) && cohere.rsvp === 'https://cohere.com/events/cohere-welcome-reception-las-vegas-2026' && /assumed/i.test(cohere.desc), 'Cohere Speakeasy time, assumed 8 PM end, venue, and RSVP link');
ok(E.find(e => e.id === 'p-housekube')?.registered && E.find(e => e.id === 'key001')?.status === 'social' && E.find(e => e.id === 'aws009')?.status === 'social' && E.find(e => e.id === 'p-dd-welcome')?.status === 'partner', 'House of Kube, Developer Keynote, Expo reception, and Datadog happy hour stay on the calendar alongside Cohere');
ok(housekube.start === '2026-11-30T19:00' && housekube.end === '2026-12-01T01:00' && /INDUSTRIAL/i.test((housekube.room || '') + ' ' + (housekube.address || '')) && /2330 S Industrial Rd/.test((housekube.room || '') + ' ' + (housekube.address || '')) && housekube.rsvp === 'https://luma.com/platform-wsip', 'House of Kube time, venue, and Luma link');
ok(E.find(e => e.id === 'key001')?.status === 'social' && E.find(e => e.id === 'aws009')?.status === 'social' && E.find(e => e.id === 'p-dd-welcome')?.status === 'partner', 'Developer Keynote, Expo reception, and Datadog happy hour stay on the calendar alongside House of Kube');
ok(tailscale && !tailscale.registered && tailscale.registrationStatus === 'Pending Approval' && /Pending host approval/i.test(tailscale.rsvpStatus || tailscale.statusLabel) && PLAN.find(p => p.id === tailscale.id)._role !== 'alt' && uidsAll.has('reinvent2026-' + tailscale.id + '@abraham-trip.local'), 'Tailscale Happy Hour is pending host approval and stays on the main calendar');
const clickhouse = E.find(e => e.id === 'p-clickhouse');
ok(clickhouse && !clickhouse.registered && clickhouse.selectedParty && clickhouse.registrationStatus === 'Pending Approval' && /pending host approval/i.test(clickhouse.rsvpStatus || clickhouse.statusLabel) && PLAN.find(p => p.id === 'p-clickhouse')._role !== 'alt' && uidsAll.has('reinvent2026-p-clickhouse@abraham-trip.local'), 'ClickHouse House Party is pending host approval and stays on the main calendar');
ok(clickhouse.start === '2026-12-01T21:00' && clickhouse.end === '2026-12-02T00:00' && clickhouse.venue === 'WYNN' && /Intrigue/i.test((clickhouse.room || '') + ' ' + (clickhouse.address || '')) && /3131 S Las Vegas Blvd/.test((clickhouse.room || '') + ' ' + (clickhouse.address || '')) && clickhouse.rsvp === 'https://luma.com/85fo8u3e', 'ClickHouse House Party time, venue, and Luma link');
ok(!clickhouse.unverified && !(clickhouse.tags || []).includes('Needs RSVP') && (clickhouse.tags || []).includes('Pending host approval'), 'ClickHouse drops unverified and Needs RSVP tags');
ok(E.find(e => e.id === 'p-opsguru-dinner')?.registered && E.find(e => e.id === 'p-valkey') && E.find(e => e.id === 'p-hud-sphere') && E.find(e => e.id === 'p-dd-offleash'), 'OpsGuru dinner, Valkey, Hud Sphere, and Datadog Off Leash stay on the calendar alongside ClickHouse');
ok(stripe.start === '2026-11-30T08:00' && stripe.end === '2026-11-30T14:00' && /Mon Ami Gabi/i.test((stripe.room || '') + ' ' + (stripe.address || '')), 'Stripe Day Party time and venue');
ok(tailscale.start === '2026-12-02T17:00' && tailscale.end === '2026-12-02T19:00' && /Vista Cocktail Lounge/i.test((tailscale.room || '') + ' ' + (tailscale.address || '')), 'Tailscale Happy Hour time and venue');
ok(E.find(e => e.id === 'aim401-r')?.status === 'reserved' && E.find(e => e.id === 'dat416-r')?.status === 'walkin', 'AIM401-R stays reserved and DAT416-R stays a walk-in alternative alongside Stripe');
ok(/source-tweeter/.test(css) && /tech-tweeter-swatch/.test(css) && /Cool tech tweeter leaders/.test(html), 'app has tech-tweeter badge, swatch, and legend');
ok(!/#d7efe8/.test(css.match(/\.source-tweeter\{[^}]+\}/)[0]) && !/#e5d7f4/.test(css.match(/\.source-tweeter\{[^}]+\}/)[0]) && !/#cce8f5/.test(css.match(/\.source-tweeter\{[^}]+\}/)[0]) && !/#EB5729/.test(css.match(/\.source-tweeter\{[^}]+\}/)[0]), 'tech-tweeter color is distinct from work, partner, AWS, and Cloudflare colors');
for (const file of ['reinvent-2026-all.ics', 'reinvent-2026-with-alternatives.ics']) {
  const raw = fs.readFileSync(D + '/' + file, 'utf8').replace(/\r?\n /g, '');
  const tev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-fireworks-tempura@'));
  const aev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-fireworks-afterparty@'));
  const cev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-selected-goslojhx@') || x.includes('goslojhx'));
  const cfev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-cloudflare-after-dark@'));
  const sev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-selected-stripe-at-reinvent2026@') || x.includes('stripe-at-reinvent2026'));
  const tsev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-selected-n68xcyez@') || x.includes('n68xcyez'));
  if (file.includes('with-alternatives')) {
    ok(!!tev && tev.includes('[Tech tweeter]') && tev.includes('[alternative]') && /CATEGORIES:.*Cool tech tweeter leaders/.test(tev), 'Tokens & Tempura tagged in ' + file);
    ok(tev.includes('https://x.com/techgirl1908/status/2126385348653494401') && tev.includes('https://luma.com/fireworks-qe9y') && /Pending host approval/.test(tev), 'Tokens & Tempura ICS description has tweet, Luma, RSVP status');
    ok(!!aev && aev.includes('[Tech tweeter]') && aev.includes('[alternative]') && /CATEGORIES:.*Cool tech tweeter leaders/.test(aev) && aev.includes('https://luma.com/fireworks-4r1z'), 'The Afterparty tagged in ' + file);
    ok(/Pending host approval/.test(aev), 'The Afterparty ICS description has pending status');
    ok(!!cfev && cfev.includes('[alternative]') && cfev.includes('DTSTART;TZID=America/Los_Angeles:20261202T190000') && cfev.includes('DTEND;TZID=America/Los_Angeles:20261202T223000') && cfev.includes('STATUS:TENTATIVE') && cfev.includes('https://luma.com/1g0gnk5e'), 'Cloudflare After Dark is an alternative in ' + file);
    ok(/You're In|You.re In|Registered/.test(cfev) && /Brooklyn Bowl/.test(cfev) && /3545 S Las Vegas Blvd/.test(cfev), 'Cloudflare After Dark ICS has registration and venue in ' + file);
    ok(!/Region: Earth/.test(cfev) && !/UID:reinvent2026-cf-/.test(cfev), 'Cloudflare After Dark ICS is the trip-calendar event, not a Region: Earth catalog UID');
  } else {
    ok(!tev && !aev && !cfev, 'Fireworks and Cloudflare After Dark alternatives excluded from ' + file);
  }
  ok(!!cev && /pending host approval/i.test(cev), 'Coder pending host approval in ' + file);
  ok(!!sev && sev.includes('[registered]') && sev.includes('STATUS:CONFIRMED') && sev.includes('DTSTART;TZID=America/Los_Angeles:20261130T080000') && sev.includes('DTEND;TZID=America/Los_Angeles:20261130T140000'), 'Stripe Day Party registered on the main calendar in ' + file);
  ok(!!tsev && /pending host approval/i.test(tsev) && tsev.includes('STATUS:TENTATIVE') && tsev.includes('DTSTART;TZID=America/Los_Angeles:20261202T170000') && tsev.includes('DTEND;TZID=America/Los_Angeles:20261202T190000'), 'Tailscale Happy Hour pending host approval on the main calendar in ' + file);
  const chev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-clickhouse@'));
  ok(!!chev && /pending host approval/i.test(chev) && chev.includes('STATUS:TENTATIVE') && !chev.includes('[alternative]') && !chev.includes('[registered]') && chev.includes('DTSTART;TZID=America/Los_Angeles:20261201T210000') && chev.includes('DTEND;TZID=America/Los_Angeles:20261202T000000') && chev.includes('https://luma.com/85fo8u3e') && /Intrigue/i.test(chev) && /3131 S Las Vegas Blvd/.test(chev), 'ClickHouse House Party pending host approval on the main calendar in ' + file);
  const hkev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-housekube@'));
  ok(!!hkev && hkev.includes('[registered]') && hkev.includes('STATUS:CONFIRMED') && !hkev.includes('[alternative]') && hkev.includes('DTSTART;TZID=America/Los_Angeles:20261130T190000') && hkev.includes('DTEND;TZID=America/Los_Angeles:20261201T010000') && hkev.includes('https://luma.com/platform-wsip') && /INDUSTRIAL/i.test(hkev) && /2330 S Industrial Rd/.test(hkev), 'House of Kube registered on the main calendar in ' + file);
  const coev = raw.split('BEGIN:VEVENT').find(x => x.includes('UID:reinvent2026-p-cohere@'));
  ok(!!coev && coev.includes('[registered]') && coev.includes('STATUS:CONFIRMED') && !coev.includes('[alternative]') && coev.includes('DTSTART;TZID=America/Los_Angeles:20261130T180000') && coev.includes('DTEND;TZID=America/Los_Angeles:20261130T200000') && coev.includes('https://cohere.com/events/cohere-welcome-reception-las-vegas-2026') && /Rock & Roe/.test(coev) && /3570 Las Vegas Blvd S/.test(coev) && /assumed/i.test(coev), 'Cohere Welcome Speakeasy registered on the main calendar in ' + file);
}
const tempuraGcal = new URL(RI.gcalUrl(tempuraPlan, {}));
ok(tempuraGcal.searchParams.get('ctz') === 'America/Los_Angeles' && tempuraGcal.searchParams.get('dates') === '20261201T170000/20261201T200000' && tempuraGcal.searchParams.get('text').includes('[Tech tweeter]'), 'Tokens & Tempura Google quick-add uses America/Los_Angeles and [Tech tweeter]');
const afterGcal = new URL(RI.gcalUrl(afterPlan, {}));
ok(afterGcal.searchParams.get('ctz') === 'America/Los_Angeles' && afterGcal.searchParams.get('dates') === '20261202T193000/20261202T233000' && afterGcal.searchParams.get('text').includes('[Tech tweeter]'), 'The Afterparty Google quick-add uses America/Los_Angeles and [Tech tweeter]');
const swappedEve = RI.plan(E, GRP, { 'g-wed-eve': 'p-fireworks-afterparty' }, {});
ok(swappedEve.find(e => e.id === 'p-fireworks-afterparty')._role === 'main' && swappedEve.find(e => e.id === 'amped')._role !== 'alt' && swappedEve.find(e => e.id === 'amped').status === 'reserved' && swappedEve.find(e => e.id === 'amped').lock === true, 'swapping Afterparty in as main does not demote or unlock AMPED');

const cfAfter = E.find(e => e.id === 'p-cloudflare-after-dark');
ok(cfAfter && cfAfter.registered && cfAfter.registrationStatus === 'Registered' && cfAfter.rsvp === 'https://luma.com/1g0gnk5e', 'Cloudflare After Dark is registered via Luma');
ok(cfAfter.start === '2026-12-02T19:00' && cfAfter.end === '2026-12-02T22:30' && /Brooklyn Bowl/i.test(cfAfter.room) && /3545 S Las Vegas Blvd/.test(cfAfter.address), 'Cloudflare After Dark is Wed 7:00–10:30 PM PST at Brooklyn Bowl');
ok(!String(cfAfter.id).startsWith('cf-') && cfAfter.sourceCategory === 'partner-party', 'Cloudflare After Dark on the trip calendar is a partner event, not a Region: Earth catalog id');
const cfAfterPlan = PLAN.find(e => e.id === 'p-cloudflare-after-dark');
ok(cfAfterPlan._role === 'alt' && cfAfterPlan._group === 'g-wed-eve' && cfAfterPlan._mainId === 'amped', 'Cloudflare After Dark is a Wed evening alternative to AMPED');
ok(GRP['g-wed-eve'].members[0] === 'p-fireworks-afterparty' && GRP['g-wed-eve'].members[1] === 'p-cloudflare-after-dark', 'Cloudflare After Dark is ranked below The Afterparty');
ok(!uidsAll.has('reinvent2026-p-cloudflare-after-dark@abraham-trip.local'), 'Cloudflare After Dark is not in all.ics (alternative)');
ok(E.find(e => e.id === 'amped').lock === true && E.find(e => e.id === 'amped').status === 'reserved' && !Object.values(GRP).some(g => g.members.includes('amped')), 'AMPED stays reserved, locked, and outside every swap group');
const cfAfterGcal = new URL(RI.gcalUrl(cfAfterPlan, {}));
ok(cfAfterGcal.searchParams.get('ctz') === 'America/Los_Angeles' && cfAfterGcal.searchParams.get('dates') === '20261202T190000/20261202T223000', 'Cloudflare After Dark Google quick-add uses America/Los_Angeles and 7:00–10:30 PM');
const swappedCf = RI.plan(E, GRP, { 'g-wed-eve': 'p-cloudflare-after-dark' }, {});
ok(swappedCf.find(e => e.id === 'p-cloudflare-after-dark')._role === 'main' && swappedCf.find(e => e.id === 'p-fireworks-afterparty')._role === 'alt' && swappedCf.find(e => e.id === 'amped')._role !== 'alt' && swappedCf.find(e => e.id === 'amped').status === 'reserved' && swappedCf.find(e => e.id === 'amped').lock === true, 'swapping Cloudflare After Dark in as main does not demote or unlock AMPED');

section('Cloudflare Region: Earth (separate view)');
const CF = JSON.parse(html.match(/window\.__CLOUDFLARE__=(.*?);\s*<\/script>/s)[1]);
ok(CF && Array.isArray(CF.events) && CF.events.length >= 15, 'Cloudflare payload embedded (' + (CF.events && CF.events.length) + ')');
ok(!E.some(e => e.sourceCategory === 'cloudflare' || (e.id && String(e.id).startsWith('cf-'))), 'Cloudflare events are not in the main event dataset');
ok(!PT.some(p => (p.id && String(p.id).startsWith('cf-')) || /Region: Earth/i.test(p.title || '')), 'Cloudflare events are not in parties.json / Parties tab data');
ok(/data-view="cloudflare"/.test(html), 'Cloudflare view tab is in the nav');

const mainIcsAll = fs.readFileSync(D + '/reinvent-2026-all.ics', 'utf8');
const mainIcsAlt = fs.readFileSync(D + '/reinvent-2026-with-alternatives.ics', 'utf8');
ok(!/UID:reinvent2026-cf-/.test(mainIcsAll) && !/Region: Earth/.test(mainIcsAll) && !/Category 10/.test(mainIcsAll) && !/Cloudflare OS/.test(mainIcsAll), 'main all.ics has no Cloudflare events');
ok(!/UID:reinvent2026-cf-/.test(mainIcsAlt) && !/Region: Earth/.test(mainIcsAlt) && !/Cloudflare OS/.test(mainIcsAlt), 'alternatives ICS has no Region: Earth catalog events');
ok(/UID:reinvent2026-p-cloudflare-after-dark@/.test(mainIcsAlt) && /Cloudflare After Dark with Steve Aoki and the Spazmatics \[alternative\]/.test(mainIcsAlt.replace(/\r?\n /g, '')), 'alternatives ICS includes Cloudflare After Dark as an alternative');

const cfIcsPath = D + '/reinvent-2026-cloudflare.ics';
ok(fs.existsSync(cfIcsPath), 'separate reinvent-2026-cloudflare.ics exists');
const cfIcsRaw = fs.readFileSync(cfIcsPath, 'utf8');
const cfEvs = checkICS(cfIcsRaw, 'reinvent-2026-cloudflare.ics', { calName: 'X-WR-CALNAME:Cloudflare Region: Earth', color: 'COLOR:orange', colorHex: 'X-APPLE-CALENDAR-COLOR:#EB5729' });
const cfUid = e => (e.props.find(l => l.startsWith('UID:')) || '');
ok(cfEvs.every(e => /UID:reinvent2026-cf-/.test(cfUid(e))), 'Cloudflare ICS UIDs are namespaced cf-');
ok(cfEvs.some(e => /DTSTART;TZID=America\/Los_Angeles:20261201T113000/.test(e.props.join('\n'))), 'CF ICS has Tue 11:30 AM PST Build It / Architecture start');
ok(cfEvs.some(e => /DTSTART;TZID=America\/Los_Angeles:20261202T190000/.test(e.props.join('\n')) && /DTEND;TZID=America\/Los_Angeles:20261202T223000/.test(e.props.join('\n'))), 'After Dark is Wed 7:00–10:30 PM PST');
const cfIcsFlat = cfIcsRaw.replace(/\r?\n /g, '');
ok(/calendar\.google\.com\/calendar\/render\?action=TEMPLATE/.test(cfIcsFlat) && /ctz=America%2FLos_Angeles|ctz=America\/Los_Angeles/.test(cfIcsFlat), 'Cloudflare ICS descriptions include Google quick-add links with America/Los_Angeles');
ok(!/UID:reinvent2026-p-opsguru-dinner@/.test(cfIcsRaw) && !/UID:reinvent2026-amped@/.test(cfIcsRaw) && !/UID:reinvent2026-opn309@/.test(cfIcsRaw), 'Cloudflare ICS does not include main-calendar commitments');

const byCf = Object.fromEntries(CF.events.map(e => [e.id, e]));
const osTue = byCf['cf-dec-1-build-it-deploy-your-own-ai-workspace-with-cloudflare-os'];
ok(osTue && osTue.start === '2026-12-01T11:30' && osTue.end === '2026-12-01T12:30' && osTue.start_at === '2026-12-01T19:30:00.000Z' && osTue.end_at === '2026-12-01T20:30:00.000Z', 'Tue Cloudflare OS workshop canonical PST/UTC times');
ok(osTue.fitVerdict === 'fits', 'Tue Build It Cloudflare OS Fits: ' + (osTue.fitReason || ''));
ok(byCf['cf-dec-1-architecture-workshop-1']?.fitVerdict === 'fits', 'Tue Architecture Workshop 1 Fits');
ok(byCf['cf-dec-1-build-it-secure-code-execution-with-cloudflare-sandboxes']?.fitVerdict === 'tight', 'Tue Sandboxes is Tight (exact 45-min buffer before OPN309)');
ok(byCf['cf-dec-1-build-it-build-durable-ai-agents-with-flue-on-cloudflare']?.fitVerdict === 'clash-hard', 'Tue Flue workshop clashes with reserved OPN309');
ok(byCf['cf-dec-1-architecture-workshop-2']?.fitVerdict === 'clash-hard', 'Tue Architecture Workshop 2 clashes with reserved OPN309');
ok(byCf['cf-dec-1-build-it-deploy-to-void-launch-vibe-coded-apps-instantly']?.fitVerdict === 'clash-hard', 'Tue Void workshop clashes with reserved OPN309');
ok(byCf['cf-expert-bar-2026-12-01']?.fitVerdict === 'fits', 'Tue Expert Bar Fits as a walk-in window: ' + (byCf['cf-expert-bar-2026-12-01']?.fitReason || ''));
ok(byCf['cf-happy-hour-2026-12-01']?.fitVerdict === 'clash-hard' && /OpsGuru|dinner/i.test(byCf['cf-happy-hour-2026-12-01'].fitReason), 'Tue Happy Hour clashes with OpsGuru dinner');
ok(byCf['cf-dec-2-build-it-deploy-your-own-ai-workspace-with-cloudflare-os']?.fitVerdict === 'tight', 'Wed OS workshop Tight before AIM407-R1 at MGM');
ok(byCf['cf-dec-2-architecture-workshop-3']?.fitVerdict === 'tight', 'Wed Architecture Workshop 3 Tight before AIM407-R1');
ok(byCf['cf-dec-2-build-it-secure-code-execution-with-cloudflare-sandboxes']?.fitVerdict === 'clash-hard', 'Wed Sandboxes clashes with AIM407-R1');
ok(byCf['cf-dec-2-after-dark']?.fitVerdict === 'clash-hard' && /AMPED/i.test(byCf['cf-dec-2-after-dark'].fitReason), 'After Dark clashes with reserved AMPED');
ok(byCf['cf-dec-2-after-dark']?.start === '2026-12-02T19:00' && byCf['cf-dec-2-after-dark']?.end === '2026-12-02T22:30' && /3545 S Las Vegas Blvd/.test(byCf['cf-dec-2-after-dark']?.address || '') && byCf['cf-dec-2-after-dark']?.rsvp === 'https://luma.com/1g0gnk5e', 'Cloudflare catalog After Dark ends 10:30 PM at Brooklyn Bowl and links to Luma');
ok(byCf['cf-happy-hour-2026-12-02']?.fitVerdict === 'tight' || byCf['cf-happy-hour-2026-12-02']?.fitVerdict === 'clash-hard', 'Wed Happy Hour is Tight or clashes because of AMPED');
ok(byCf['cf-expert-bar-2026-12-03']?.fitVerdict === 'clash-hard' && /OPN304-R1/.test(byCf['cf-expert-bar-2026-12-03']?.fitReason || ''), 'Thu Expert Bar clashes with reserved OPN304-R1: ' + (byCf['cf-expert-bar-2026-12-03']?.fitReason || ''));
ok(byCf['cf-happy-hour-2026-12-03']?.fitVerdict === 'clash-optional', 'Thu Happy Hour clashes only with unregistered/optional parties: ' + (byCf['cf-happy-hour-2026-12-03']?.fitReason || ''));
ok(byCf['cf-meetings']?.untimed && byCf['cf-wellness-zone']?.untimed, 'Meetings and Wellness Zone are untimed (details not published)');
ok(!cfIcsFlat.includes('UID:reinvent2026-cf-meetings@') && !cfIcsFlat.includes('UID:reinvent2026-cf-wellness-zone@'), 'untimed Cloudflare items are not in the ICS');
ok(byCf['cf-dec-2-after-dark']?.registrationRequired === true && byCf['cf-expert-bar-2026-12-01']?.registrationRequired === false, 'registration flags: After Dark required, Expert Bar walk-in');
const recFirst = CF.events.filter(e => e.start).map(e => e.fitVerdict);
const firstNonFit = recFirst.findIndex(v => v !== 'fits');
ok(firstNonFit === -1 || recFirst.slice(0, firstNonFit).every(v => v === 'fits'), 'Fits events are sorted to the top of the Cloudflare list');
const osGcal = new URL(RI.gcalUrl(osTue, {}));
ok(osGcal.searchParams.get('ctz') === 'America/Los_Angeles' && osGcal.searchParams.get('dates') === '20261201T113000/20261201T123000', 'Cloudflare Google quick-add uses America/Los_Angeles');

console.log(`\n${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);

