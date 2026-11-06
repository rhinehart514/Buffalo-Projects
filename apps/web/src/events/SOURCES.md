# Official venue expansion — November 6, 2026

This is a source review and read-only collector measurement, not a production
refresh. Production data and sitemap counts were not changed. The measured
addition is **171 source records before cross-source deduplication**; this does
**not** achieve the requested doubling of roughly 778 indexed upcoming events.

## How ingestion works

`feeds.ts` holds the reviewed code registry. `sourceStore.ts` adds admin-approved
Firestore sources without allowing them to replace a reviewed feed's ID.
`sourceReader.ts` dispatches through `sourceAdapters.ts` to ICS, Squarespace
HTML, JSON-LD, Tribe REST, LibCal, Shea's REST or quote-checked page reading.
`sourceTransport.ts` applies the existing timeout, size limit, exact host policy
and robots guard. Linked JSON-LD reading belongs to `adapters/jsonld.ts`.
Multi-request sources are paced. `merge.ts` retains previous events when a source fails or unexpectedly
loses records. `pipeline.ts` normalizes provenance and identities into the
published snapshot. Git snapshots are not the live dataset.

## Sources added and expanded

Counts use November 6, 2026 in America/New_York, include today's events, and
count distinct performances rather than unique show titles. Requests used the
production reader and robots guard, sequentially, without Jev or publication.

