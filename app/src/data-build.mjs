// Builds the event dataset from the catalog mirror + research notes.
import fs from 'node:fs';
const CAT = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/research/raw/catalog-mirror-sessions-2026-11-02.json','utf8'));
const idx = Object.fromEntries(CAT.map(x => [x.code, x]));
const MIRROR = 'https://stephenford.org/reinvent-2026-finder/';
const AGENDA = 'https://aws.amazon.com/events/reinvent/agenda/';
const UNIQUE = 'https://aws.amazon.com/events/reinvent/experiences/uniquely-reinvent/';
const PARTIES = 'https://conferenceparties.com/reinvent2026/';

export const VENUES = {
  CP:   { name: 'Caesars Palace',  address: '3570 S Las Vegas Blvd, Las Vegas, NV 89109' },
  CF:   { name: 'Caesars Forum',   address: '3911 Koval Ln, Las Vegas, NV 89109' },
  VEN:  { name: 'Venetian',        address: '3355 S Las Vegas Blvd, Las Vegas, NV 89109' },
  WYNN: { name: 'Wynn/Encore',     address: '3131 S Las Vegas Blvd, Las Vegas, NV 89109' },
  MGM:  { name: 'MGM Grand',       address: '3799 S Las Vegas Blvd, Las Vegas, NV 89109' },
  ALL:  { name: 'Allegiant Stadium', address: '3333 Al Davis Way, Las Vegas, NV 89118' },
  A15:  { name: 'Area15',          address: '3215 S Rancho Dr, Las Vegas, NV 89102' },
  OTHER:{ name: 'Other',           address: '' },
};
const VENUE_FROM_CAT = { 'MGM Grand':'MGM', 'Caesars Forum':'CF', 'Caesars Palace':'CP', 'Venetian':'VEN', 'Wynn/Encore':'WYNN', 'Allegiant Stadium':'ALL' };

function typeOf(catType) {
  if (/Workshop|Bootcamp|Lab/.test(catType)) return 'Workshop';
  if (/Keynote/.test(catType)) return 'Keynote';
  if (/Gamified/.test(catType)) return 'Jam/Game';
  if (/Featured/.test(catType)) return 'Social';
  return 'Session';
}
function iso(date, hm) { return `${date}T${hm}`; }

const events = [];
function fromCat(code, status, extra = {}) {
  const x = idx[code];
  if (!x) {
    events.push({ id: code.toLowerCase(), code, title: extra.title || `${code} (details unverified)`, status,
      type: extra.type || 'Session', start: extra.start || null, end: extra.end || null, venue: extra.venue || 'OTHER',
      room: '', address: '', desc: 'Code not found in the 2026 catalog mirror (Nov 2). Details unverified; check the AWS portal.',
      source: MIRROR, unverified: true, tags: ['Unverified'], ...extra });
    return;
  }
  const t = x.times[0];
  const venue = extra.venue || VENUE_FROM_CAT[t.venue] || (/MGM/.test(t.room) ? 'MGM' : /Venetian/.test(t.room) ? 'VEN' : /Wynn/.test(t.room) ? 'WYNN' : 'OTHER');
  const room = t.room.replace(/^(MGM Grand|Caesars Forum|Caesars Palace|Venetian|Wynn\/Encore)\s*\|\s*/, '').replace(/\s*\|\s*/g, ', ');
  events.push({
    id: code.toLowerCase(), code, title: x.title.trim(), status,
    type: extra.type || typeOf(x.type), catType: x.type, level: x.level && x.level !== 'No Level' ? x.level : '',
    start: iso(t.date, t.startTime), end: iso(t.date, t.endTime), venue, room,
    address: VENUES[venue]?.address || '', desc: x.abstract.trim(), source: MIRROR,
    tags: [], ...extra,
  });
}

// ---------- 1) RESERVED ----------
const SEAT = 'Reserved seat: arrive 10+ minutes early or the seat is released to the walk-up line (aim for 15–20 min).';
for (const c of ['DVT337-R1','STG332-R','OPN309','AIM407-R1','SEC343','OPN304-R1']) fromCat(c, 'reserved', { reminder: SEAT, tags: ['Reserved seat'] });
fromCat('AIM401-R', 'reserved', { reminder: SEAT, tags: ['Reserved seat'], statusLabel: 'Reserved Nov 10',
  notes0: 'Reserved Nov 10, 2026 in the AWS Events portal. Confirmed seat at MGM Grand, Chairman\'s 363, Monday 8:30–9:30 AM PST.' });
events.push({ id: 'amped', code: 'AMPED', title: 'AMPED: A Startup + Industry Event', status: 'reserved', statusLabel: 'Confirmed invitation',
  type: 'Social', start: '2026-12-02T19:00', end: '2026-12-02T22:30', venue: 'A15', room: 'Zone 1', address: VENUES.A15.address,
  mapsQuery: 'AREA15, 3215 S Rancho Dr, Las Vegas, NV 89102',
  desc: 'Invitation CONFIRMED (sent by your boss). Confidential / non-transferable. More info to come. Off-Strip (west of I-15), so take a rideshare. Do not cancel or change this registration.',
  source: '', tags: ['Confirmed invitation', 'From boss'], picks: true, lock: true,
  lockNote: 'Fixed: confirmed invitation from your boss. The app never offers swaps that replace AMPED and never changes its registration.' });
