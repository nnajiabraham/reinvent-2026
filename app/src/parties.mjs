// Full party/social list for the Parties tab: conferenceparties.com rows (pulled Nov 2) + official AWS socials + research notes.
import fs from 'node:fs';
const RAW = fs.readFileSync('/workspace/reinvent-2026/research/raw/cp_rows.txt', 'utf8');
const CP = 'https://conferenceparties.com/reinvent2026/';
const DAYS = { Sunday: '2026-11-29', Monday: '2026-11-30', Tuesday: '2026-12-01', Wednesday: '2026-12-02', Thursday: '2026-12-03', Friday: '2026-12-04' };
const unesc = s => s.replace(/&amp;/g, '&').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();
function hm(t, ap) { // '2:30', 'PM' -> '14:30'
  let [h, m] = t.split(':'); h = +h; m = m || '00';
  if (ap === 'PM' && h !== 12) h += 12; if (ap === 'AM' && h === 12) h = 0;
  return String(h).padStart(2, '0') + ':' + m;
}
function addDay(d) { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); }
function parseTime(day, txt) {
  const m = txt.match(/^(\d{1,2}(?::\d\d)?)(AM|PM)?–(?:(\d{1,2}(?::\d\d)?)(AM|PM))?/);
  if (!m) return { start: null, end: null, noEnd: true };
  const ap2 = m[4] || null, ap1 = m[2] || ap2;
  const s = hm(m[1], ap1);
  if (!m[3]) return { start: day + 'T' + s, end: null, noEnd: true };
  const e = hm(m[3], ap2);
  return { start: day + 'T' + s, end: (e <= s ? addDay(day) : day) + 'T' + e };
}
function venueCode(loc) {
  if (/Caesars Palace/i.test(loc)) return 'CP';
  if (/Venetian|Palazzo|Grand Canal/i.test(loc)) return 'VEN';
  if (/Wynn|Encore/i.test(loc)) return 'WYNN';
  if (/MGM Grand/i.test(loc)) return 'MGM';
  return 'OTHER';
}
// Registration facts read from host/Luma pages on Nov 2 (see research/evening-and-social.md)
const VERIFIED = {
  'luma.com/sqqi6khx': ['waitlist', 'Approval required · waitlist active (Luma, Nov 2)'],
  'luma.com/platform-wsip': ['open', 'Open registration, no approval (Luma, Nov 2)'],
  'luma.com/ul0tgyw9': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/x3ftka38': ['waitlist', 'Approval required · waitlist active (Luma, Nov 2)'],
  'luma.com/qi5jgr7d': ['waitlist', 'Approval required · waitlist enabled (Luma, Nov 2)'],
  'luma.com/goslojhx': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/z7viu4b8': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/planet-1sbk': ['waitlist', 'Approval required · waitlist enabled (Luma, Nov 2)'],
  'luma.com/i99nfjls': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/antith-tyid': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/xec7trx4': ['approval', 'Approval required (Luma, Nov 2)'],
  'luma.com/pre1zzw3': ['open', 'Open registration, no approval (Luma, Nov 2)'],
  'luma.com/r87odmij': ['waitlist', 'Approval required · waitlist active (Luma, Nov 2)'],
};
// Fit for Abraham (platform / agentic-AI engineering lead). [score 0–3, why]
const FIT = [
  [/House of Kube|Go VIP with Qodo/i, 3, 'Platform-engineering crowd (Platform Engineering, Tailscale, Plural, Qodo); open registration.'],
  [/Kubernetes Automation Day/i, 2, 'Kubernetes/platform automation; on arrival day (Sunday).'],
  [/Engineering pre:Invent/i, 3, 'Engineering-focused mixer from ResolveAI (AI SRE agents).'],
  [/AWS re:Invent Pit Stop/i, 3, 'Render & Mastra: agent-framework builders, at F1 Arcade in your hotel complex.'],
  [/Agent Arena/i, 3, 'Redis + Baseten + LangChain: agentic AI builders; ends before re:Play.'],
  [/Future of Software Engineering/i, 3, 'Cognition (Devin/Windsurf) on AI software engineering.'],
  [/Somewhere Over the PR|Robots Pour, Agents Ship/i, 3, 'Hud: AI SDLC / coding agents.'],
  [/Modern Software Factory/i, 2, 'Hud & ClickHouse AI software factory, but an executive dinner.'],
  [/Move AI Agents at Scale/i, 3, 'Datadog + Anthropic + AWS on running AI agents in production.'],
  [/Duckbill|Last Week in AWS/i, 3, 'The classic AWS community party (Corey Quinn); open registration. Clashes with AMPED.'],
  [/Coder After Dark/i, 3, 'Coder: cloud dev environments / AI coding agents.'],
  [/After-Hours Social/i, 2, 'Rootly & Tailscale: SRE/platform crowd; waitlist active.'],
  [/Kickoff Party/i, 2, 'Rootly: SRE/incident crowd; waitlist active.'],
  [/Engineering Leaders Reception/i, 3, 'Antithesis & LeadDev: engineering leaders, your peer group.'],
  [/Agents After Dark/i, 3, '1Password on agent identity/security. Clashes with AMPED.'],
  [/Every Layer of AWS/i, 3, 'Datadog, GitLab, Atlassian, Temporal, Supabase, HashiCorp: platform tooling.'],
  [/1923 Prohibition Party/i, 2, 'Honeycomb & friends: observability/dev-tools crowd.'],
  [/Harness After-Hours/i, 2, 'Harness: CI/CD and platform engineering.'],
  [/Seek & Score/i, 2, 'The New Stack, Sourcegraph, OpsLevel: developer-platform crowd.'],
  [/House of Valkey/i, 2, 'Valkey open-source community.'],
  [/Flight Club with PlanetScale/i, 2, 'PlanetScale, Laravel, Sentry: developer crowd; late (8:45 PM).'],
  [/Social Hour/i, 2, 'Twingate, Rootly, Logz.io: infra/SRE; off-Strip.'],
  [/Place Your Bets on the Future of AI/i, 2, 'Notion on the future of AI.'],
  [/After Hours with NeuBird/i, 2, 'NeuBird: AI SRE agents; nightclub setting.'],
  [/AI in Motion/i, 2, 'Slalom AI evening.'],
  [/Redis Welcome Party/i, 2, 'Redis community party.'],
  [/Off Leash/i, 2, 'Datadog community appreciation party (big, social).'],
  [/Welcome Happy Hour/i, 2, 'Datadog welcome happy hour.'],
  [/House Party Featuring The Chainsmokers/i, 2, 'Big-name party (ClickHouse); late (9 PM).'],
  [/Cloud & Cocktails at PLAY/i, 2, 'Lucid, Cortex, incident.io, Tailscale: platform/SRE crowd; at Luxor.'],
  [/Jet Lag Drinks|Customer & Partner Appreciation/i, 2, 'New Relic observability crowd.'],
  [/pre:Play Happy Hour/i, 2, 'Elastic pre-re:Play happy hour; short (4–5:30 PM).'],
  [/Stripe Developer Breakfast/i, 2, 'Stripe developer meetup.'],
  [/Shift into Happy Hour/i, 2, 'Thoughtworks engineering consultancy happy hour.'],
  [/Ignite'26/i, 1, 'Mission Cloud party with Nelly: fun, not focused; 9 PM–1 AM.'],
  [/re:Mix at Spritz/i, 2, '1Password social.'],
  [/Kickoff Reception @ Delmonico/i, 2, 'The New Stack & Hydrolix: developer media crowd.'],
];
function fitOf(title, host, loc) {
  const t = title + ' ' + host;
  for (const [re, sc, why] of FIT) if (re.test(t)) return [sc, why];
  if (/Executive|Exec |Execs|CTO|CISO|C-?Suite|VIP|Mastermind|Leaders Only|Partners Only|Security Leaders|Roundtable/i.test(t)) return [0, 'Executive/CxO or restricted guest list; approval depends on title (unverified).'];
  if (/Women|InnovatHERs|SHE:can/i.test(t)) return [1, 'Audience: women in tech/cyber community event.'];
  if (/Golf|Racing|Supercar|Helicopter|Speedway|Golden Knights|Ferris/i.test(t)) return [1, 'Fun outing; usually customer/prospect-targeted; long travel.'];
  if (/FinOps/i.test(t)) return [1, 'FinOps/cost focus: off your core topics.'];
  if (/Security|Cyber|Darktrace|Trellix|Scanner|Arctic Wolf|Watchdog|Neo4j/i.test(t)) return [1, 'Security/data vendor event: adjacent to your focus.'];
  return [1, 'General vendor social: no specific agentic-AI/platform angle.'];
}
const STAR = /House of Kube @|AWS re:Invent Pit Stop|Agent Arena|Future of Software Engineering/;
const rows = []; let day = null; const seen = new Set();
for (const line of RAW.split('\n')) {
  const dm = line.match(/^(Sunday|Monday|Tuesday|Wednesday|Thursday|Friday) - /); if (dm) { day = DAYS[dm[1]]; continue; }
  if (!day) continue;
  const [left, url0] = line.split(' || ');
  const parts = left.split(' | ');
  if (parts.length < 5 || !/^(\d|Evening)/.test(parts[0].trim())) continue;
  const [time, sponsor, evt, loc] = parts.map(x => unesc(x));
  if (sponsor === 'AWS' || sponsor === 'AWS & Partners') continue; // official ones come from the calendar data
  const url = unesc((url0 || '').trim()).replace(/^hhttps/, 'https');
  const key = (url.split('?')[0] || evt) + day + time;
  if (seen.has(key)) continue; seen.add(key);
  const full = /Sorry\. At Capacity/.test(evt);
  const title = evt.replace(/\s*-?\s*Request an Invite\s*/g, ' ').replace(/Sorry\. At Capacity\s*/, '').replace(/\s*Register Now\s*/, '').replace(/\s+-\s*$/, '').replace(/\s+/g, ' ').trim();
  const t = parseTime(day, time);
  const v = Object.entries(VERIFIED).find(([k]) => url.includes(k));
  let reg = 'approval', regText = 'Request an invite (host approval, per listing)';
  if (full) { reg = 'full'; regText = 'At capacity (per listing)'; }
  else if (/Register Now/.test(evt)) { reg = 'open'; regText = 'Register now (open, per listing)'; }
  if (/CTOs Only|Execs Only|Partners Only|Security Leaders|Tech Execs/i.test(evt + loc)) { reg = 'invite'; regText = 'Restricted audience / invite only (per listing)'; }
  if (v) { reg = v[1][0]; regText = v[1][1]; }
  const [fit, why] = fitOf(title, sponsor, loc);
  rows.push({ day, start: t.start, end: t.end, noEnd: !!t.noEnd, timeText: time.replace(/–$/, '– (end not listed)'), host: sponsor, title, location: loc.replace(/Register to See Address/, 'Address shown after you register'),
    venue: venueCode(loc), mapsQuery: /Register to See Address|TBA/.test(loc) ? '' : loc + ', Las Vegas, NV', rsvp: url || '', reg, regText,
    source: CP, confirmed: v ? 'host page checked' : 'third-party listing', fit, why, star: STAR.test(title), official: false });
}
// From research notes but not on conferenceparties rows
rows.push({ day: '2026-11-30', start: '2026-11-30T18:00', end: '2026-11-30T21:00', timeText: '6–9PM', host: 'Rootly', title: 'AWS re:Invent 2026 Kickoff Party', location: 'Address shown after you register',
  venue: 'OTHER', mapsQuery: '', rsvp: 'https://luma.com/r87odmij', reg: 'waitlist', regText: VERIFIED['luma.com/r87odmij'][1], source: 'https://luma.com/r87odmij', confirmed: 'host page checked', fit: 2, why: 'Rootly: SRE/incident crowd; waitlist active.', star: false, official: false });
// Official extras not in the calendar data
rows.push({ day: '2026-12-02', start: '2026-12-02T18:00', end: '2026-12-02T21:00', noEnd: true, timeText: 'Evening (time not listed)', host: 'AWS', title: 'EMEA Networking Reception', location: 'XS Nightclub, Wynn',
  venue: 'WYNN', mapsQuery: 'XS Nightclub, Wynn Las Vegas', rsvp: '', reg: 'invite', regText: 'Portal invitation only ("Explore your ancillary invitation")', source: 'https://aws.amazon.com/blogs/apn/know-before-you-go-an-aws-partners-guide-to-reinvent-2026/', confirmed: '2026-confirmed (AWS)', fit: 1, why: 'For EMEA attendees with a portal invitation; you are Canada-based. Exact time unverified.', star: false, official: true });
rows.push({ day: '2026-12-02', start: '2026-12-02T17:30', end: '2026-12-02T19:00', timeText: '5:30–7PM', host: 'AWS Certification', title: 'Golden Jacket Celebration', location: 'Caesars Forum, Academy 407',
  venue: 'CF', mapsQuery: 'Caesars Forum, 3911 Koval Ln, Las Vegas', rsvp: '', reg: 'invite', regText: 'Eligibility: holders of all 12 AWS certifications', source: 'https://stephenford.org/reinvent-2026-finder/', confirmed: '2026-confirmed (catalog)', fit: 0, why: 'Only for holders of all 12 AWS certs.', star: false, official: true });
rows.push({ day: '2026-12-03', start: '2026-12-03T18:45', end: '2026-12-03T19:15', timeText: '~6:45PM (catalog time field says 6:45 AM; abstract says PM)', host: 'AWS', title: 'Chicken Wing Eating Competition at re:Play (ACT065)', location: 'Allegiant Stadium',
  venue: 'ALL', mapsQuery: 'Allegiant Stadium, 3333 Al Davis Way, Las Vegas', rsvp: '', reg: 'open', regText: 'Register beforehand at the Attendee Experience Desk (Venetian L2)', source: 'https://stephenford.org/reinvent-2026-finder/', confirmed: '2026-confirmed (catalog)', fit: 1, why: 'Fun at re:Play; prize is a re:Invent 2027 ticket. Time unverified.', star: false, official: true });

export function buildParties(EVENTS) {
  const norm = u => (u || '').split('?')[0].replace(/\/$/, '').toLowerCase();
  const out = rows.map((r, i) => ({ id: 'pp-' + String(i + 1).padStart(3, '0'), ...r }));
  for (const r of out) {
    if (norm(r.rsvp) === 'https://clickhouse.com/houseparty/reinvent') r.rsvp = 'https://luma.com/85fo8u3e';
  }
  // link to calendar partner events
  for (const r of out) {
    const ev = EVENTS.find(e => e.rsvp && norm(e.rsvp) === norm(r.rsvp) && e.start && e.start.slice(0, 10) === r.day);
    if (ev) { r.calId = ev.id; if (ev.picks) r.star = true; }
    if (/AMD Networking Reception/.test(r.title) && r.day === '2026-12-01') r.dupOfficial = true; // same as official ACT056-S
  }
  for (let i = out.length - 1; i >= 0; i--) if (out[i].dupOfficial) out.splice(i, 1);
  // official socials from the calendar
  const OFF_WHY = { aws009: [3, 'Best first-night networking + SWAG; your Monday pick.'], 'act055-s': [3, 'NVIDIA reception: AI crowd; your Tuesday pick.'], act001: [3, 'Very re:Invent; Jeff Barr. At MGM Grand (90-min rule).'], act066: [2, 'The big closing party; your Thursday pick.'],
    aws010: [2, 'Expo happy hour; easy before AMPED.'], 'act054-s': [2, 'CodeRabbit (AI code review) reception.'], 'act056-s': [2, 'AMD reception at Flight Club (also listed on conferenceparties.com with a Cvent RSVP link; the catalog says walk in).'], act006: [1, 'Game Night in your hotel.'], act007: [1, 'D&D mixer in your hotel.'],
    'act057-s': [1, 'Atos reception; clashes with AMPED.'], 'act058-s': [1, 'CockroachDB reception; clashes with AMPED.'], act015: [1, 'Tableau reception; clashes with AMPED.'], act002: [1, 'Magic: The Gathering; clashes with AMPED.'], act005: [1, 'Magic: Learn to Play; clashes with AMPED.'],
    act017: [2, 'Building Together (social impact); venue unverified.'], act053: [2, '5K race at Allegiant, early Wednesday.'] };
  const off = EVENTS.filter(e => e.status === 'social' && e.id !== 'key001' && e.id !== 'aws009x');
  for (const e of off) {
    const [fit, why] = OFF_WHY[e.id] || [1, 'Official re:Invent social.'];
    out.push({ id: 'pp-' + e.id, calId: e.id, day: e.start.slice(0, 10), start: e.start, end: e.end, timeText: '', host: 'AWS (official)', title: (e.code ? e.code + ' · ' : '') + e.title,
      location: [e.room, e.address].filter(Boolean).join(', '), venue: e.venue, mapsQuery: e.mapsQuery, rsvp: '', reg: 'none', regText: e.id === 'act053' ? 'Free; sign up at the Attendee Experience Desk' : 'No registration: walk in with your badge',
      source: e.source, confirmed: '2026-confirmed (AWS/catalog)', fit, why, star: !!e.picks || ['aws009', 'act055-s', 'act066'].includes(e.id), official: true, note: e.venueNote || '' });
  }
  out.sort((a, b) => (a.start || a.day + 'T99').localeCompare(b.start || b.day + 'T99'));
  for (const e of EVENTS.filter(e => e.selectedParty)) {
    let p = out.find(p => p.rsvp === e.rsvp);
    if (!p) { p = {id: 'pp-' + e.id, official: false, fit: 2, why: 'Selected by Abraham', host: e.host || '', noEnd: false}; out.push(p); }
    Object.assign(p, {calId:e.id, title:e.title, day:e.start.slice(0,10), start:e.start, end:e.end, timeText:'', location:e.room, venue:e.venue, mapsQuery:e.mapsQuery, rsvp:e.rsvp, reg: e.registered ? 'registered' : (e.registrationStatus === 'Pending Approval' ? 'pending' : 'approval'), regText:e.rsvpStatus, source:e.source, confirmed: e.registered ? 'Registered by Abraham' : (e.registrationStatus === 'Pending Approval' ? (e.registrationEvidence || 'Request submitted, pending host approval') : (e.unverified ? 'third-party listing' : 'host page checked Nov 8')), star:true, official:false, workInvite: !!e.workInvite, workLabel: e.workLabel || (e.workInvite ? 'Work event / invite' : '')});
  }
  for (const e of EVENTS.filter(e => e.status === 'partner')) {
    let p = out.find(p => p.calId === e.id || (e.rsvp && p.rsvp === e.rsvp && p.start && e.start && p.start.slice(0,10) === e.start.slice(0,10)));
    if (!p) {
      p = {id: 'pp-' + e.id, official: false, fit: 3, why: e.techTweeter ? 'Listed by Angie Jones (@techgirl1908); Fireworks event.' : (e.id === 'p-cloudflare-after-dark' ? 'Cloudflare After Dark at Brooklyn Bowl; registered, kept as a low-ranked Wednesday alternative to AMPED.' : 'On the trip calendar.'), host: e.host || '', noEnd: false, star: !!e.techTweeter, confirmed: 'host page / tweet Nov 28'};
      out.push(p);
    }
    if (!p.calId) p.calId = e.id;
    if (e.techTweeter) Object.assign(p, {calId:e.id, title:e.title, day:e.start.slice(0,10), start:e.start, end:e.end, timeText:'', location:e.room, venue:e.venue, mapsQuery:e.mapsQuery, rsvp:e.rsvp, reg: e.registrationStatus === 'Pending Approval' ? 'pending' : 'approval', regText:e.rsvpStatus, source:e.source, confirmed: e.registrationEvidence || 'Request submitted, pending host approval', star:true, official:false, techTweeter:true, techTweeterLabel: e.techTweeterLabel || 'Cool tech tweeter leaders'});
    else if (!p.title) Object.assign(p, {calId:e.id, title:e.title, day:e.start.slice(0,10), start:e.start, end:e.end, timeText:'', location:e.room, venue:e.venue, mapsQuery:e.mapsQuery, rsvp:e.rsvp, reg: e.registered ? 'registered' : (e.registrationStatus === 'Pending Approval' ? 'pending' : 'approval'), regText:e.rsvpStatus, source:e.source, confirmed: e.registered ? (e.registrationEvidence || 'Registered by Abraham') : (e.registrationEvidence || p.confirmed), star:!!e.picks, official:false});
  }
  return out;
}