| Source                                                                         | Upcoming records | Change                                                                                             | Robots and published-policy review                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------------------ | ---------------: | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Town Ballroom](https://townballroom.com/events/)                              |               39 | New official list → 39 distinct detail pages with Event JSON-LD. The list renders each link twice. | [Robots](https://townballroom.com/robots.txt) allows these paths; only wp-admin is blocked. [Privacy policy](https://townballroom.com/privacy-policy/) contains no extraction/reuse prohibition; no separate site terms linked or found.                                                |
| [D'Youville Kavinoky Theatre](https://www.kavinokytheatre.com/upcoming-events) |               44 | New Squarespace HTML list, discovered through its official sitemap.                                | [Robots](https://www.kavinokytheatre.com/robots.txt) allows this HTML; JSON and ICS query exports are disallowed and were not fetched. No terms/privacy page linked from the site; conventional terms/privacy paths return 404. No prohibition found, not an affirmative reuse license. |
| [Buffalo Philharmonic](https://bpo.org/)                                       |               73 | 365-day request window; 31 fall in the former 90 days, so 42 more.                                 | [Robots](https://bpo.org/robots.txt) allows collection. [Privacy policy](https://bpo.org/privacy-policy/) has no extraction/reuse restriction. Its Terms of Service link points to `#`.                                                                                                 |
| [Kleinhans Music Hall](https://kleinhansbuffalo.org/)                          |               16 | 365 days; 6 in former window, so 10 more.                                                          | [Robots](https://kleinhansbuffalo.org/robots.txt) allows collection. Footer terms/privacy links point to `#`; no prohibition found.                                                                                                                                                     |
| [Riviera Theatre](https://rivieratheatre.org/)                                 |               67 | 365 days; 31 in former window, so 36 more.                                                         | [Robots](https://rivieratheatre.org/robots.txt) allows search indexing and reference use, prohibits AI training. Deterministic parsing only; no training or generated descriptions. No separate restrictive site terms found.                                                           |

The 83 records from new sources plus 88 recovered from existing calendars are
not a promise of 171 new sitemap URLs: existing curated and other source records
may describe the same performances. The complete production deduplication and
publication pipeline was intentionally not run.

`publicIndex.ts` indexes only the earliest occurrence of each host/title pair.
Applying that rule to these collector outputs gives **130 additional title
groups**: Town Ballroom 38, Kavinoky 19, BPO 31, Kleinhans 10, Riviera 32. This is
still before production overlap and cross-source deduplication, so it is not a
measured sitemap increase. Additional performances of an already-listed title
improve coverage but do not add another currently indexed page.

Other already-covered major venues, measured through their live collectors:
Shea's **228** public performances through June 27, 2027 (includes Buffalo,
Smith and 710 theatres; school matinees excluded), Buffalo Iron Works **30**,
Buffalo Zoo **5**, Explore & More **14**, Irish Classical **10** (robots allows
only the bare first page), Buffalo RiverWorks **8**, Sportsmen's Tavern **27**,
and Road Less Traveled **3**. UB also already has a broad 60-day ICS calendar
with classification; its complete classification pipeline was not rerun.

## Candidates withheld

| Candidate                      | Evidence and reason                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| KeyBank Center                 | Robots allows reads, but [terms](https://www.keybankcenter.com/terms-conditions) prohibit automated gathering and redistribution without permission. Needs permission/feed agreement.                                                                                                                                                                    |
| Babeville / Asbury Hall        | Robots allows public paths, but [terms](https://babevillebuffalo.com/terms-of-use/) prohibit reuse and restrict deep linking. Needs permission.                                                                                                                                                                                                          |
| Buffalo AKG                    | Robots allows events, but [terms](https://buffaloakg.org/terms-use) require written permission for reproducing/storing content and restrict publication. Needs permission.                                                                                                                                                                               |
| Highmark Stadium / Bills       | Robots allows most public pages, but [terms](https://www.buffalobills.com/about-us/terms-of-use) prohibit systematic retrieval and automated extraction without permission.                                                                                                                                                                              |
| Artpark                        | [Robots](https://www.artpark.net/robots.txt) disallows `/calendar`, including its linked calendar list. No calendar fetched. No alternative permitted feed established.                                                                                                                                                                                  |
| Darien Lake Amphitheater       | Official robots allows crawling; Live Nation's [terms](https://help.livenation.com/hc/en-us/articles/10468828916113-Terms-of-Use) govern the ticketing ecosystem. Withheld under the task's exclusion of prohibited ticketing/aggregator collection. No event listing scraped from Live Nation or Ticketmaster.                                          |
| Visit Buffalo Niagara          | Old domain redirects to visitbuffalo.com; robots request returns a Cloudflare 403 challenge. Access rules could not be established; no bypass attempted.                                                                                                                                                                                                 |
| Buffalo Museum of Science      | Robots permits public pages with a 10-second delay. Published privacy policy references Terms of Use that could not be located. Tribe endpoint returns 404 and ICS query returns HTML. More seriously, DinoFEST's visible 10 AM–5 PM becomes 5 AM–noon in its JSON-LD. Withheld rather than publishing contradictory times or closure notices as events. |
| Seneca Niagara / Allegany      | Robots allows public entertainment paths; linked privacy policies contain no reuse prohibition. Niagara detail JSON-LD is invalid JSON and omits start dates. Visible pages have dates, but need a dedicated HTML collector with fixtures; no source enabled.                                                                                            |
| UB Center for the Arts         | Robots returns 404 (no rules); linked UB privacy policy has no reuse prohibition. Its public season page contains explicit dates but no Event JSON-LD or advertised ICS. Dedicated HTML collector remains; broad UB ICS already exists.                                                                                                                  |
| Alleyway Theatre               | Robots lists a sitemap without disallows; no restrictive terms linked/found, conventional terms/privacy paths 404. Season page has no structured occurrence feed established. Dedicated show/performance reader remains.                                                                                                                                 |
| Canalside / Buffalo Waterfront | Robots allows events; linked ESD privacy policy reviewed, no reuse prohibition found. Calendar loads through JavaScript. Sitemap exposes official detail pages, with occurrence dates in HTML links but missing dates in JSON-LD. Dedicated occurrence-table collector remains.                                                                          |
| Rec Room                       | Robots allows public pages with a 10-second delay; linked privacy policy has no reuse prohibition. Official concert list exists, but the tested official detail link returns 404, no Tribe API, and list markup is a different platform. No vendor fetched; a list-specific collector remains.                                                           |
| Mohawk Place                   | Robots request fails; access rules unknown, withheld.                                                                                                                                                                                                                                                                                                    |

## Record and failure behavior

New JSON-LD list reading deduplicates and follows only HTTPS links on reviewed
hosts, waits between reads, and refuses empty/oversized lists or detail pages
that lose their Event markup. The JSON traversal budget applies independently
to each detail page so early metadata cannot hide later shows.

Descriptions use published JSON-LD or a configured official description element,
are plain text, and are capped at 600 characters. Missing descriptions remain
null. Source-published HTTPS images are retained in optional `sourceImageUrl`;
JSON-LD Offer URLs are retained in optional `ticketUrl`. No image or ticket vendor
is fetched, no performers or prices are inferred, and Town Ballroom's placeholder
zero in its Offer data is not interpreted as free admission. An ordinary Tribe
`website` is not assumed to be a ticket offer.

These optional fields survive normalization, but this change does not wire them
into the event page's image renderer or Offer structured data; that needs a
separate page integration. Existing locally curated images retain their existing
contract. Venue/date titles (60 characters) and descriptions (160) already exist
in `app/(utilities)/events/[eventId]/eventPageMeta.ts`; no title change was needed.

Fixtures in `__fixtures__/big-venues/` are trimmed from the official responses on
November 6. They cover actual times, addresses, descriptions, images and offers;
tests also exercise host exclusions, pacing, deduplication, missing markup,
list caps, unsafe optional links and traversal across multiple detail pages.

Remaining work toward doubling: the permitted HTML calendars above, permission
requests for blocked high-demand venues, and eventual full refresh/deduplication
after authorization. No outside messages, production data changes, deploys or
paid extraction calls were made.

## Original commit verification

The following results were recorded for the original commit, before the port
to the ownership refactor. Venue measurements were not repeated during the port.

- PASS: 87 tests across ten focused suites: big venues, public feeds, source
  reading, JSON-LD, ingestion, registry, schema, descriptions, pipeline and the
  existing event page metadata.
- PASS: `npx eslint` on all nine changed TypeScript files.
- PASS: `npx tsc --noEmit -p tsconfig.json`, under Node 24.18.0.
- PASS: changed-file anti-slop ratchet, zero findings; `git diff --check`.
- PASS: final read-only rerun, Town Ballroom 39 / Kavinoky 44, zero rejected
  records, 41 / 2 requests respectively including robots. Images and offers were
  retained as links, never fetched.
- SKIP: `pnpm verify`, full production refresh, paid classification, build and
  browser checks. This is an ingestion-only branch, not a merge/deploy gate.

Initial checks caught the obsolete 90-day test expectation, a fixture path that
Vitest resolved at the filesystem root, lint formatting and new anti-slop
findings. All were corrected before the final passing runs. Dependencies were
installed with `pnpm install` because this checkout had no node_modules; the
manifest and lockfile did not change.

## Port verification on refactored main — November 6, 2026

Ported onto the ownership refactor in `515d99e84` without new venue reads.
The final parent is `f389d6f6a`, a deploy-ignore fix that advanced the shared
`origin/main` ref during verification; the event code did not change.
Town Ballroom and Kavinoky
use registry priorities 27 and 28; Road Less Traveled moves to 29, preserving
all existing sources' relative order. `sourceReader.ts` remains main's
dispatcher; linked JSON-LD reads live in its adapter and use the shared transport.
Both parsers retain `feedFormatting`, `feedResult` and occurrence identity helpers.

The first full events run found five failures: two admin-form regressions from
exposing collector-owned media fields, and three historical refresh hashes that
included the old registry. The form now excludes those fields. Refresh tests
assert the expanded registry separately and retain their original hashes for
existing feed runs; no refresh or UI drift baseline was changed. The initial
ESLint run also found two import-order warnings, corrected before completion.

All commands used Homebrew Node 24.18.0 with
`PATH=/opt/homebrew/opt/node@24/bin:$PATH`:

- PASS: `mise exec -- pnpm install` (existing lockfile, no dependency changes).
- PASS: `pnpm --filter @buffalo/web exec tsc --noEmit` (exit 0).
- PASS: `pnpm --filter @buffalo/web exec vitest run src/events/recordForm.test.ts src/events/refreshEvents.test.ts src/events/bigVenues.test.ts src/events/registry.test.ts`
  — 21 tests across four suites.
- PASS: `pnpm --filter @buffalo/web exec vitest run src/events 'app/(utilities)/events/[eventId]/eventPageMeta.test.ts'`
  — 371 tests across 45 suites, including registry priority, dedupe authority,
  adapter completeness and discovery-order tests. MCP tests emit warnings about
  the existing `starts_with` JSON Schema format; all tests pass.
- PASS: ESLint on all changed TypeScript files; changed-file anti-slop ratchet
  (zero findings); `git diff --cached --check`.
- SKIP: `pnpm verify`, UI drift check (known main failure), build, browser,
  production refresh, new collection, push and deploy. This port changes no
  snapshot data and is not a merge/deploy gate.