events.push({ id: 'hotel-checkin', code: '', title: 'Hotel: Caesars Palace check-in', status: 'reserved', statusLabel: 'Hotel reservation · Modified',
  type: 'Hotel', allDay: true, start: '2026-11-29', end: '2026-11-30', venue: 'CP', room: '', address: VENUES.CP.address,
  desc: 'Check-in Sunday Nov 29. Reservation status: Modified. Check-in time and confirmation number not recorded here; see the hotel\'s confirmation email (sent Nov 5–13; check spam). Expect a resort fee (~US$55/night + tax, unverified) and an incidentals hold.',
  source: 'https://aws.amazon.com/events/reinvent/faqs/', tags: ['Hotel'] });

// ---------- PLANNED (no reservation) ----------
fromCat('KEY002', 'planned', { title: 'CEO Keynote: Matt Garman', desc: idx.KEY002.abstract, source: AGENDA, reminder: 'No reservation needed. Arrive early for a good seat, or use an overflow room or the livestream.' });
fromCat('KEY003', 'planned', { desc: idx.KEY003.abstract + '\n\nSpeakers per the catalog abstract: Swami Sivasubramanian and Andy Warfield.', source: AGENDA, notes0: 'You released GHJ308-S-R1 (Agentic AI Jam) to attend this.', reminder: 'No reservation needed.' });
fromCat('KEY005', 'skipped', { desc: idx.KEY005.abstract, source: AGENDA, notes0: 'You plan to skip this one (watch on demand later).' });

// ---------- 2) WALK-IN TARGETS + fitting alternates ----------
// Cleanup (Nov 2, per Abraham): only sessions that fit his calendar without clashes. Repeats/alternatives that clash were removed.
const WALK = 'Reserved seating is FULL. Try the walk-up line: arrive 30–60 min early. Check the portal for openings morning and evening.';
fromCat('AIM416-R1', 'walkin', { reminder: WALK, tags: ['Walk-in target'],
  conflictNote: 'Ends 5:30 PM at MGM Grand; AMPED starts 7:00 PM at AREA15. Under your 90-min MGM rule that is exactly 90 min: tight. Expo Happy Hour (Venetian) then AMPED is easier on logistics.' });
// AIM2227 is a Dec 2026 New launch, not in the Nov 2 catalog mirror.
events.push({
  id: 'aim2227', code: 'AIM2227', title: 'Introducing Amazon Ergo', status: 'walkin',
  type: 'Session', catType: 'Breakout session', level: '200 – Intermediate',
  start: '2026-12-02T12:00', end: '2026-12-02T13:00', venue: 'MGM',
  room: 'Level 1, Grand 119', address: VENUES.MGM.address,
  desc: 'Breakout session and New launch. Speakers per the catalog: Sam Palani (AWS), Anuj Jauhari (AWS), Charlie Cartwright (Amazon).',
  source: 'https://registration.awsevents.com/flow/awsevents/reinvent2026/event-catalog/page/eventCatalog',
  tags: ['Walk-in target', 'New launch'],
  reminder: 'Walk-up only; no reservation available. Arrive early for a seat.',
  notes0: 'On during the lunch window; ends 30 min before AIM407-R1 (1:30 PM, also MGM) — no clash. Per Brooke Jamieson\'s post, she presents it with Jeff Boudier (Hugging Face); the catalog doesn\'t list them.',
});
fromCat('DAT416-R', 'walkin', { reminder: WALK, tags: ['Alternate'], role: 'alternative',
  notes0: 'Alternate for AIM401-R: same Mon-morning slot, same building (MGM Grand), and you are already at MGM for DVT337-R1 at 1:30 PM.' });
fromCat('OPN307-R1', 'walkin', { reminder: WALK, tags: ['Alternate'], role: 'alternative',
  notes0: 'Alternate for OPN304-R1: different workshop (Strands multi-agent workflows), same 3–5 PM slot. From SEC343 (Wynn, ends 1 PM) to MGM needs 90 min: OK (120 min gap).' });

// ---------- 3) WISHLIST (favourited, not reserved): only items that fit free time ----------
// Kept: IND329-R (Thu 8:30–10:30 AM, Wynn) — same building as SEC343 (Thu 12 PM, Wynn), 90-min gap vs 45 needed; Thu keynote is skipped.
fromCat('IND329-R', 'wishlist', { tags: ['Favourite', 'Fits free time'],
  notes0: 'Kept on the wishlist because it fits: same building as your reserved SEC343 (Wynn) with a 90-min gap, and you are skipping the Thu keynote. Favourite only; not reserved.' });

