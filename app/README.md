# AWS re:Invent 2026: Abraham's trip calendar (offline, Android-first)

`index.html` is one self-contained file (about 290 KB) holding the calendar, data, styles and code. It has no CDN, no web fonts and no tracking, and it makes no network calls; a Content-Security-Policy sets `connect-src 'none'`. The only network activity comes from links you tap (Maps, Google Calendar, RSVP pages, sources). It covers **Sun Nov 29 – Fri Dec 4, 2026**. All times are **PST (Las Vegas = Vancouver time)**.

| File | What |
|---|---|
| `index.html` | The app: Day / Week / Agenda / Parties / Guide |
| `reinvent-2026-all.ics` | **Your plan: 35 events.** Main picks only, with no alternatives and no Info layer. Reminders at 30 and 10 min |
| `reinvent-2026-with-alternatives.ics` | 47 events: the plan plus 12 alternatives, added as `TENTATIVE`, free/busy "free", no reminders, and `[alternative]` or `[still reserved, not main pick]` in the title |
| `parties.json` | 145 parties and socials (data behind the Parties tab) |
| `data.json` | 67 calendar events, plus slot groups |
| `src/` | Build sources: `data-build.mjs` (events and `GROUPS`), `parties.mjs`, `guide.mjs`, `lib.js` (plan, ICS, Google links, travel and conflicts), `app.js`, `app.css`, `build.mjs` |
| `tests/test.mjs` | Self-tests: ICS RFC 5545, data rules, contrast, and headless-Chrome UI (1321 checks). Run with `node --experimental-websocket tests/test.mjs` |
| `shots/` | Screenshots (390 px mobile and 1440 px desktop) |

Rebuild after editing the data with `node src/build.mjs`.

## Opening it on your Android phone
- **Chrome on Android:** save `index.html` to the phone (Downloads, Drive, or USB), then open it with **Chrome**. Some file managers open HTML in a basic viewer; if the page stays blank, choose *Open with → Chrome*. Once open it works offline. Use ⋮ → *Add to Home screen* for a shortcut. A local-file shortcut may not behave on every Android version (unverified).
- **Or host it** at a private https URL (for example a private S3 bucket with a pre-signed URL) and open that in Chrome. A hosted copy is also what the *Subscribe* option needs; see below.
- **Laptop:** double-click the file.
- **Saved on this device only (localStorage):** statuses, notes, main-event swaps, alternatives, party "I RSVP'd" ticks, quick-add marks, custom events and checklist ticks. They don't sync between devices. Use **Export → Backup JSON** and **Import** to move them.

## Getting events into Google Calendar (Android)
Google Calendar for Android **cannot import an `.ics` file itself**. You have three routes:

### 1. Bulk: import once on the Google Calendar website (recommended)
1. Open **calendar.google.com**. On a computer this is easiest. On the phone, use Chrome ⋮ → **Desktop site**; that usually works but is unverified.
2. Next to **Other calendars**, tap **+** → **Create new calendar**. Name it **AWS re:Invent 2026** and create it.
3. Go to **Settings → Import & export → Import**. Pick `reinvent-2026-all.ics` (or a file exported from the app). Under *Add to calendar*, choose **AWS re:Invent 2026**, then tap **Import**.
4. Hover over or open the new calendar → colour → **Banana**.
5. In the **Google Calendar Android app**, open ☰ → Settings → your account → **AWS re:Invent 2026**, and make sure **Sync** is on and the calendar is ticked in the side menu. Events appear after the next sync.
6. To start over, delete that one calendar. Nothing else is touched.

### 2. One tap per event: "Add to Google Calendar"
- Every detail sheet has a prominent **Add to Google Calendar** button. It opens Google's pre-filled "new event" page (a `render?action=TEMPLATE` link) with title, Los Angeles time (`ctz=America/Los_Angeles`), place, code, link and notes. Tap **Save** there. The longest link is about 1.6k characters.
- **Export → Quick add** lists your plan by day, with an **Add** button on each event. **Add next** marks the previous event done and opens the next one. You can also step through just one day. Marks are stored on the device and don't check what Google actually saved.
- Limits:
  - Google adds **one event per link**; no link bulk-adds events.
  - A template link **cannot choose the calendar**, so events go to your **default** calendar unless you pick *AWS re:Invent 2026* in the editor before saving.
  - On Android the link may open in Chrome or in the Calendar app, depending on your settings (unverified).
- **Per-event `.ics`** (detail sheet → .ics): Android may offer to open it with Google Calendar (unverified). If it doesn't, use route 1 or 2.

### 3. Optional: subscribe (only if you host the .ics)
**Export → Subscribe link:** paste the https URL of a hosted `.ics`. The app builds `https://calendar.google.com/calendar/r?cid=webcal://…`. Google refreshes subscribed calendars slowly (often hours or more), and you can't edit those events. Unverified for pre-signed URLs, which also expire.

### Fallback
**Export → Copy list** copies a plain-text list of your plan with times, venues and Google links, so you can paste it into a note or chat to yourself.

