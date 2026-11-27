import fs from 'node:fs';
import { EVENTS, GROUPS } from './data-build.mjs';
import { buildParties } from './parties.mjs';
import { buildCloudflare } from './cloudflare.mjs';
import { GUIDE, SOURCES } from './guide.mjs';
const PARTIES = buildParties(EVENTS);
const D = '/workspace/reinvent-2026/app';
const require_ = (await import('node:module')).createRequire(import.meta.url);
const RI = require_('./lib.js');
const CLOUDFLARE = buildCloudflare(EVENTS, PARTIES, RI);
const lib = fs.readFileSync(D + '/src/lib.js', 'utf8');
const app = fs.readFileSync(D + '/src/app.js', 'utf8');
const css = fs.readFileSync(D + '/src/app.css', 'utf8');
const P = (d) => `<symbol id="i-${d[0]}" viewBox="0 0 24 24">${d[1]}</symbol>`;
const sprite = '<svg width="0" height="0" style="position:absolute" aria-hidden="true">' + [
  ['check', '<path d="M20 6 9 17l-5-5"/>'], ['cal', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>'],
  ['walk', '<circle cx="13" cy="4" r="2"/><path d="m9 21 3-7 3 3v4M7 12l3-4 4 1 2 4M10 8l-1 5"/>'], ['heart', '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>'],
  ['moon', '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'], ['ticket', '<path d="M3 8a2 2 0 0 0 0 4v0a2 2 0 0 1 0 4v2h18v-2a2 2 0 0 1 0-4 2 2 0 0 0 0-4V6H3z"/><path d="M13 6v12" stroke-dasharray="2 2"/>'],
  ['info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'], ['x', '<path d="M18 6 6 18M6 6l12 12"/>'], ['star', '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>'],
  ['warn', '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17v.5"/>'],
  ['pin', '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>'], ['left', '<path d="m15 18-6-6 6-6"/>'], ['right', '<path d="m9 18 6-6-6-6"/>'],
  ['down', '<path d="M12 3v12m0 0 5-5m-5 5-5-5M4 21h16"/>'], ['up', '<path d="M12 21V9m0 0 5 5m-5-5-5 5M4 3h16"/>'], ['ext', '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>'],
  ['print', '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z"/>'], ['list', '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>'],
  ['grid', '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M3 10h18M9 4v17M15 4v17"/>'], ['day', '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M4 10h16M9 14h6"/>'],
  ['book', '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5V21h16"/>'], ['sun', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  ['plus', '<path d="M12 5v14M5 12h14"/>'], ['filter', '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>'],
  ['cloud', '<path d="M18 18H7a4 4 0 0 1 0-8 5.5 5.5 0 0 1 10.2-1.6A3.5 3.5 0 0 1 18 18z"/>'],
].map(P).join('') + '</svg>';
const icon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#F6BF26"/><text x="32" y="42" font-family="Arial,sans-serif" font-size="24" font-weight="700" text-anchor="middle" fill="#1f1f1f">rI26</text></svg>');
const manifest = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify({ name: 'AWS re:Invent 2026 · Abraham', short_name: 're:Invent 26', start_url: '.', display: 'standalone', background_color: '#f7f6f2', theme_color: '#F6BF26', icons: [{ src: icon, sizes: 'any', type: 'image/svg+xml' }] }));
const safeJSON = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const html = `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>AWS re:Invent 2026 · Abraham's trip calendar</title>
<meta name="description" content="Offline trip calendar for AWS re:Invent 2026 (Las Vegas, Nov 29 – Dec 4).">
<meta name="theme-color" content="#F6BF26">
<meta name="color-scheme" content="light dark">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="re:Invent 26">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; manifest-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
<link rel="icon" href="${icon}">
<link rel="apple-touch-icon" href="${icon}">
<link rel="manifest" href="${manifest}">
<style>${css}</style>
</head>
<body>
${sprite}
<a href="#main" class="sr">Skip to calendar</a>
<header class="top">
  <div class="bar">
    <div class="brand"><span class="logo" aria-hidden="true">rI</span><span>AWS re:Invent 2026<small>Abraham · Las Vegas · times PST</small></span></div>
    <nav class="views" aria-label="Views">
      <button type="button" data-view="day">${'<svg class="i" aria-hidden="true"><use href="#i-day"/></svg>'}<span>Day</span></button>
      <button type="button" data-view="week">${'<svg class="i" aria-hidden="true"><use href="#i-grid"/></svg>'}<span>Week</span></button>
      <button type="button" data-view="agenda">${'<svg class="i" aria-hidden="true"><use href="#i-list"/></svg>'}<span>Agenda</span></button>
      <button type="button" data-view="parties">${'<svg class="i" aria-hidden="true"><use href="#i-ticket"/></svg>'}<span>Parties</span></button>
      <button type="button" data-view="cloudflare">${'<svg class="i" aria-hidden="true"><use href="#i-cloud"/></svg>'}<span class="hide-d">CF</span><span class="hide-m">Cloudflare</span></button>
      <button type="button" data-view="guide">${'<svg class="i" aria-hidden="true"><use href="#i-book"/></svg>'}<span>Guide</span></button>
    </nav>
    <button type="button" class="btn ghost" id="addBtn" aria-label="Add my event" title="Add my event"><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></button>
    <button type="button" class="btn ghost" id="themeBtn" aria-label="Theme"><svg class="i" aria-hidden="true"><use href="#i-sun"/></svg></button>
    <button type="button" class="btn primary" id="exportBtn"><svg class="i" aria-hidden="true"><use href="#i-down"/></svg><span class="hide-m">Export</span><span class="sr">Export calendar</span></button>
  </div>
  <div class="daystrip">
    <button type="button" class="btn sm" id="todayBtn">Today</button>
    <div class="days" id="days" role="group" aria-label="Trip days"></div>
  </div>
  <div id="filtersWrap">
    <details class="filters"><summary><svg class="i" aria-hidden="true"><use href="#i-filter"/></svg> Filters <span id="fcount"></span></summary><div id="fbody"></div></details>
    <div class="search"><label for="q" class="sr">Search</label><input id="q" type="search" placeholder="Search title, code, venue, room…" autocomplete="off"></div>
  </div>
</header>
<main id="main" tabindex="-1"></main>
<div id="scrim" class="scrim"></div>
<div id="sheet" class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheetTitle" tabindex="-1"></div>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
<div id="print"></div>
<script>window.__EVENTS__=${safeJSON(EVENTS)};window.__GUIDE__=${safeJSON(GUIDE)};window.__SOURCES__=${safeJSON(SOURCES)};window.__GROUPS__=${safeJSON(GROUPS)};window.__PARTIES__=${safeJSON(PARTIES)};window.__BUILT__="2026-11-16";window.__CLOUDFLARE__=${safeJSON(CLOUDFLARE)};</script>
<script>${lib}</script>
<script>${app}</script>
</body>
</html>
`;
fs.writeFileSync(D + '/index.html', html);
fs.writeFileSync(D + '/data.json', JSON.stringify(EVENTS, null, 1));
const PL = RI.plan(EVENTS, GROUPS, {}, {});
const DT = { alarms: [30, 10], dtstamp: '20261102T180000Z' };
const ics = RI.buildICS(PL.filter(e => e.status !== 'info' && e._role !== 'alt'), DT);
fs.writeFileSync(D + '/reinvent-2026-all.ics', ics);
const icsAlt = RI.buildICS(PL.filter(e => e.status !== 'info'), DT);
fs.writeFileSync(D + '/reinvent-2026-with-alternatives.ics', icsAlt);
fs.writeFileSync(D + '/parties.json', JSON.stringify(PARTIES, null, 1));
const cfTimed = CLOUDFLARE.events.filter(e => e.start && e.end);
const cfIcs = RI.buildICS(cfTimed, {
  alarms: [30, 10],
  dtstamp: '20261116T230000Z',
  calName: 'Cloudflare Region: Earth · re:Invent 2026',
  calDesc: "Cloudflare Region: Earth events in Las Vegas during re:Invent week (Dec 1–3, 2026). Separate from Abraham's main re:Invent calendar. Times are Pacific (PST). Each event description includes a Google Calendar quick-add link (ctz=America/Los_Angeles).",
  colorName: 'orange',
  colorHex: '#EB5729',
});
fs.writeFileSync(D + '/reinvent-2026-cloudflare.ics', cfIcs);
fs.writeFileSync(D + '/cloudflare.json', JSON.stringify(CLOUDFLARE, null, 1));
console.log('index.html', html.length, 'bytes; ics', ics.length, 'bytes; events', EVENTS.length, 'parties', PARTIES.length, 'groups', Object.keys(GROUPS).length, 'cloudflare', CLOUDFLARE.events.length, 'cf-ics', cfIcs.length);
