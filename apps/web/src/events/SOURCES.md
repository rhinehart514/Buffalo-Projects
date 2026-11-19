# Holiday-season sources: November 19, 2026

Six reviewed calendars, measured by running the events refresh locally
(`pnpm events:refresh`, no Jev key, no Firestore, nothing written to storage)
with the collector's own user agent. The run published 1,221 records. Without
these six feeds it publishes 780. After merging duplicates, the published
site list gains 441 upcoming events, from 591 to 1,032.

| Source                                                      | Feed                                                                              | Upcoming events kept | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buffalo Place (downtown Buffalo) at `news.buffaloplace.com` | Tribe REST, 120 days                                                              |                  226 | robots.txt allows everything. Tree lighting, Winter Market, Christkindlmarkt, Holiday Market at Lafayette Court. 23 events outside WNY dropped. One draft with the title "Enter the event name" rejected.                                                                                                                                                                                                                                     |
| Jewish Federation of Greater Buffalo                        | Tribe REST, 90 days                                                               |                  196 | robots.txt blocks only the old calendar views, not the REST path. Chanukah sale, toolkit pickup, PJ Library party. 46 events outside WNY dropped. The terms cover the site's own images and member uploads, not event facts.                                                                                                                                                                                                                  |
| Village of Lancaster                                        | Tribe REST, 120 days, categories `Village Event`, `Family Events`, `Adult Events` |                    3 | robots.txt asks for a 10-second Crawl-delay and blocks `/events/` pages and `?ical=`, so only the REST path is read. Its calendar mixes in 38 board meetings and Justice Court dates, which the category filter leaves out. Tree Lighting Ceremony (November 27), Last Night Lancaster, Repair Cafe. The terms of use bar republishing site content, so only dated facts, a short description and a link are kept, as with every source here. |
| Clarence Chamber of Commerce at `clarencechamber.org`       | Tribe REST, first page only                                                       |                    5 | robots.txt disallows every query string (`Disallow: /*?`), so only the bare endpoint is read. Its AI-training crawler list does not name this collector. Christmas party and tree lighting, Breakfast with Santa.                                                                                                                                                                                                                             |
| FeedMore WNY                                                | Tribe REST, 120 days                                                              |                    6 | robots.txt blocks only PDFs and uploads.                                                                                                                                                                                                                                                                                                                                                                                                      |
| WNY PRISM                                                   | Tribe REST, 120 days                                                              |                    5 | robots.txt allows everything.                                                                                                                                                                                                                                                                                                                                                                                                                 |

**Duplicates.** Buffalo Place re-lists Shea's, Town Ballroom, BPO and Irish
Classical shows. The refresh merged pairs by same time and same place
(12 in the run, several of them Buffalo Place copies, for example the BPO Nutcracker), and the new feeds sit last in source
priority, so the venue's own record wins. Pairs with different titles at one
venue (for example "Dave Matthews Tribute Band" and Town Ballroom's
"Dangerous Hours 2026 NYE Run") go to Jev. This run had no Jev key, so they
stay unmerged until the next refresh with one.

**New reader option.** `includeCategories` on a Tribe feed publishes only
events in the named categories. It exists for municipal calendars that mix
public events with board meetings.

## Holiday pages after these feeds

Counts of upcoming events per theme on November 19 (before, with, from the
same refresh run):

| Theme                        | Without | With |
| ---------------------------- | ------: | ---: |
| tree-lightings               |       0 |    3 |
| holiday-markets              |       1 |   21 |
| holiday-lights               |       1 |    1 |
| free-holiday-events          |       1 |    6 |
| hanukkah                     |       0 |   16 |
| kwanzaa                      |       0 |    0 |
| christmas                    |      36 |  103 |
| nutcracker-and-holiday-shows |      38 |   57 |

Holiday keywords in `holidays.ts` were not widened. The titles they miss
("Winter Market", "Makers Market", "Winter Wonderland" without the word
holiday) do not say holiday in the source, and the rule is only what a source
said. Holiday lights and Kwanzaa stay thin because no feed we can read
publishes them.

## Candidates rejected or withheld

| Candidate                                                                                                   | Reason                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visit Buffalo Niagara (`visitbuffalo.com`, 620 events)                                                      | Tribe REST answers, but robots.txt returns a Cloudflare bot challenge. The reader's guard treats a challenged robots.txt as unavailable, so it would not read. Not worked around. |
| Hofbräuhaus Buffalo (Christkindlmarkt)                                                                      | Tribe REST works, but most upcoming events are weekly bar nights and game viewings. Christkindlmarkt already arrives through Buffalo Place.                                       |
| Town of Orchard Park                                                                                        | Tribe REST works, but every upcoming event is a board or committee meeting.                                                                                                       |
| Town of Hamburg                                                                                             | CivicPlus. robots.txt disallows `/calendar.aspx` and `/common/modules/icalendar/`.                                                                                                |
| Village of Williamsville                                                                                    | Public Google Calendar ICS works, but it holds committee and board meetings.                                                                                                      |
| East Aurora (Webflow), Elmwood Village Association (Wix), Larkin Square, Buffalo Botanical Gardens          | No feed. Pages carry no Event data, or list pages render with JavaScript. Elmwood's Holiday Tree Lighting page has Event JSON-LD, but no list page the reader can follow.         |
| Canalside, Explore Buffalo, Amherst, Tonawanda, Kenmore, Clarence (town), Lockport, Jewish Community Center | No public feed found, or the host did not answer (several resolved to nothing from this machine).                                                                                 |
| Fredonia State (Localist ICS)                                                                               | 961 upcoming events, mostly intramurals and club practices, not public events.                                                                                                    |
| Buffalo & Erie County Public Library                                                                        | Already read (`libcal-buffalo-erie-library`).                                                                                                                                     |
| Shea's, Kleinhans, Riviera, Town Ballroom                                                                   | Already read.                                                                                                                                                                     |
| Buffalo Audubon, Black Rock Riverside Alliance                                                              | Calendar feeds answer but have no upcoming events.                                                                                                                                |