Caveats for imports:
- Google ignores per-event colours; events take their calendar's colour, which is why you use a dedicated Banana calendar.
- Re-importing the same file into the same calendar may create duplicates. Import into a fresh calendar instead.
- Google may apply the calendar's default notifications instead of the reminders in the file.
- The file includes `COLOR:banana` (not a CSS3 name, so strict clients ignore it) and `X-APPLE-CALENDAR-COLOR:#F6BF26`.

## Main event and alternatives
- **Slot groups:** each time slot has one **main** event and an ordered list of **alternatives**. Every event carries `altGroup` and `alternatives`, and the relationship is symmetric.

  | Slot | Main | Alternatives |
  |---|---|---|
  | Mon morning | AIM401-R | DAT416-R |
  | Mon evening | AWS009 Expo Welcome Reception | House of Kube |
  | Tue evening | ACT055-S NVIDIA (Delmonico) | ACT001 Trivia with Jeff Barr\*, ACT056-S AMD, ACT054-S CodeRabbit, ACT006 Game Night, ACT007 D&D, Render & Mastra |
  | Wed afternoon | AIM416-R1 | AWS010 Expo Happy Hour\*\* |
  | Thu afternoon | OPN304-R1 | OPN307-R1, Redis Agent Arena |
  | Thu evening | ACT066 re:Play | ACT017 Building Together Reception |

  \* Trivia is at MGM: Venetian → MGM needs 90 min, so NVIDIA (ends 8 PM) and Trivia (7–9 PM) don't combine. Choose one.
  \*\* The Expo Happy Hour (Venetian) → AMPED leg is 60 / 60 min, which works. AIM416-R1 (MGM) → AMPED is 90 / 90, which is tight.
- **Detail sheet → Alternatives:** compact cards showing time, venue, a travel or clash note from your other plans, and status. Tap a card for its full detail; **‹ Back** returns you.
  - **Find alternatives** lists other events overlapping the slot that don't clash with reserved seats.
  - **+ Add alternative** lets you pick from all events.
  - Unrelated clashes get nearest-slot suggestions.
- **Make this my main event:** swaps the main pick within the group.
  - The new main gets full style on the grid. The old one becomes a ghost, hidden unless you turn on **⇄ Show alternatives on grid**.
  - Comes with **Undo**. **Revert to original pick** is in each group, or reset them all from Export → Backup.
  - Conflicts and travel chips recompute from the current mains.
- **Reserved seats:** if you swap away from a reserved session, the app warns you first. **The seat stays reserved in the AWS portal**; the app never unreserves anything. The session stays on the grid, striped, as **"Still reserved"**.
- **AMPED (Wed 7–10:30 PM) is fixed.** It is never a swap target or swappable. Other Wed-evening items are shown as info-only clashes.
- **Exports** use main picks only. Tick **Include alternatives as tentative** to add alternatives (TENTATIVE / free / no reminders); `reinvent-2026-with-alternatives.ics` is that version pre-built.

## Parties tab
- **145 items:** every partner party from conferenceparties.com (pulled Nov 2, 2026), plus the earlier research and official AWS socials. They are grouped by day.
- **Each card shows:**
  - Time, host, venue with a Maps link, and the RSVP link
  - Registration type: open, approval, invite only, waitlist, full, or unknown
  - Source
  - **Confirmed** (checked on the host page) or **third-party listing**
  - Fit (●●● / ●●○ / ●○○) with a one-line reason
  - A ⚠ clash flag against your plan
  - ★ on recommended picks: Expo Welcome Reception, House of Kube, AWS re:Invent Pit Stop, NVIDIA, Future of Software Engineering, Redis Agent Arena, re:Play
- **Filters:** day, **Show only open registration**, hide clashes, I RSVP'd, fit, and search.
- **Buttons:** **+ Add to my calendar** (local only), **Make my pick**, **Set as alternative of…**, and **I RSVP'd**. "I RSVP'd" is a local tick you set yourself.
- **Nothing is ever marked registered by the app.** RSVP pages are forms in your name, and the app never submits them.
- Registration counts: approval 112, open 3, waitlist 5, full 2, invite 7, not stated 16.

## Wishlist cleanup (Nov 2)
Repeats and alternates of things you already have, and anything that clashes with reserved seats or planned keynotes, were removed.
- **Kept:**
  - The reserved sessions (DVT337-R1, STG332-R, OPN309, AIM401-R, AIM407-R1, SEC343, OPN304-R1), plus AMPED and the hotel
  - Walk-ins AIM416-R1 and AIM2227
  - Alternates DAT416-R (for AIM401-R) and OPN307-R1 (for OPN304-R1)
  - Friday Dec 4 favorited walk-ins (not reserved): IND345 and DAT438-R1 on the main calendar; INV508-R1, AIM362-R1, and the other eight favorited Friday sessions in the alternatives export
  - One wishlist item, **IND329-R** (Thu 8:30–10:30, Wynn). It is in the same building as your reserved SEC343 at noon and clashes with nothing; you're skipping the Thu keynote.