// ---------- 4) PROSPECTIVE EVENING / SOCIAL (official, walk-up) ----------
const SOCIAL_NOTE = 'Official re:Invent event. No reservation; walk up with your badge.';
fromCat('KEY001', 'social', { type: 'Keynote', reminder: 'No reservation needed.', source: AGENDA });
fromCat('AWS009', 'social', { reminder: SOCIAL_NOTE + ' Best SWAG night. Food and drinks.', picks: true, room: 'Level 2, Hall B (Expo)', address: '201 Sands Ave, Las Vegas, NV 89169 (Venetian Expo)', source: AGENDA });
fromCat('ACT001', 'social', { venue: 'MGM', room: 'TAP Sports Bar', reminder: SOCIAL_NOTE + ' Capacity limited.' });
fromCat('ACT007', 'social', { reminder: SOCIAL_NOTE });
fromCat('ACT006', 'social', { reminder: 'Official: "No tournament structure, no registration. Just show up and play."' });
fromCat('ACT054-S', 'social', { venue: 'VEN', room: 'Cañonita, Grand Canal Shoppes', address: '3377 S Las Vegas Blvd, Las Vegas, NV 89109', reminder: SOCIAL_NOTE });
fromCat('ACT055-S', 'social', { venue: 'VEN', room: 'Delmonico Steakhouse, Palazzo Restaurant Row', reminder: SOCIAL_NOTE });
fromCat('ACT056-S', 'social', { venue: 'VEN', room: 'Flight Club, Grand Canal Shoppes', address: '3327 S Las Vegas Blvd Ste 2720, Las Vegas, NV 89109', reminder: SOCIAL_NOTE });
fromCat('AWS010', 'social', { room: 'Level 2, Hall B (Expo)', address: '201 Sands Ave, Las Vegas, NV 89169 (Venetian Expo)', reminder: SOCIAL_NOTE, source: AGENDA });
fromCat('ACT057-S', 'social', { venue: 'VEN', room: 'Cañonita, Grand Canal Shoppes', address: '3377 S Las Vegas Blvd, Las Vegas, NV 89109', reminder: SOCIAL_NOTE + ' Overlaps AMPED (7 PM).' });
fromCat('ACT058-S', 'social', { venue: 'VEN', room: 'Flight Club, Grand Canal Shoppes', address: '3327 S Las Vegas Blvd Ste 2720, Las Vegas, NV 89109', reminder: SOCIAL_NOTE + ' Overlaps AMPED (7 PM).' });
fromCat('ACT015', 'social', { venue: 'WYNN', room: 'Tableau (in Wynn)', reminder: SOCIAL_NOTE + ' Overlaps AMPED (7 PM).' });
fromCat('ACT002', 'social', { reminder: SOCIAL_NOTE });
fromCat('ACT005', 'social', { reminder: SOCIAL_NOTE + ' Decks and guided instruction provided.' });
fromCat('ACT017', 'social', { venue: 'VEN', room: 'Madame Tussauds (in the Venetian)', reminder: SOCIAL_NOTE, unverified: true, tags: ['Venue unverified'],
  venueNote: 'Venue conflict in the catalog: the location field says Madame Tussauds (Venetian), but the description says Tableau in the Wynn. Check the AWS Events app.' });
fromCat('ACT066', 'social', { room: 'Allegiant Stadium', picks: true, source: AGENDA,
  reminder: 'Included with your badge. Shuttles from re:Invent hotels 6:15–11 PM (regular shuttles stop at 5:45 PM). Eat first; arrive near opening.',
  desc: idx.ACT066.abstract + '\n\nPerformers per the catalog entry (not yet on AWS\'s public pages): Calvin Harris (headliner) and St. Vincent.' });
fromCat('ACT053', 'social', { type: 'Activity', room: 'Stadium perimeter (6 laps)', reminder: 'Free. Sign up and pick up your packet at the Attendee Experience Desk, Venetian L2 Artist Foyer (Sun–Tue).' });

