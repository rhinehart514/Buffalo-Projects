# Entry: saved-search alerts and search demand

Branch `feat/alerts-demand`. It builds on Entry 7 (typed diffs and the first-seen ledger) and Entry 8 (search on Jev). Both features reuse Map search's own interpretation and ranking. Neither writes a sentence with a model.

## Part 1: saved-search alerts

**Problem.** Entry 7 left two things half-built. The typed diff could say what was new, but only a visitor who came back to `/new-this-week` would see it. Saved-event alerts (`moved`, `venue-changed`, `cancelled`, `withdrawn`) were computed on every refresh and then written to an artifact nobody read.

**Storage.** Firestore stays server-owned (`allow read, write: if false`). Browsers go through `/api/alerts`.

- `builders/{uid}/savedSearches/{id}` holds the query, the intent search interpreted, `mode` (`jev` or `local`), the layers (jobs, events), and `createdAt`. There is a limit of 10 per person.
- `builders/{uid}/privateContext/alerts` holds `frequency` (daily, weekly, off), `savedEventAlerts`, and `checkedThrough`.
- No preferences document means no email. Saving a search is the opt-in to a daily digest, and it never overrides a choice already made. Saved-event alerts stay off until the person turns them on.
- `SavedSearchIntentSchema` `satisfies z.ZodType<PublicSearchIntent>`, so a field added to search's intent fails tsc until the stored contract follows.

**Interpretation is search's own.** Saving calls `interpretPublicSearchQuery` and charges the viewer's daily search budget (`uid:<uid>`). If Jev is unavailable when someone saves, the parser's reading is stored as `local`, and the next digest run re-reads it with Jev and saves the upgrade.

**What counts as new.** The digest doesn't read one day's diff. It reads the first-seen ledger, which is every diff folded together:

