// Cloudflare Region: Earth (Las Vegas, Dec 1–3, 2026). Separate from the main calendar.
// Facts from https://www.cloudflare.com/events/vegas/ and /register/ (fetched Nov 16, 2026).
// Times are Pacific; December is PST (UTC−8). Do not invent missing details.

export const CF_SOURCES = {
  page: 'https://www.cloudflare.com/events/vegas/',
  register: 'https://www.cloudflare.com/events/vegas/register/',
  checkedOn: '2026-11-16',
  timezone: 'America/Los_Angeles',
  tzNote: 'Cloudflare lists times as Pacific. In December that is PST (UTC−8).',
};

const CAT10 = {
  venue: 'LINQ',
  room: 'Category 10',
  address: 'Category 10, 3555 S Las Vegas Blvd, Las Vegas, NV 89109',
  mapsQuery: 'Category 10, 3555 S Las Vegas Blvd, Las Vegas, NV 89109',
};

function pstUtc(local) {
  const [d, hm] = local.split('T');
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = hm.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, day, hh + 8, mm)).toISOString();
}

function ev(partial) {
  const start = partial.start;
  const end = partial.end;
  const slug = partial.slug || '';
  const register = slug ? CF_SOURCES.register + '?session=' + slug : CF_SOURCES.register;
  const e = {
    host: 'Cloudflare',
    timezone: 'America/Los_Angeles',
    source: CF_SOURCES.page,
    rsvp: register,
    sourceCategory: 'cloudflare',
    type: partial.type,
    status: 'cloudflare',
    statusLabel: partial.statusLabel,
    tags: partial.tags || [],
    unverified: false,
    picks: false,
    gcalInDesc: true,
    start_at: start ? pstUtc(start) : null,
    end_at: end ? pstUtc(end) : null,
    ...CAT10,
    ...partial,
    rsvp: slug ? CF_SOURCES.register + '?session=' + slug : (partial.rsvp || CF_SOURCES.register),
  };
  return e;
}

const WORKSHOP_NOTE = 'Registration required. Workshop space is limited; Cloudflare reviews every registration and emails to confirm. Overlapping workshops cannot be selected together on the form. Bring a laptop; Cloudflare will provide an account if needed.';
const AFTER_DARK_NOTE = 'After Dark was registered Nov 29, 2026 via Luma (confirmation: You\'re In). Capacity was not listed. Brooklyn Bowl is at 3545 S Las Vegas Blvd. The Luma listing runs until 10:30 PM Pacific (Cloudflare\'s event pages previously listed 10:00 PM).';
const WALKIN_NOTE = 'Walk-ins welcome. Nothing to pick on the registration form.';
const ARCH_NOTE = 'Cloudflare lists only this numbered title; no further session abstract was published on the event or registration pages.';

const WORKSHOPS = [
  { day: '2026-12-01', slug: 'dec-1-build-it-deploy-your-own-ai-workspace-with-cloudflare-os', title: 'Build It: Deploy your own AI workspace with Cloudflare OS', start: '11:30', end: '12:30' },
  { day: '2026-12-01', slug: 'dec-1-architecture-workshop-1', title: 'Architecture Workshop 1', start: '11:30', end: '13:00', arch: true },
  { day: '2026-12-01', slug: 'dec-1-build-it-secure-code-execution-with-cloudflare-sandboxes', title: 'Build It: Secure code execution with Cloudflare Sandboxes', start: '12:45', end: '13:45' },
  { day: '2026-12-01', slug: 'dec-1-build-it-build-durable-ai-agents-with-flue-on-cloudflare', title: 'Build It: Build durable AI agents with Flue on Cloudflare', start: '14:00', end: '15:00' },
  { day: '2026-12-01', slug: 'dec-1-architecture-workshop-2', title: 'Architecture Workshop 2', start: '14:00', end: '15:30', arch: true },
  { day: '2026-12-01', slug: 'dec-1-build-it-deploy-to-void-launch-vibe-coded-apps-instantly', title: 'Build It: Deploy to Void: Launch vibe-coded apps instantly', start: '15:15', end: '16:15' },
  { day: '2026-12-02', slug: 'dec-2-build-it-deploy-your-own-ai-workspace-with-cloudflare-os', title: 'Build It: Deploy your own AI workspace with Cloudflare OS', start: '11:30', end: '12:30' },
  { day: '2026-12-02', slug: 'dec-2-architecture-workshop-3', title: 'Architecture Workshop 3', start: '11:30', end: '13:00', arch: true },
  { day: '2026-12-02', slug: 'dec-2-build-it-secure-code-execution-with-cloudflare-sandboxes', title: 'Build It: Secure code execution with Cloudflare Sandboxes', start: '12:45', end: '13:45' },
  { day: '2026-12-02', slug: 'dec-2-build-it-build-durable-ai-agents-with-flue-on-cloudflare', title: 'Build It: Build durable AI agents with Flue on Cloudflare', start: '14:00', end: '15:00' },
  { day: '2026-12-02', slug: 'dec-2-architecture-workshop-4', title: 'Architecture Workshop 4', start: '14:00', end: '15:30', arch: true },
  { day: '2026-12-02', slug: 'dec-2-build-it-deploy-to-void-launch-vibe-coded-apps-instantly', title: 'Build It: Deploy to Void: Launch vibe-coded apps instantly', start: '15:15', end: '16:15' },
];