// ---------- PARTNER PARTIES (never registered) ----------
function party(id, title, host, start, end, venue, room, address, rsvp, rsvpStatus, desc = '') {
  events.push({ id: 'p-' + id, code: '', title, host, status: 'partner', type: 'Partner party', start, end, venue, room, address,
    mapsQuery: (room ? room + ', ' : '') + address, rsvp, rsvpStatus,
    desc: `Hosted by ${host}. ${desc}`.trim() + ' NOT registered. Needs an RSVP under your name (your approval first).',
    source: PARTIES, tags: ['Needs RSVP', rsvpStatus], unverified: !/✅/.test(rsvpStatus) });
}
party('resolveai', 'Engineering pre:Invent Party', 'ResolveAI', '2026-11-30T13:00', '2026-11-30T16:00', 'VEN', 'SushiSAMBA', '3327 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://luma.com/sqqi6khx', 'Approval required · waitlist active (Nov 2) ✅');
party('dd-welcome', 'Datadog Welcome Happy Hour', 'Datadog', '2026-11-30T18:00', '2026-11-30T20:30', 'VEN', 'Bazaar Meat, Palazzo', '3325 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://events.datadoghq.com/aws-reinvent/events-welcome-happy-hour/', 'Request an invite (unverified)');
party('cohere', 'Cohere Welcome Speakeasy', 'Cohere', '2026-11-30T18:00', '2026-11-30T20:00', 'CP', 'Rock & Roe', '3570 Las Vegas Blvd S, Las Vegas, NV 89109', 'https://cohere.com/events/cohere-welcome-reception-las-vegas-2026', 'Request an invite');
party('housekube', 'House of Kube @ AWS re:Invent', 'Platform Engineering, Tailscale, Plural Labs, Qodo', '2026-11-30T19:00', '2026-12-01T01:00', 'OTHER', 'the INDUSTRIAL event space', '2330 S Industrial Rd, Las Vegas, NV 89102', 'https://luma.com/platform-wsip', 'Open registration, no approval (Nov 2) ✅', 'Off-Strip, so take a rideshare. Platform-engineering crowd. Good after the Developer Keynote.');
party('dd-agents', 'Breakfast: Move AI Agents at Scale (Datadog, Anthropic & AWS)', 'Datadog', '2026-12-01T07:00', '2026-12-01T08:25', 'VEN', 'Bazaar Meat, Palazzo', '3325 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://events.datadoghq.com/aws-reinvent/scaling-your-ai-agents-with-datadog-and-our-partners/', 'Request an invite (unverified)');
party('render-mastra', 'AWS re:Invent Pit Stop (Render & Mastra)', 'Render & Mastra', '2026-12-01T18:00', '2026-12-01T21:00', 'CP', 'F1 Arcade (Forum Shops at Caesars)', '3500 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://luma.com/ul0tgyw9', 'Approval required (Nov 2) ✅', 'Agent-framework builders, in your hotel complex.');
party('valkey', 'House of Valkey 2026: Family Reunion', 'Valkey', '2026-12-01T18:00', '2026-12-01T22:00', 'VEN', 'HaSalon, Palazzo', '3325 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://luma.com/qi5jgr7d', 'Approval required · waitlist enabled (Nov 2) ✅');
party('hud-sphere', 'Somewhere Over the PR: An AI SDLC Evening at Sphere', 'Hud', '2026-12-01T18:30', '2026-12-01T21:30', 'OTHER', 'Sphere', '255 Sands Ave, Las Vegas, NV 89169', 'https://luma.com/z7viu4b8', 'Approval required (Nov 2) ✅');
party('dd-offleash', 'Datadog Off Leash (Community Appreciation Party)', 'Datadog', '2026-12-01T19:00', '2026-12-01T22:00', 'OTHER', 'Brooklyn Bowl, LINQ Promenade', '3545 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://events.datadoghq.com/aws-reinvent/events-datadog-appreciation-party/', 'Request an invite (unverified)');
party('clickhouse', 'ClickHouse House Party feat. The Chainsmokers', 'ClickHouse', '2026-12-01T21:00', '2026-12-02T00:00', 'WYNN', 'Intrigue Nightclub', '3131 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://luma.com/85fo8u3e', 'Request an invite (unverified)');
party('cognition', 'Cocktails, Conversation & the Future of Software Engineering', 'Cognition & Infosys', '2026-12-02T17:00', '2026-12-02T20:00', 'WYNN', 'Zero Bond', '3131 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://cognition.com/events/reinvent-after-hours', 'Request an invite (unverified)', 'Overlaps AMPED (7 PM), but you could leave by 6:15 PM.');
party('duckbill', 'Duckbill/Last Week in AWS + Heavybit + RedMonk', 'Duckbill (Corey Quinn), Heavybit, RedMonk', '2026-12-02T19:00', '2026-12-03T00:00', 'OTHER', 'Atomic Liquors', '917 E Fremont St, Las Vegas, NV 89101', 'https://luma.com/pre1zzw3', 'Open registration, no approval (Nov 2) ✅', 'Downtown. Same night as AMPED.');
party('1pw-agents', 'Agents After Dark Masquerade', '1Password', '2026-12-02T19:00', '2026-12-02T22:00', 'VEN', 'Grand Lux Café', '3355 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://events.1password.io/agentsafterdarkmasquerade', 'Request an invite (unverified)');
party('redis-arena', 'Redis Agent Arena Partner Happy Hour (Redis, Baseten & LangChain)', 'Redis, Baseten & LangChain', '2026-12-03T16:00', '2026-12-03T19:00', 'VEN', 'Juliet Cocktail Room', '3355 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://redis.io/events/agent-arena-at-aws-reinvent-2026/', 'Request an invite (unverified)', 'Agentic-AI crowd. Leave by ~6 PM for re:Play shuttles.');
party('elastic-preplay', 'pre:Play Happy Hour', 'Elastic & AWS', '2026-12-03T16:00', '2026-12-03T17:30', 'VEN', 'CUT by Wolfgang Puck, Palazzo', '3325 S Las Vegas Blvd, Las Vegas, NV 89109', 'https://events.elastic.co/preplayhappyhourwithelasticata/ConferenceParties', 'Request an invite (unverified)');