- A search counts records with `firstSeenAt` after the latest of three times: when the search was saved, `checkedThrough`, and 14 days ago.
- `checkedThrough` is ledger time (a snapshot's `generatedAt`), not wall-clock time, so it compares directly with `firstSeenAt`. Switching from daily to weekly never resends old matches, and a weekly subscriber is due once 6.5 days of ledger time have passed.
- `newMapItems` renders the map from only the new records. An employer carries just its new openings, so any match is new by construction.

**Filter, then judge.**

1. The stored intent runs through `rankPublicMapItems` (precise), plus broad recall for the judge. These are the same functions search uses.
2. `rerankPublicSearchMatches`, reused unchanged, judges every candidate in one Jev call per saved search.
3. Only an accepted verdict reaches an inbox: relevance at or above `RERANK.relevance.accept` (0.6). Search still shows partial fits (0.25 to 0.6). Email doesn't, because an email interrupts someone.
4. Without a key, or if the call fails, the precise typed matches are sent alone, and the report marks them `judged: false`.

**Sending.** `deliverDigests` sends one email per person and uses the existing nodemailer transport through a one-method `Mailer`.

- All copy is fixed. Record fields (titles, employers, dates, venues) are escaped and never rewritten. The saved-event changes have their own fixed sentences: "Moved from X to Y.", "Cancelled by its host."
- Each email has a `List-Unsubscribe` header with a one-click POST (RFC 8058). The GET page only asks, because email scanners open GET links. Tokens are an HMAC of the uid with `UNSUBSCRIBE_SECRET`. They never expire and carry no address.
- Only verified Firebase Auth addresses are mailed, so nobody can subscribe someone else.
- A failed send leaves that person's window open, and the next run retries it.
- `--dry-run` renders every email into `artifacts/alerts-digest.json` and changes nothing. Addresses are masked (`h***@example.com`) in every report, and a real run's report never includes the body, since the body carries a live unsubscribe link.
- Saved-event owners come from `collectionGroup("savedOpportunities").where("id", "in", …)`. That needs the collection-group field override added to `firestore.indexes.json`.

**Live dry run (Sept 25, real snapshots, 3 sample searches, all saved 7 days before the ledger).** 36 map items held the week's new records: 784 new openings across 25 employers, plus 11 upcoming events. The run took 1.7 s and made 6 Jev calls: 3 re-reads of searches stored as `local`, and 3 judgments. It used 14.6K input tokens.

| Saved search | Typed candidates | Sent | Why |
|---|---:|---:|---|
| software engineering jobs (daily) | 1 employer (ACV, 5 openings) | 0 | Jev judged 0.45, a partial fit. Search showed the same result as "partial fit" in Entry 8. |
| tech meetups for beginners (weekly) | 4 events (broad recall) | 1 | Code & Coffee at 0.73. Infosec 716 (0.54) and Women in Tech (0.56) fell below 0.6. |
| healthcare jobs (daily) | 1 employer (Roswell Park) | 5 of 8 openings | Jev 0.89 |

The meetups subscriber had also saved `bgs-in-person-meeting-20261022`, so that email also carried the saved-event alert: "Venue changed from the earlier venue to Tri-Main, 2495 Main Street Suite 454 Buffalo." That is Entry 7's restored venue. The empty "before" value reads as "the earlier venue" rather than as a blank.

## Part 2: search demand

**Problem.** Search answers questions, but nobody could see which questions went unanswered.

**Logging, and what it never stores.** `/api/map/search` calls `recordSearchDemand` once, after the response (`after()` from `next/server`). The call never blocks or fails a search. Each log records the typed reading of one search: goal, requested layers, sectors, work modes, schedules, flags, pay rounded down to $10k, the number of records returned, and the day.

- **Words.** Terms and places keep only words that already appear on the site (titles, employers, places, facts, opening titles, skills) or in the taxonomy's own labels. In a live test, "jobs for john smith near 14 elm street" was logged as the single term `street`.
- **Visitors.** A visitor bucket is 16 bits of sha256(day, connection, shape): 65,536 buckets. It counts repeat searches of one shape by one visitor, but it can't link one person's different searches, or the same person across days, and it can't be reversed to an IP address.
- **Opting out.** Global Privacy Control, Do Not Track, or `x-analytics-consent: denied` turns logging off. The site's analytics consent lives in the browser and governs GA cookies. This log sets no cookie and holds no identifier, and it still honors a forwarded refusal. The privacy page now says all of this.
- **Retention.** Logs are deleted after 30 days.

**Counting records, not pins.** The first live run reported "healthcare jobs: 1 result". That one result was Roswell Park, with 8 matching openings. `countRecords` now counts matching openings at an employer and each event once. The median for healthcare went from 1 to 8, and it left the gap list.

**The aggregate.** `pnpm data:demand` reads 28 days of logs and groups identical typed shapes.

- **The taxonomy.** Jev classifies each distinct shape with one choice over a fixed ballot built from the contracts: 15 job sectors, 5 event relevance categories, plus "jobs in no particular field", "events on no particular topic", "places", "make something", and "unclear". That's 25 options, and adding a sector adds an option.
- **The confidence gate.** Below 0.5 confidence the shape is `unclear`.
- **The cache.** Answers are cached by content hash, so an unchanged shape is never asked twice.
- **Gaps.** A gap is a shape that at least 2 visitor buckets searched and whose median result count was at most 2. The line describing it (`events, "maker"`) is written by code from the typed parts.
- **Where the report goes.** It's written to `artifacts/search-demand.json` (`DemandReportSchema`) and to `searchDemandReports/latest`, which the new admin Demand tab reads.

**Live aggregate (16 real searches through the real pipeline, 8 shapes).** Classification took 8 Jev calls in 431 ms and used 7.5K input tokens.

- **"weekend maker events" and "maker events this weekend" became one shape.** "weekend" isn't a word the site publishes. Result: `events, "maker"`: 4 searches, 4 visitors, 1 result at most, classified `events_making`. That's the "14 searches, 1 result" line the feature was built to produce, at test scale.
- `part time retail jobs`: 0 results, classified `jobs_retail_hospitality_food`.
- `founder pitch nights`: 2 results at most, classified `events_startups`.
- welding (3 openings), remote software (9), and healthcare (8) were classified correctly and aren't gaps.

## Integration notes

- **Search API hook.** One call in `app/api/map/search/handler.ts`: `recordSearchDemand(request, { intent, mode, layers, matches, items })`. The MCP `find_what_matters` path isn't logged.
- **Search box.** `SaveSearchButton` (a bell icon) is rendered in the `PublicMapShell` search form once the query has 2 or more characters. Signed-out visitors go to sign-in and come back to the same URL.
- **Consent header.** If the search UI starts calling `/api/map/search`, it should send `x-analytics-consent` from `getStoredAnalyticsConsent()`.
- **Settings.** Settings gains an Alerts section with frequency, saved-event alerts, and the list of saved searches.
- **Refresh workflow.** Workflows weren't edited. Add these steps to `jobs-refresh.yml`:
  - After "Commit validated snapshots", when `steps.publish.outputs.changed == 'true'`: `pnpm --filter @buffalo/web alerts:digest`, with `FIREBASE_SERVICE_ACCOUNT_BASE64`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `UNSUBSCRIBE_SECRET`, `TYPESAFE_API_KEY`, and `NEXT_PUBLIC_SITE_URL`. Set `continue-on-error: true` so mail never blocks publishing. Run it after the deploy if links must resolve on arrival.
  - Always: `pnpm --filter @buffalo/web data:demand`, with `FIREBASE_SERVICE_ACCOUNT_BASE64` and `TYPESAFE_API_KEY`.
  - Add `artifacts/alerts-digest.json` and `artifacts/search-demand.json` to the uploaded reports.
- **Why scripts pass `--conditions=react-server`.** Both scripts run with `tsx --conditions=react-server` because they import `publicSearchJev.ts`, which is `server-only`.

## Blog angle

An alert is a saved search that runs on a schedule, and a demand report is every search's typed reading, counted. Both work only because search already produces a typed reading instead of a rewritten query. The bar for interrupting someone is higher than the bar for showing them a result, so the same Jev verdict gets a stricter gate for email (0.6) than for search, where partial fits still appear. For demand, privacy came from the vocabulary rather than from redaction: a word is kept only if the site already publishes it. So a name typed into search never gets stored, and a request like "maker events" still gets counted.
