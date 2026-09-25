# Entry: organizers bring their own sources

Branch `feat/organizer-sources`. Covers backlog items #8 (organizer self-serve sources) and #12 (schema-driven admin event form).

## Problem

Adding an event source meant a code change to `src/events/feeds.ts`. Adding a single event meant hand-editing `gtm/local-events-directory.csv`. Neither scales past the people who can open a pull request. The organizers who know their own calendars best had no way in.

## The contract did the design work

`EventFeed` was a TypeScript interface. It is now `EventFeedSchema` (zod), with `type EventFeed = z.infer<...>`. That one change let everything else line up:

- Reviewed code feeds and organizer-submitted sources are the same type. A test parses every entry in `EVENT_FEEDS` with the schema, so code feeds are held to the same rules as data.
- `eventFeedRegistry(approved)` = `EVENT_FEEDS` plus approved sources. A data source can never take a code feed's id; if one tries, it is rejected and the reason goes in the report.
- The stored submission embeds the feed itself (`EventSourceSubmissionSchema.feed: EventFeedSchema`). Approving a source changes nothing about its shape. The refresh just reads `status == "approved"` and gets `EventFeed[]`.

## Reader detection: most structured first

`detectEventSource(url)` in `src/events/sourceReader.ts` tries readers in order and stops at the first that works:

1. The link is itself a calendar (`BEGIN:VCALENDAR`).
2. A platform feed derived from the page. For Meetup, the group slug gives `/<slug>/events/ical/`. For Luma, the page embeds `"api_id":"cal-…"`, which gives `api.lu.ma/ics/get?entity=calendar&id=…`.
3. A calendar the page advertises: `<link type="text/calendar">`, `webcal://`, or `.ics` links. Each candidate is fetched and must parse as VCALENDAR.
4. schema.org `Event` markup (new `jsonLd.ts` reader).
5. Only if none of these work: AI page reading with quote checks (`extractPageEvents`).

Live checks: `luma.com/techbuffalo` found `cal-TyteaMcDPJRH2TO`, the same id that was hand-entered in `feeds.ts`. `meetup.com/buffalo-code-coffee` found its ical feed. `erie.gov` fell through to AI reading, as expected. `127.0.0.1` and `localhost` were refused.

`readEventFeed(feed)` is now the only reader dispatcher. The refresh script, the organizer preview, and the submit route all call it. The `readFeed` that used to live in `refresh-events.ts` is gone.

## The preview shows the quotes

`pageEventsToRecords` already required a quote for every value. It threw the quotes away after checking them. It now returns `evidence[recordId]`, the page text behind the name, date (or monthly rule), times, venue, and link that were accepted. The organizer preview shows "Page says '…'" under each AI-read event. Calendar-feed and JSON-LD events show no quotes, because the source's own structured data states every field.

## Security: user URLs go through the pinned fetcher

The artifact parser already had a correct SSRF guard (`fetchPublic`). It resolves DNS on every hop, refuses private, loopback, link-local, CGNAT, and metadata addresses, and connects to the exact IP it checked, so DNS can't be rebound in between. It moved to `src/lib/publicFetch.ts`. `publicFetcher` adapts it to the collectors' `CollectorFetcher` seam, so previews keep `fetchTextWithStatus`'s retries, timeouts, byte cap, and exact-host policy.

## Who may submit

This uses the existing Organization grants, with no new role. `authorizedOrganization(id, subject, "connect-source")` allows owners and stewards. Anyone else gets the same 404 as a missing Organization, so the route can't be used to discover which Organizations exist. Stewardship already comes from the reviewed claim flow, so "who speaks for this org" was already decided.

## How the refresh gets approved sources

| Option | Verdict |
|---|---|
| Firebase Admin in the script with a service-account secret | Chosen. Every other script that reads Firestore (`delete-legacy-accounts`, `seed-*`, `verify-cohort-integration`) uses firebase-admin, and `firebaseAdmin.ts` already reads `FIREBASE_SERVICE_ACCOUNT_BASE64`. |
| A read-only endpoint the Action calls | It would add a public surface and a second auth scheme just to reach the same Firestore. |
| Export approved sources into a committed JSON registry | It would need a second writer (bot commits) and would sync data into git. |

Without credentials, the registry step reports `skipped` (or `failed` if the read throws), and `retainedRegistryRecords` keeps everything the registry published last run. This mirrors how a failed feed keeps its previous records. The report has a new `registry` block with status, reason, counts, and rejections.

## Admin form generated from the schema

`recordFormFields()` builds the form from `z.toJSONSchema(EventSourceRecordSchema)`. The JSON Schema is parsed with zod, not cast.

- Labels and help text come from `.meta({ title, description })` on each schema field.
- Input kinds come from JSON Schema `type` and `format`: `boolean` → checkbox, `date` → date input, `uri` → url input.
- A field is marked required when it is non-nullable and has `minLength`, `format`, or `pattern`. Nullable fields send empty input as `null`.
- Validation messages are the schema's own. `id`, `name`, `host`, `sourceUrl`, and `startDate` got human-readable errors, which also improves the curated CSV's error output.
- The form fixes `feedId` and the image fields to `null`, since an admin event has no feed or local image. `AdminEventRecordSchema` adds that as a refinement. The client runs `safeParse` before sending, and the API runs the same `safeParse`. A test posts exactly what the form produces.

No form library: the repo has none. Deriving 12 fields from JSON Schema is about 100 lines and has no dependency.

## Gotchas

- `refresh-events.ts` isn't covered by any tsconfig. `tsconfig.jobs.json` only includes `refresh-jobs.ts`, and adding events pulls in `src/utils/env.ts`, which needs Next's env types. I typechecked it ad hoc. It should get a real config.
- Constructing a store with the lazy `adminDb` proxy and calling `db.collection()` up front fails without credentials. The store now resolves collections per call.
- The Organization screen tests count exact fetch calls, so the new card, which loads its own list, is mocked in those tests and tested on its own.
- The anti-slop ratchet flagged the first JSON-LD reader for `typeof` checks and `Record<string, unknown>`. The rewrite parses nodes with zod (`looseObject`, `.catch(undefined)`, and transforms that turn Place, VirtualLocation, and text into `{ virtual, text }`). It came out shorter and the types are real.
- A generic `.ics` link on a page can be a single-event download, not a feed. The preview makes this obvious ("found 1 event"), and admin review is the backstop.
- Approved sources are fetched in GitHub Actions with the normal collector fetch and exact host policy. Literal private IPs are still refused by `urlSafety`. The DNS-pinned fetch is used on the server, where SSRF actually matters.

## Blog angle

The organizer never sees a schema. The organizer's preview, the admin's form, the stored record, the daily refresh, and the public page all run on one zod object each. When someone who can't open a pull request adds a source, it goes through the same checks as reviewed code. "Self-serve" is safe here because it's the same code path as the reviewed feeds, not a looser one.