// ---------- FIREWORKS (Cool tech tweeter leaders). Status is data-driven: flip registration.state in the research file. ----------
const fireworksResearch = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/research/fireworks-events-2026-11-28.json', 'utf8'));
const FIREWORKS_LABELS = fireworksResearch.registration.status_labels;
const fireworksRsvpText = FIREWORKS_LABELS[fireworksResearch.registration.state] || FIREWORKS_LABELS.not_submitted;
const fireworksPending = fireworksResearch.registration.state === 'pending';
const fireworksRegStatus = fireworksPending ? 'Pending Approval' : fireworksRsvpText;
for (const fw of fireworksResearch.events) {
  events.push({
    id: fw.id, code: '', title: fw.name, host: fw.host,
    status: 'partner', statusLabel: fireworksRsvpText, registrationStatus: fireworksRegStatus,
    sourceCategory: 'partner-party', type: 'Partner party',
    start: fw.start_local.slice(0, 16), end: fw.end_local.slice(0, 16),
    timezone: fw.timezone, venue: fw.venue, room: fw.room, address: fw.address,
    mapsQuery: fw.mapsQuery, rsvp: fw.rsvp, rsvpStatus: fireworksRsvpText,
    source: fw.rsvp, tweetSource: fireworksResearch.source_tweet,
    desc: fw.description + '\n' + fireworksResearch.registration.confirmation + '\nSource tweet: ' + fireworksResearch.source_tweet,
    tags: ['Cool tech tweeter leaders', fireworksRsvpText],
    unverified: false, picks: false,
    techTweeter: true, techTweeterLabel: fireworksResearch.tag,
    registrationEvidence: fireworksResearch.registration.confirmation,
  });
}

// ---------- CLOUDFLARE AFTER DARK (Luma). Registered; low-ranked Wed evening alternative to AMPED. ----------
const cfAfterDarkResearch = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/research/cloudflare-after-dark-2026-11-29.json', 'utf8'));
events.push({
  id: cfAfterDarkResearch.id, code: '', title: cfAfterDarkResearch.name, host: cfAfterDarkResearch.host,
  status: 'partner', statusLabel: cfAfterDarkResearch.registration.status,
  registrationStatus: cfAfterDarkResearch.registration.status,
  registered: true, sourceCategory: 'partner-party', type: 'Partner party',
  start_at: cfAfterDarkResearch.start_at, end_at: cfAfterDarkResearch.end_at, timezone: cfAfterDarkResearch.timezone,
  start: cfAfterDarkResearch.start_local.slice(0, 16), end: cfAfterDarkResearch.end_local.slice(0, 16),
  venue: cfAfterDarkResearch.venue, room: cfAfterDarkResearch.room, address: cfAfterDarkResearch.address,
  mapsQuery: cfAfterDarkResearch.mapsQuery, rsvp: cfAfterDarkResearch.rsvp,
  rsvpStatus: cfAfterDarkResearch.registration.status, source: cfAfterDarkResearch.rsvp,
  desc: cfAfterDarkResearch.description + '\n' + cfAfterDarkResearch.registration.evidence,
  tags: ['Partner party', 'Registered'],
  unverified: false, picks: false,
  registrationEvidence: cfAfterDarkResearch.registration.evidence,
});