- **Dropped:** GHJ308-S-R1, GHJ315, AIM405, AIM386-S, AIM440, AIM378, AIM289-S, IND329-R1, IND375, IND352-R, AIM429-R, SVS333-R, SVS333-R1, STG332-R1, CON320-R, CON320-R1, DAT416-R1, OPN304-R, OPN307-R, OPN307 (base), AIM401-R1, and AIM416-R (the base, not R1). These were repeats, overlaps with reserved or planned events, or gaps too short under the travel rules.

## What's in it
- **Views:**
  - Day: the phone default, opening on Mon Nov 30.
  - Week: the desktop default.
  - Agenda: printable.
  - Parties.
  - Guide: first-timer checklists.
- **Navigation:** swipe, ← / → keys, Today, and a day strip. A now-line shows during the trip.
- **Timeline:** overlapping events sit in lanes. In dense clusters, committed items, picks, walk-ins and then alternatives keep their lanes, and the rest collapse into **"+N more"**.
- **Conflicts:** marked ⚠. Travel chips show the gap against the time needed.
- **Travel rules** (each includes a 30-min early arrival):
  - 45 min within one property
  - 75 min between Caesars Palace, Caesars Forum, Venetian and Wynn/Encore
  - 90 min for anything involving MGM Grand
  - **Off-campus (AREA15, Allegiant, etc.): estimated 60 min.** That's rideshare of about 15–25 min plus the 30-min early arrival. It was 90 min before and is labelled as an estimate.
- **Filters:** status, day, venue, type, search, and show alternatives. Info and Skipped are hidden by default.
- **Detail sheet:** every field, Maps and Directions, a local **My status** setting with notes, the source, alternatives, conflict and travel notes, Add to Google Calendar, and `.ics`.
- **Add event:** your own events, stored locally.

## Status legend (shape, not colour)
Banana **#F6BF26** is the identity colour of this calendar, with text #1f1f1f on it (9.7:1 contrast). Your Google Calendar already uses green, red/orange, purple, blueberry and peacock. To avoid clashing with those, statuses are told apart by **fill, outline, pattern and icon** rather than by extra colours:

| Status | Look | Icon |
|---|---|---|
| Reserved (portal reservation / confirmed invite / hotel) | Solid banana + black left bar | ✓ |
| Planned (no reservation): keynotes | Light banana tint, solid outline | calendar |
| Walk-in target (+ alternatives) | Diagonal hatch, dashed outline | walker |
| Wishlist (favourites; **not reserved**) | Pale fill, dotted outline | ♡ |
| Evening / social (official AWS; not registered) | Thick banana left bar | moon |
| Partner party (**RSVP needed**; never registered by this app) | Double left bar | ticket |
| Info / tip | Neutral grey | ⓘ |
| Skipped | Struck through, faded | — |
| Your pick | ★ | |
| Alternative (when shown) | Ghosted / faded | ⇄ |
| Still reserved (swapped away; seat kept) | Striped, outlined | R✓ |

In the `.ics`:
- `SUMMARY` gets ✓ (reserved) or ★ (pick) at the start, and `[walk-in]`, `[wishlist]`, `[RSVP needed]` / `[I RSVP'd]`, `[alternative]` or `[still reserved, not main pick]` at the end.
- `STATUS` is `CONFIRMED` for reserved and planned events and `TENTATIVE` for everything else.
- Wishlist, social and partner events use `TRANSP:TRANSPARENT`, so they don't block your free/busy.

## Important rules (read before acting)
- **AMPED (Wed Dec 2, 7:00–10:30 PM, AREA15 Zone 1, 3215 S Rancho Dr)** is a confirmed invitation from your boss. It is confidential and non-transferable. Nothing in this app changes or cancels it, and it can't be swapped away. **Don't deregister.** The app can't see whether the invitation is accepted in the portal; check that in the AWS Events portal or invite email.
- **Reserved sessions:** arrive **10+ minutes early** or your seat is released to the walk-up line.
- **Not registered:** wishlist items are favourites, not reservations. Official socials and partner parties are **not** registered. The RSVP links open forms in your name. This app never submits anything.
- **Hotel:** Caesars Palace check-in on Sun Nov 29 is an all-day marker with status "Modified". It has no invented check-in time or confirmation number.

## Data sources & verification
- Sessions come from a public mirror of the session catalog (stephenford.org/reinvent-2026-finder), captured Nov 2, 2026, plus aws.amazon.com/events/reinvent (agenda, FAQ). Partner parties come from organizer pages, Luma and conferenceparties.com. Each event links its source.
- **Verify in the AWS Events app.** Rooms and times can change, and new sessions drop after keynotes.
- **Unverified / flagged in the app:**
  - ACT017 venue: Madame Tussauds (Venetian) per the catalog, but another listing says Tableau (Wynn).
  - Invite-only or unconfirmed partner events: Datadog Welcome Happy Hour, Datadog agents breakfast, Datadog Off Leash, ClickHouse, Cognition (Zero Bond), 1Password Agents After Dark, Redis Agent Arena, Elastic pre:Play.
  - re:Play is at **Allegiant Stadium**. One aggregator still shows the stale "Festival Grounds".
  - The AWS agenda labels times "PDT", but the event runs on PST (UTC−8).
  - Guide items marked ⚠ (resort fee, roaming prices, airport doors, monorail hours, etc.).