# Builder-scene sources — November 17, 2026

I reviewed sources and measured the collector read-only. Production data, the
refresh and the sitemap were not touched. Production had 1,681 published events
on November 17. Builder-scene feeds already in the registry were thin:

- 43North (Luma): 9
- Launch NY (Luma): 1, in Rochester
- TechBuffalo (Luma): 0; its feed has 35 events, all past
- Code and Coffee and Rust (Meetup): 0 each
- Infosec 716 and the Startup Founder 101 group (Meetup): 1 each

**This adds 15 upcoming records from three new sources and two empty, reviewed
calendars.** The gap is supply. Most builder organizations publish no feed at
all.

## Sources added

Counts were taken on November 17, 2026 (America/New_York) through the
production reader (`readEventFeed`) with its robots guard and without Jev.
They count records whose last date is today or later.

| Source                                                                                   | Feed                                                    | Upcoming | Robots and published-policy review                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------- | -------: | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Squeaky Wheel Film & Media Art Center](https://squeaky.org/) (creative tech, media art) | Tribe REST `squeaky.org/wp-json/tribe/events/v1/events` |        3 | [Robots](https://squeaky.org/robots.txt) blocks only WooCommerce paths and wp-admin. `/terms-of-use/` returns 500. The home page links no terms or privacy page. No prohibition found, which is not an affirmative license. |
| Serendipity Labs Buffalo (Seneca One coworking)                                          | Meetup ICS `serendipitylabssenecaone`                   |        2 | Same as the existing Meetup feeds (see below).                                                                                                                                                                              |
| WNY Young Business Professionals                                                         | Meetup ICS `wnyybp`                                     |       10 | Same as the existing Meetup feeds. This group cross-posts the 716 Entrepreneur Business Exchange's breakfasts and happy hours. Those are separate Meetup event pages, so only this group is read.                           |
| Upstate Venture Connect                                                                  | Luma ICS `cal-6Y2CVpOut7hZrJj`                          |        0 | Luma review below. The feed has 37 events, all past (the latest was November 4). The calendar is Upstate-wide, so the `wny-or-online` scope drops Rochester and Syracuse events.                                            |
| BootSector                                                                               | Luma ICS `cal-TlNCF8aP6PP0m3c`                          |        0 | Luma review below. This is the calendar BootSector's Luma pages (BootUp AI) name. Its 167 events are all past, and its future item list is empty. It is read so new dates arrive without a code change.                     |

**Luma.** [luma.com/robots.txt](https://luma.com/robots.txt) has rules only for
Googlebot. `api.lu.ma/robots.txt` disallows only `/insights/`, so `/ics/get` and
the item list the reader already uses are allowed. The [terms](https://luma.com/terms)
forbid access "by any means other than our publicly supported interfaces". The
ICS export is the subscription link Luma itself offers on every calendar, so it
is the supported interface. The terms also bar republishing site content. That
is why, as with the existing Luma feeds, only facts and a link to the organizer
are kept, and Luma images are never copied. Luma's discover and search
endpoints are not used: they are undocumented, and search returns 401.

**Meetup.** [Robots](https://www.meetup.com/robots.txt) disallows the atom, rss
and xml event exports and the API paths. It does not disallow
`/{group}/events/ical/`, Meetup's own "add to calendar" export, which six
existing registry feeds already read. The terms bar extracting data "for a
commercial purpose not permitted by these Terms" and use of the Platform for
commercial purposes. The API license (OAuth, and written consent for commercial
use) applies to the GraphQL API, which is not used.

These terms limit commercial extraction. They do not prohibit reading the
public iCal export. Buffalo Projects republishes only dated facts with a link
back to each Meetup event, at no charge. That is a judgment, not a license. If
Meetup objects, or the project's use becomes commercial, drop the Meetup feeds.
Meetup venues come from the event pages the refresh already reads, at 1.5
seconds per page.

## Candidates rejected or withheld

| Candidate                                                                                                                                                           | Reason                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eventbrite                                                                                                                                                          | Terms section 13 says users agree not to "scrape, crawl, or employ any automated means to extract data from the Sites". Robots also blocks `*?calendar*` and the event RSS. Public event search is deprecated and returns 404. The API needs an OAuth token and forbids stand-alone use. No organizer feed is allowed without a key or an agreement. |
| 716 Entrepreneur Business Exchange (Meetup)                                                                                                                         | It has 10 upcoming events. Its breakfasts and happy hours are cross-posted by WNY Young Business Professionals as separate event pages with the same dates, so both feeds would publish duplicates unless Jev merges them. The WNYYBP feed is read instead.                                                                                          |
| Launch NY tribe API                                                                                                                                                 | Its [terms](https://launchny.org/terms-of-use/) prohibit "robots… crawlers… to scrape the Site". Its 2 upcoming events are mostly Rochester, and one is already in its Luma ICS. The Luma feed stays.                                                                                                                                                |
| BNMC events (Event JSON-LD)                                                                                                                                         | Robots allows everything with a 10-second delay. [Terms](https://bnmc.org/terms) forbid republishing materials without written permission. 18 Event nodes, mostly campus wellness and save-the-dates. Needs permission, as with Buffalo AKG.                                                                                                         |
| TechBuffalo tribe API                                                                                                                                               | It is allowed, but it returns 0 events, and the TechBuffalo Luma feed already in the registry is also empty. Women in Tech lives on that Luma calendar.                                                                                                                                                                                              |
| Skeleton Dojo, Strong Towns Buffalo, Black Joy on the Eastside, Leaders Table (Luma)                                                                                | They have public ICS feeds with 1 to 5 upcoming events each. They are comics, civic, community-arts and Batavia leadership dinners, not the builder scene.                                                                                                                                                                                           |
| Stella Upstate NY, Build City, CodePath, Buffalo Cannabis Network (Luma)                                                                                            | No upcoming events, or out of scope. Stella's last Buffalo coffee club was December 2025.                                                                                                                                                                                                                                                            |
| Buffalo Women in Agile, Buffalo AI, Buffalo PHP (Meetup)                                                                                                            | Their iCal feeds are empty. Buffalo AI's last event was in 2020. Guessed slugs for Python, JS, UX, DevOps, AWS and data groups returned 404.                                                                                                                                                                                                         |
| Buffalo Niagara Partnership (ChamberMaster), SCORE Buffalo, InfoTech WNY                                                                                            | They return 403 to a plain request. No bypass was attempted.                                                                                                                                                                                                                                                                                         |
| WNY Incubator Network, Invest Buffalo Niagara, Z80 Labs, 19 Ideas, Series B(uffalo), Beverly Gray Exchange, WNY Venture Association, coworking and makerspace sites | No feed, no Event markup, or no response. UB's CEL, Blackstone LaunchPad and Startup and Innovation Collaboratory publish through the UB calendar, already read with classification.                                                                                                                                                                 |
| Rochester groups                                                                                                                                                    | Out of WNY scope. The Luma feeds keep `wny-or-online`, so Rochester dates are dropped.                                                                                                                                                                                                                                                               |

## Durable organizer and series record

Past events were being dropped. The first-seen ledger forgot every removed
record 90 days after it left, so series lost their past dates. A series also
vanished once nothing upcoming was listed. Now an event that leaves after the
date its id names stays in the ledger for good. Each such entry stores `ended:
{ host, name }`, the host and name it was listed under
(`changes/snapshotChanges.ts` `advanceEvents`, `changes/events.ts`
`eventEntryIsHistory`). Events withdrawn before their date are still forgotten
after 90 days. Entries folded before this change keep counting through their
readable id.

`events/hostHistory.ts` builds each host's and series' record from those dates
and the dates listed now: counts, the first date on record, the last past date
and the next date. "A listed date in every month from A to B" appears only when
every month in that span had a date, across at least three months. It never
names or predicts a cadence. Counts start when Buffalo Projects began reading a
source.

The record appears in four places:

- **Event pages:** "Series record" and, when the host has run more than this series, "Host record".
- **Series pages:** "On record".
- **Organization pages:** a line under "Upcoming events".
- **MCP:** the `get_event_history` tool.

## Builder categories

The topic pages for startups, tech, maker and small business missed builder
events whose source type was generic. Rules now also read the following, as
`topics.ts` always intended (category, type, host, then title words):

- startup titles such as "Startup Wednesday", "Pitch Your Buffalo" and "Founders Breakfast", while "Pitch Perfect" and "Founders Day" stay excluded
- ecosystem hosts such as 43North, Launch NY, UVC, BootSector and the incubator network
- tech-community hosts such as Game Space, Infosec 716 and UB Hacking
- small-business support hosts such as the Women's Business Center, SBDC and SCORE
- coworking as networking
- more maker words

Results:

- **Older builder-heavy git snapshot:** high builder-fit events (2.5 or higher) with no builder topic fell from 25 of 159 to 8. What remains is networking events and two UB items.
- **All 1,680 live events:** the only change is one added tech match (43North's Hardware & Robotics Happy Hour). No false positives.

## Verification

All commands used Node 24.18.0 through `mise exec`.

- PASS: the collector measurements above, sequential and read-only.
- See the commit message for the test, lint and check results of the change.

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