// ---------- INFO / TIPS layer ----------
function info(id, title, start, end, venue, room, desc, source, extra = {}) {
  events.push({ id: 'i-' + id, code: extra.code || '', title, status: 'info', type: extra.type || 'Logistics', start, end, venue, room,
    address: extra.address || VENUES[venue]?.address || '', desc, source, tags: ['Info'], ...extra });
}
info('badge-las', 'Badge pickup: airport (LAS) T1 & T3', '2026-11-29T07:00', '2026-11-29T23:59', 'OTHER', 'Harry Reid Intl Airport, baggage claim area (2025 location; check signage)', 'Also open Mon Nov 30, 7 AM–11:59 PM. Bring government photo ID (passport). Everyone picks up their own badge.', AGENDA, { address: '5757 Wayne Newton Blvd, Las Vegas, NV 89119' });
info('badge-ven', 'Badge pickup: Venetian & MGM Grand', '2026-11-29T10:00', '2026-11-29T20:00', 'VEN', 'Registration (also MGM Grand)', 'Sun 10 AM–8 PM. Mon: Venetian 6:30 AM–5:30 PM, MGM 6:30 AM–9 PM. Tue–Thu 6:30 AM–8 PM.', AGENDA);
info('kickoff', 'Sunday kickoff activities', '2026-11-29T10:00', '2026-11-29T18:00', 'CF', 'Caesars Forum & Venetian', 'Pick up your badge, grab SWAG, plan your week. Limited shuttles 9:30 AM–8:30 PM (Forum, MGM, Venetian).', AGENDA, { type: 'Activity' });
info('hackathon', 'Road to re:Invent hackathon finale (watch)', '2026-11-29T12:00', '2026-11-29T18:00', 'CF', 'Level 1, Summit 216 (Showcase Theater)', idx.ACT059.abstract, MIRROR, { code: 'ACT059', type: 'Activity' });
info('swag', 'SWAG / hoodie pickup', '2026-11-30T10:00', '2026-11-30T20:00', 'VEN', 'Level 2, Hall C', 'Show your badge. First come, first served. Also Tue 6:30 AM–8 PM, Wed/Thu 6:30 AM–6:30 PM, Fri 7 AM–5 PM.', MIRROR, { type: 'Activity' });
info('5k-desk', 'Attendee Experience Desk: 5K sign-up', '2026-11-30T10:00', '2026-11-30T20:00', 'VEN', 'Level 2, Artist Foyer', 'Sign up for the Wed 5K and pick up your packet (Sun–Tue). Tue hours 8 AM–7 PM. Also where you register for the re:Play chicken-wing contest.', MIRROR, { code: 'ACT012-R', type: 'Logistics' });
for (const [d, dn] of [['2026-11-30','Mon'],['2026-12-01','Tue'],['2026-12-02','Wed'],['2026-12-03','Thu']]) {
  info('bfast-' + dn, 'Breakfast (nearest: Caesars Palace)', d + 'T07:00', d + 'T09:00', 'CP', 'Pool Level, Julius 12', 'Also at: Caesars Forum L1 Lower Plaza Tent; MGM L1 Marquee Ballroom; Venetian L1 Hall G; Wynn Lafite 7.', MIRROR, { type: 'Food' });
  info('lunch-' + dn, 'Lunch (grab a boxed lunch if moving venues)', d + 'T11:00', d + 'T13:00', 'CP', 'Pool Level, Julius 12 (and every venue)', 'Also at: Caesars Forum L1 Lower Plaza Tent; MGM L1 Marquee Ballroom; Venetian L1 Hall G; Wynn Lafite 7.', MIRROR, { type: 'Food' });
}
info('bfast-Fri', 'Breakfast (Fri: Venetian & Wynn only)', '2026-12-04T07:00', '2026-12-04T09:00', 'VEN', 'Level 1, Hall G (or Wynn Lafite 7)', 'Friday is a half day: sessions until 12:30 PM at the Venetian and Wynn only. Shuttles end at 1 PM.', MIRROR, { type: 'Food' });
info('byteclub', 'Byte Club mini golf', '2026-11-30T08:00', '2026-11-30T17:30', 'CP', 'Emperors Level, Pre-Function II', idx['ACT010-R'].abstract + ' Open Mon–Thu 8 AM–5:30 PM.', MIRROR, { code: 'ACT010-R', type: 'Activity' });
info('loft', 'AWS Builder Loft (community & co-working)', '2026-11-30T08:30', '2026-11-30T18:30', 'CF', 'Level 1, Forum 120 (Content Hub)', idx['ACT063-R'].abstract + ' Open Mon–Thu.', MIRROR, { code: 'ACT063-R', type: 'Activity' });
info('merch', 'AWS Merch Store', '2026-11-30T08:00', '2026-11-30T19:30', 'VEN', 'Level 1, Expo Lower Foyer', idx['ACT004-R1'].abstract + ' Open Sun–Fri.', MIRROR, { code: 'ACT004-R1', type: 'Activity' });
info('replay-shuttle', 're:Play shuttles start', '2026-12-03T18:15', '2026-12-03T18:45', 'ALL', 'From re:Invent hotels (stops in the AWS Events app)', 're:Play shuttles run 6:15–11 PM. Regular conference shuttles stop at 5:45 PM Thursday.', AGENDA, { type: 'Logistics' });
info('fri-end', 'Friday: last sessions & shuttles', '2026-12-04T12:30', '2026-12-04T13:00', 'VEN', 'Venetian & Wynn/Encore only', 'Sessions end at 12:30 PM; limited shuttles end at 1 PM. The airport will be busy; leave extra time.', AGENDA, { type: 'Logistics' });

