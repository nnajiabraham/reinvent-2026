# re:Invent 2026: Abraham's calendar and offline app

- `app/index.html` is the offline app. Open it in any browser; it works with no network.
- `app/reinvent-2026-all.ics` is the main calendar. Import it in Google Calendar on the web: Settings, then Import & export.
- `app/reinvent-2026-with-alternatives.ics` is the main calendar plus alternatives for clashing events.
- `app/reinvent-2026-cloudflare.ics` holds Cloudflare's Region: Earth events, kept separate from the main calendar.
- `app/src/` contains the build scripts (`node app/src/build.mjs`), and `app/tests/` holds the tests (`node app/tests/test.mjs`).
- `research/` holds the source notes on sessions, parties and events.
- `app-before-*` folders are snapshots taken before major changes.

All times are Pacific (PST, UTC-8).
