# Wave-2 playbook — 5:00 PM PDT Oct 6, 2026 (verified live)

## Hard rules
1. Never unreserve until the replacement Reserve succeeds.
2. Trust modal "The session is already full" over Reserve button text.
3. Never hold two same-time seats.
4. Official AWS Events API ReserveSessions closed until Oct 8 (409) — portal UI only today.
5. Do not forge Rainfocus API calls outside the page (needs rfcsrf + session cookies).

## Deep links (one tab each)
Base: https://registration.awsevents.com/flow/awsevents/reinvent2026/event-catalog/page/eventCatalog
- Overview: `?search=&showMyInterest=true`
- Per code: `?search=STG332-R` / `STG332-R1` / `AIM407-R1` / `AIM416-R1` / `OPN309` / `SEC343` / `OPN304-R1` / `AIM401-R` / `DVT337-R1` (+ backups OPN307-R, CON320-R, DAT416-R, OPN304-R, OPN307-R1)
- Optional stack: `?search=CODE&showMyInterest=true`
- Other flags: showMySessions, recommendedForYou, showOnlySeatsAvailable, meetingTimesAvailable
- NO `/session/CODE` detail route (empty shell)
- Search is substring; quoted codes work

## Reserve UX
- Button aria-label includes title, code, day, time — verify before click
- Success → Unreserve a seat; failure → Error modal + Ok
- responseCode 3010 = session expiry (re-login)
- No captcha on reserve path

## Rainfocus (observe only; page fetch with credentials)
- Reserve: POST /flow/common/schedule/add?sessionTimeId=...
- Unreserve: POST /flow/common/schedule/remove?sessionTimeId=...
- Favorite: POST /flow/common/schedule/favorite?...
- Prefix https://registration.awsevents.com/flow/ + workflowApiToken=awsevents.reinvent2026.event-catalog + rfcsrf header

## 4:50 prep
1. Confirm login (Builder ID nnajiabraham@gmail.com)
2. Open favorites overview tab
3. Open one tab per primary (+ backup tabs if room)
4. Scroll Reserve into view; do not click
5. Optional parallel: AWS Events mobile app

## 5:00 click order
0. STG332-R (Mon 4pm) → else STG332-R1 (Wed 10:30) — not both
1. AIM407-R1 → OPN307-R
2. AIM416-R1 → CON320-R
3. OPN309 → defense-in-depth -R
4. SEC343 → non-overlapping Thu Wynn backup
5. OPN304-R1 → OPN304-R / OPN307-R1
6. AIM401-R → DAT416-R
7. DVT337-R1 → DVT337-R if clear

After: reopen favorites overview; list every Unreserve card.

## Timeline (Abraham ops)
- **4:45 PM** — login check routine (warm session / Secure Form if needed)
- **4:50 PM** — open multi-tab deep links; verify aria-labels; no clicks
- **5:00 PM** — race: refresh tabs (prep may be stale), retry through connection errors, keep clicking Reserve until success or confirmed full. Do not give up early.