// ---------- SLOT GROUPS (alternatives). Ordered: first member = original primary ----------
export const GROUPS = {
  'g-mon-am': { label: 'Mon morning · MGM Grand', primary: 'aim401-r', members: ['aim401-r', 'dat416-r'],
    note: 'Same MGM Grand slot. AIM401-R is a 1-hour builders\' session (8:30–9:30 AM); DAT416-R a 2-hour workshop (8–10 AM). Either leaves plenty of time before DVT337-R1 (1:30 PM, MGM).' },
  'g-mon-eve': { label: 'Mon late afternoon / evening', primary: 'aws009', members: ['aws009', 'p-housekube'], star: true,
    note: 'Expo Welcome Reception (4–7 PM, Venetian Expo) overlaps your reserved STG332-R (4–5 PM, MGM): go after STG332-R (MGM → Venetian ≈ 90-min rule, so arrive ~6:30 PM) or skip part of it. Cohere Welcome Speakeasy is registered and stays on the main calendar: 6:00 PM at Rock & Roe in Caesars Palace (end time not published; 8:00 PM is assumed). House of Kube is also registered and stays on the main calendar even though it overlaps the Developer Keynote (7:30–8:45 PM), Datadog Welcome Happy Hour (6–8:30 PM), and the Cohere Speakeasy. House of Kube is off-Strip (the INDUSTRIAL event space); take a rideshare.' },
  'g-tue-eve': { label: 'Tue evening', primary: 'act055-s', members: ['act055-s', 'p-fireworks-tempura', 'act001', 'act056-s', 'act054-s', 'act006', 'act007', 'p-render-mastra'], star: true,
    note: 'All between 5 and 9 PM: pick one. NVIDIA (Delmonico, Venetian/Palazzo) is the main pick. Tokens & Tempura (Fireworks with NVIDIA, 5–8 PM at SUSHISAMBA) is the top alternative; it overlaps Pit Stop, the OpsGuru dinner, and the Coder after party, which stay on the main calendar. Trivia Night with Jeff Barr is at MGM Grand: Venetian ↔ MGM counts 90 min under your rule (incl. 30-min early arrival), so NVIDIA (ends 8 PM) → Trivia (7–9 PM) does not work; choose one. Game Night and D&D are in your hotel (Caesars Palace). Render & Mastra is pending host approval and stays on the main calendar.' },
  'g-wed-pm': { label: 'Wed late afternoon', primary: 'aim416-r1', members: ['aim416-r1', 'aws010'],
    note: 'AIM416-R1 (walk-in, 3:30–5:30 PM, MGM Grand) and Expo Happy Hour (4:30–6 PM, Venetian) clash. AIM416-R1 ends 5:30 PM, AMPED starts 7:00 PM at AREA15: 90 min, exactly your MGM rule, so tight. Happy Hour then AMPED is easier on logistics. CON320-R was dropped (fails the 90-min rule after AIM407-R1).' },
  'g-thu-pm': { label: 'Thu afternoon', primary: 'opn304-r1', members: ['opn304-r1', 'opn307-r1', 'p-redis-arena'],
    note: 'Reserved OPN304-R1 is at the Wynn, same building as your reserved SEC343 (ends 1 PM). OPN307-R1 is at MGM Grand (Wynn → MGM needs 90 min; you would have 120). Redis Agent Arena (Venetian, 4–7 PM) overlaps the reserved workshop and needs host approval (not registered); it stays on the calendar. Leave by ~6 PM for re:Play.' },
  'g-thu-eve': { label: 'Thu evening', primary: 'act066', members: ['act066', 'act017'], star: true,
    note: 'Building Together Reception (6–8 PM; venue unverified: Madame Tussauds (Venetian) vs Tableau (Wynn)) overlaps the start of re:Play (6:30–10:30 PM). re:Play shuttles run 6:15–11 PM, so the reception first, then re:Play, is possible.' },
  'g-wed-eve': { label: 'Wed evening', primary: 'amped', anchor: 'amped', members: ['p-fireworks-afterparty', 'p-cloudflare-after-dark'],
    note: 'AMPED (7:00–10:30 PM, AREA15) is the reserved, locked commitment for this block and is not a member of this swap group; the app never offers swaps that replace it. The Afterparty (Fireworks and Vercel, 7:30–11:30 PM at Allē Lounge on 66) is the top alternative if you change your mind on the day. Cloudflare After Dark (7:00–10:30 PM at Brooklyn Bowl) is registered but ranked below The Afterparty, because Abraham says he likely will not go.' },
};


