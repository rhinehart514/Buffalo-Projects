# Events accuracy audit

A check of how often a published event matches its own source page. The first manual pass was 2026-10-19 (`founder/trust/audit-2026-10-19.md`, untracked): 13 of 54 dated events in the next 30 days had an error, 6 of them material.

## Run it

Prefix each command with `mise exec --` so it runs on the pinned Node.

```sh
pnpm events:audit                     # up to 40 events in the next 30 days; prints only
pnpm events:audit --sample=60 --days=14
pnpm events:audit --seed=2026-10-19   # the seed picks the sample; default is today
pnpm events:audit --json --out=/tmp/events-audit.json
```

It is read-only: it prints a Markdown summary and writes a file only with `--out`. It reads `apps/web/src/data/buffalo-events.json`, builds the published snapshot for today, samples dated events with a seeded shuffle, and reads each event's `sourceUrl` one request at a time per host, 1.5 s apart, as `BuffaloProjectsAccuracyAudit/1.0`. `EVENTS_ACCURACY_AUDIT=off` exits without fetching.

## What it checks

Against the schema.org Event data on the source page (Meetup and Luma event pages, Eventbrite, most calendar plugins):

- **removed**: the page answers 404 or 410
- **cancelled-still-listed**: `eventStatus` is `EventCancelled`
- **wrong-date**, **wrong-time**: the local start date or wall-clock start differs
- **wrong-end-date**: the source runs over several days and the listing does not (or ends elsewhere)
- **wrong-venue**: online against in person, or no shared place words. A blank venue where the source names a place is material; a "Venue on Meetup" placeholder or a blank online venue is minor.

Across the whole population, without fetching: likely duplicate pairs (two sources, identical start and end times, and the same street address or one listing's place named in the other's title) and blank venues. The duplicate check is report-only; the refresh merges only exact same-time, same-street (or same host and venue) pairs.

A page with no event data, or none matching the date, is `unverifiable` with the reason; it is never counted as exact. So is an Eventbrite series page, whose one Event spans the whole season (Buffalo Open Coffee Club: 2026-02-17 to 2026-12-15). Pages built from plain text (the Erie County business events page) and the UB calendar's ICS events land here, so the automated rate covers the platforms with structured data and undercounts the rest.

## Refresh-time checks it complements

`pnpm events:refresh` now reads past the calendar exports (`EVENTS_SOURCE_PAGES=off` turns this off):

- each Meetup event page for its venue, keeping "Venue on Meetup" when the page is unreadable or silent;
- each Luma calendar's item list for location type and address;
- every upcoming or recurring hand-curated row's cited page (`src/events/curatedCheck.ts`). A 404/410, a cancelled `eventStatus`, or a healthy Meetup group calendar that no longer lists the row's date hides the row (status `inactive`). A failed read never does. If more than 30% (and more than two) of rows on one host look removed in one run, none are hidden. Date and venue disagreements are flagged, not edited; they appear in `artifacts/events-refresh-report.json` under `curatedChecks` and as `curated-check` cases in `pnpm data:triage`.

Page reads are cached in `apps/web/.cache/event-source-pages.json` for 20 hours and capped at 250 network reads a run. `sourceCheckedAt` is one field with one meaning: the last time a refresh successfully read the event's source. A healthy feed read stamps every record it returns (`src/events/merge.ts`); a curated page re-check stamps the row it read (`src/events/curatedCheck.ts`). A failed read never sets it, and a row kept after a failed read keeps its previous time. The published `checkedAt` prefers it, and event pages show it as "Last checked".