function buildRaw() {
  const out = [];
  for (const w of WORKSHOPS) {
    const start = w.day + 'T' + w.start;
    const end = w.day + 'T' + w.end;
    const kind = w.arch ? 'Architecture workshop' : 'Build It workshop';
    out.push(ev({
      id: 'cf-' + w.slug,
      slug: w.slug,
      title: w.title,
      type: 'Workshop',
      start, end,
      statusLabel: 'Registration required · limited space',
      registrationRequired: true,
      registrationMode: 'review-and-confirm',
      capacityNote: 'Workshop space is limited. Cloudflare reviews every registration and emails you to confirm. No numeric cap was published.',
      desc: (w.arch ? ARCH_NOTE + ' ' : '') + WORKSHOP_NOTE,
      tags: ['Cloudflare', 'Region: Earth', kind, 'Registration required'],
      track: w.arch ? 'architecture' : 'build-it',
    }));
  }
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03']) {
    const dow = { '2026-12-01': 'Tue', '2026-12-02': 'Wed', '2026-12-03': 'Thu' }[day];
    out.push(ev({
      id: 'cf-expert-bar-' + day,
      title: 'Expert Bar',
      type: 'Walk-in',
      start: day + 'T11:00', end: day + 'T17:00',
      statusLabel: 'Walk-ins welcome',
      registrationRequired: false,
      registrationMode: 'walk-in',
      capacityNote: 'Walk-ins welcome. No capacity was published.',
      flexible: true,
      desc: 'One-on-one conversations with Cloudflare experts. ' + WALKIN_NOTE,
      tags: ['Cloudflare', 'Region: Earth', 'Expert Bar', 'Walk-in', dow],
      track: 'expert-bar',
    }));
    out.push(ev({
      id: 'cf-happy-hour-' + day,
      title: 'Happy Hour',
      type: 'Walk-in',
      start: day + 'T17:00', end: day + 'T19:30',
      statusLabel: 'Walk-ins welcome',
      registrationRequired: false,
      registrationMode: 'walk-in',
      capacityNote: 'Walk-ins welcome. No capacity was published.',
      flexible: true,
      desc: 'Daily happy hour at Category 10. Network with peers over drinks. ' + WALKIN_NOTE,
      tags: ['Cloudflare', 'Region: Earth', 'Happy Hour', 'Walk-in', dow],
      track: 'happy-hour',
    }));
  }
  out.push(ev({
    id: 'cf-dec-2-after-dark',
    title: 'After Dark',
    type: 'Social',
    start: '2026-12-02T19:00', end: '2026-12-02T22:30',
    venue: 'LINQ',
    room: 'Brooklyn Bowl',
    address: 'Brooklyn Bowl, 3545 S Las Vegas Blvd, Las Vegas, NV 89109',
    mapsQuery: 'Brooklyn Bowl, 3545 S Las Vegas Blvd, Las Vegas, NV 89109',
    rsvp: 'https://luma.com/1g0gnk5e',
    statusLabel: 'Registered Nov 29 (Luma)',
    registrationRequired: true,
    registrationMode: 'review-and-confirm',
    capacityNote: 'Registered Nov 29, 2026 via Luma. Capacity was not listed.',
    desc: AFTER_DARK_NOTE + ' Luma lists live performances by Steve Aoki and the Spazmatics, bowling, food, and an open bar. Doors 7:00 PM, until 10:30 PM Pacific. On the trip calendar this is a low-ranked Wednesday-evening alternative to AMPED, which stays reserved and locked.',
    tags: ['Cloudflare', 'Region: Earth', 'After Dark', 'Registered'],
    track: 'after-dark',
  }));
  out.push({
    id: 'cf-meetings',
    title: 'Meetings with Cloudflare',
    host: 'Cloudflare',
    type: 'Meeting',
    status: 'cloudflare',
    statusLabel: 'Request in the registration form',
    start: null, end: null, start_at: null, end_at: null,
    allDay: false, untimed: true,
    ...CAT10, room: 'Category 10, or with executives at re:Invent (exact place TBD)',
    timezone: 'America/Los_Angeles',
    source: CF_SOURCES.page, rsvp: CF_SOURCES.register,
    sourceCategory: 'cloudflare',
    registrationRequired: true,
    registrationMode: 'request-meeting',
    capacityNote: 'Request a meeting in the registration form. Cloudflare emails to confirm the exact time. Specific time windows were not visible on the static registration page (the form only showed Yes/No for booking a meeting).',
    desc: 'Bring your use case to an architecture deep dive with Cloudflare experts, or meet Cloudflare executives at re:Invent. Pick a window that suits you (windows themselves were not listed in the static HTML), and Cloudflare will email to confirm the exact time.',
    tags: ['Cloudflare', 'Region: Earth', 'Meetings', 'Time TBD'],
    track: 'meetings',
    unverified: false,
  });
  out.push({
    id: 'cf-wellness-zone',
    title: 'Wellness Zone',
    host: 'Cloudflare',
    type: 'Activity',
    status: 'cloudflare',
    statusLabel: 'Hours not listed',
    start: null, end: null, start_at: null, end_at: null,
    untimed: true,
    ...CAT10,
    timezone: 'America/Los_Angeles',
    source: CF_SOURCES.page, rsvp: CF_SOURCES.register,
    sourceCategory: 'cloudflare',
    registrationRequired: null,
    registrationMode: 'unknown',
    capacityNote: 'Hours, registration rules, and capacity were not listed on Cloudflare’s event pages.',
    desc: 'Cloudflare describes a Wellness Zone at the Category 10 site with healthy snacks, massages, and quiet rest areas. No schedule was published.',
    tags: ['Cloudflare', 'Region: Earth', 'Wellness Zone', 'Hours unknown'],
    track: 'wellness',
    unverified: false,
  });
  return out;
}