// User-selected partner events stay on the main calendar, even with conflicts.
const selectedResearch = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/research/selected-parties-2026-11-08.json', 'utf8'));
for (const p of selectedResearch.events) {
  let e = events.find(x => x.rsvp === p.url);
  if (!e) { e = {id: 'selected-' + p.url.split('/').pop(), code: '', alternatives: [], altGroup: null}; events.push(e); }
  const verified = !!p.verified_via;
  const stripe = p.url.includes('stripe.events');
  const loc = typeof p.location === 'object' ? p.location : null;
  Object.assign(e, {host: (p.hosts || []).filter(Boolean).join(', ') || (stripe ? 'Stripe' : p.name), title: p.name, status: 'partner', statusLabel: 'Not registered — awaiting details', registrationStatus: 'Not registered — awaiting details', start_at: p.start_at || null, end_at: p.end_at || null, timezone: p.timezone || 'America/Los_Angeles', sourceCategory: 'partner-party', selectedParty: true, type: 'Partner party', start: p.start_local.slice(0,16), end: p.end_local.slice(0,16), venue: e.venue || (p.url.endsWith('goslojhx') ? 'VEN' : p.url.endsWith('n68xcyez') ? 'CP' : 'OTHER'), room: loc?.address || p.location, address: loc?.full_address || '', rsvp: p.url, rsvpStatus: stripe ? 'Not registered — awaiting details' : verified ? 'Not registered — awaiting details · free; host approval required after submission' : 'Not registered — awaiting details', source: verified ? p.url : p.source, desc: (p.description || '') + '\nNot registered — awaiting details; no RSVP submitted or confirmed. ' + (verified ? 'Host details checked Nov 8, 2026.' : 'Time/location from existing third-party listing ONLY; host page blocked HTTP 403. Verify before attending.'), tags: ['Partner party', 'Not registered — awaiting details', verified ? 'Host details verified Nov 8' : 'Third-party details unverified'], unverified: !verified, picks: true});
}
for (const p of selectedResearch.events.filter(p => p.submission_verified && !p.registered && !/^Registered/i.test(p.registration_status || ''))) {
  const e = events.find(e => e.rsvp === p.url);
  if (e) Object.assign(e, {registrationStatus: p.registration_status, statusLabel: 'Request submitted · pending host approval', rsvpStatus: 'Request submitted · pending host approval', desc: (p.description || '') + '\n' + p.registration_confirmation + '\nNot confirmed: awaiting host approval.', tags: ['Partner party', 'Request submitted', 'Pending host approval'], registrationEvidence: p.registration_evidence});
}
for (const p of selectedResearch.events.filter(p => p.registered || /^Registered/i.test(p.registration_status || ''))) {
  const e = events.find(e => e.rsvp === p.url);
  if (e) Object.assign(e, {registered: true, registrationStatus: p.registration_status, statusLabel: p.registration_status, rsvpStatus: p.registration_status, desc: (p.description || '') + '\n' + (p.registration_confirmation || '') + '\n' + (p.registration_evidence || 'Registered.'), tags: ['Partner party', 'Registered'], registrationEvidence: p.registration_evidence});
}
const dinnerResearch = JSON.parse(fs.readFileSync('/workspace/reinvent-2026/research/opsguru-dinner-2026-11-16.json', 'utf8')).event;
events.push({
  id: dinnerResearch.id, code: '', title: dinnerResearch.name, host: dinnerResearch.host,
  status: 'partner', statusLabel: dinnerResearch.registration_status, registrationStatus: dinnerResearch.registration_status,
  registered: true, selectedParty: true, sourceCategory: 'partner-party', type: 'Partner party',
  start_at: dinnerResearch.start_at, end_at: dinnerResearch.end_at, timezone: dinnerResearch.timezone,
  start: dinnerResearch.start_local.slice(0, 16), end: dinnerResearch.end_local.slice(0, 16),
  venue: 'OTHER', room: dinnerResearch.location.address + ', Level 3 (The Cosmopolitan)',
  address: dinnerResearch.location.full_address,
  mapsQuery: 'Scarpetta, 3708 Las Vegas Blvd S, Las Vegas, NV 89109',
  rsvp: 'https://landing.opsguru.com/opsguru-aws-startup-dinner-26',
  rsvpStatus: dinnerResearch.registration_status, source: 'https://landing.opsguru.com/opsguru-aws-startup-dinner-26',
  desc: 'Private dinner hosted by OpsGuru & AWS. Invite via AWS Startups Canada / boss. Abraham registered using his work email. Keep on the main calendar even though it overlaps AWS re:Invent Pit Stop, re:Invent After Party with Coder & Together AI, and the NVIDIA reception. Those events are not removed.',
  tags: ['Partner party', 'Registered (by Abraham)', 'Private dinner', 'Work event / invite'],
  unverified: false, picks: true, workInvite: true, workLabel: 'Work event / invite'
});

for (const e of events) if (!e.sourceCategory) e.sourceCategory = e.status === 'partner' ? 'partner-party' : 'official-aws';

// finalize
for (const e of events) {
  e.picks = !!e.picks;
  e.tags = e.tags || [];
  if (!e.mapsQuery) e.mapsQuery = [VENUES[e.venue]?.name !== 'Other' ? (e.venue === 'VEN' && /Expo|Hall/.test(e.room||'') ? 'Venetian Expo' : VENUES[e.venue]?.name) : '', e.address].filter(Boolean).join(', ') || e.title;
  if (e.venue === 'VEN' && !/Venetian/.test(e.mapsQuery)) e.mapsQuery = 'The Venetian Resort, ' + e.mapsQuery;
}
for (const [gid, g] of Object.entries(GROUPS)) for (const id of g.members) {
  const e = events.find(x => x.id === id); if (!e) throw new Error('group member missing: ' + id);
  e.altGroup = gid; e.alternatives = g.members.filter(x => x !== id);
}
for (const e of events) { if (!e.alternatives) e.alternatives = []; if (!e.altGroup) e.altGroup = null; }
export const EVENTS = events;
