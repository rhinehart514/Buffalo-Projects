# Opening night on the Map — verification

October 6, 2026. Branch `feat/map-opening-night`. Status: **prepared, not deployed.**

## What changed

The October 13 opening (6–9 pm, 469 Franklin Street, free) is now a published Buffalo Projects event. Until 6 pm on the 13th, it was reachable only through the nav's flap clock.

- **One record, every surface.** A row in `gtm/local-events-directory.csv`, mirrored in `src/data/buffalo-events.json`, puts the night on the Map, in `/events`, at `/events/buffalo-projects-opening-20261013`, and in the public MCP's event search. Future `events:refresh` runs keep it because the curated CSV is their input.
- **Pinned card** (`src/map/OpeningNightCard.tsx`) above the results on the All, Events, and Places lenses. Not on Jobs, saved-only, or answered searches. It counts down (In N days / Tomorrow / Tonight / Happening now) and disappears at 9 pm Buffalo time on the 13th.
- **Landmark marker.** The event's marker at 469 Franklin carries a "TUE 13 OCT · Opening night" tag, stays visible at every zoom, and yields to the live countdown label on the day.
- **Single-night calendar file** at `/cohorts/october-13/opening-night.ics`, separate from the weekly series file.
- **Opening framing.** The copy invites people to celebrate and meet, with "Nothing to prepare." It does not describe a work session. 469 Franklin appears only as the venue.

## Evidence

| Check | Result |
| --- | --- |
| `pnpm check` (privacy, anti-slop, workspace lint, runtime packages, web lint/types, all typechecks) | exit 0 |
| `vitest run` in `apps/web` | 471 files, 3,140 tests passed |
| New tests | `src/incubator/__tests__/openingNight.test.ts` (phase, countdown, calendar, curated record, Map geometry); three shell tests in `src/map/PublicMapShell.test.tsx` (card, locate, after-close) |
| `pnpm data:changes` | events +1; first-seen ledger advanced |
| Local `next dev`, Playwright at 1440×900 and 390×844 | `/`, `/events`, `/jobs`, phone `/`, locate click: no page errors; `.ics` 200 `text/calendar`; event detail 200 |

## Not established

- Not deployed. Production still lacks the night until this merges and deploys.
- The event's "Continue to host" link is `/cohorts/october-13`. That page leads with "Every Tuesday, come build," not the opening.
- There is no RSVP or attendance count. The card asks for a calendar slot only.