const HARD_IDS = new Set(['dvt337-r1', 'stg332-r', 'opn309', 'aim407-r1', 'sec343', 'aim401-r', 'opn304-r1', 'amped', 'p-opsguru-dinner']);
const PENDING_IDS = new Set(['p-render-mastra']);

function groupsFrom(events, parties) {
  // Optional clashes are only events already on Abraham's calendar (or selected parties),
  // not the entire conferenceparties.com catalog.
  const hardListed = events.filter(e => HARD_IDS.has(e.id));
  const pending = events.filter(e => PENDING_IDS.has(e.id) || e.registrationStatus === 'Pending Approval');
  const seen = new Set([...HARD_IDS, ...PENDING_IDS]);
  const optional = [];
  function addOpt(e) {
    if (!e || !e.start || e.allDay || seen.has(e.id) || e.registered) return;
    seen.add(e.id);
    optional.push(e);
  }
  for (const e of events) {
    if (e.selectedParty && !e.registered && e.registrationStatus !== 'Pending Approval') addOpt(e);
    else if ((e.status === 'partner' || e.status === 'social') && !HARD_IDS.has(e.id) && !PENDING_IDS.has(e.id)) addOpt(e);
  }
  if (Array.isArray(parties)) {
    const byId = Object.fromEntries(events.map(e => [e.id, e]));
    for (const p of parties) {
      const calId = p.calId || p.id;
      if (p.calId && byId[p.calId]) addOpt(byId[p.calId]);
    }
  }
  return { hard: hardListed, pending, optional };
}

const VERDICT_RANK = { fits: 0, tight: 1, 'clash-optional': 2, 'clash-hard': 3 };

export function buildCloudflare(EVENTS, PARTIES, RI) {
  const raw = buildRaw();
  const groups = groupsFrom(EVENTS, PARTIES);
  const events = raw.map(e => {
    const c = { ...e };
    if (!c.start || !c.end) {
      c.fit = { verdict: 'unknown', label: 'Time not listed', reason: 'No start/end time was published, so availability cannot be scored.', clashes: { hard: [], pending: [], optional: [] }, travel: [], windows: [] };
      c.fitLabel = c.fit.label; c.fitReason = c.fit.reason; c.fitVerdict = c.fit.verdict;
      return c;
    }
    c.fit = RI.fitAgainst(c, groups);
    c.fitLabel = c.fit.label;
    c.fitReason = c.fit.reason;
    c.fitVerdict = c.fit.verdict;
    return c;
  });
  events.sort((a, b) => {
    const ra = VERDICT_RANK[a.fitVerdict] ?? 9, rb = VERDICT_RANK[b.fitVerdict] ?? 9;
    if (ra !== rb) return ra - rb;
    return (a.start || 'z').localeCompare(b.start || 'z') || (a.title || '').localeCompare(b.title || '');
  });
  return {
    meta: {
      name: 'Region: Earth · Cloudflare in Las Vegas',
      when: 'Dec 1–3, 2026',
      where: 'Category 10, 3555 S Las Vegas Blvd, Las Vegas, NV 89109 (everything except After Dark). After Dark is at Brooklyn Bowl, 3545 S Las Vegas Blvd, Wed Dec 2, 7:00–10:30 PM Pacific.',
      times: CF_SOURCES.tzNote,
      register: CF_SOURCES.register,
      page: CF_SOURCES.page,
      checkedOn: CF_SOURCES.checkedOn,
      note: 'Workshops and most of these events are listed here only and are not on the main calendar or in reinvent-2026-all.ics. After Dark was registered Nov 29 via Luma (You\'re In) and also appears on the trip calendar as a low-ranked Wednesday-evening alternative to AMPED; AMPED stays reserved and locked. Workshops still need registration (limited workshop space; Cloudflare emails to confirm). The Expert Bar and happy hours take walk-ins. Meetings can be requested on the same form; exact times are confirmed by email.',
    },
    groups: {
      hard: groups.hard.map(e => e.id),
      pending: groups.pending.map(e => e.id),
      optionalCount: groups.optional.length,
    },
    events,
  };
}
