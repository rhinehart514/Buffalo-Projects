# Entry 7: broad calendars, relevance, and a duplicate judge

Continues `docs/typed-ingestion/build-log.md`. Same thesis: code reads, and the model only decides what code can't. Every model answer carries a quote that code checks before it counts.

## New feeds, all deterministic

| Feed | Reader | Live (2026-09-25) |
|---|---|---|
| University at Buffalo calendar | ICS, `calendar.buffalo.edu/page/ical/?duration=60days` | 1,922 upcoming events |
| Buffalo & Erie County Public Library | LibCal ICS, `ical_subscribe.php?src=p&cid=12898&cat=…` | 316 events (219 upcoming) |
| Western New York Law Center | Squarespace event list (HTML) | 33 upcoming |

**Gotchas.**
- **UB.** Active Data's export accepts `1months` and `60days`. `2months` redirects to `/page/error/`; without following redirects you get a 129-byte "Object moved" page instead of a calendar. The ICS description is cut off at about 250 characters and ends with "View the full event details here: URL". The reader strips that line so it can't be used as a relevance quote. `CATEGORIES` holds UB's department and topic tags, and those are the most useful words for classification.
- **LibCal returns at most 500 events, oldest first, starting about a month back.** The unfiltered feed returned exactly 500 events, all dated Jul 16 to Sep 8, so none of them were upcoming. Adding eight category ids (Small Business, TechKnow Lab, Computers & the Internet, Professional Development, Job Fair, Money & Finances, Launch Pad, Training Event) brings the feed to 316 events and it reaches next July. Adding Workshop pushes it to 450, which is too close to the cap. The ids came from the calendar page's inline JS, and `&cat=` is undocumented. `EventFeed.maxEvents: 500` now makes the reader throw when it reaches the cap, so the feed keeps its previous records rather than publishing a cut-off list. Entry 2 had the same problem with Workday.
- **WNYLC's robots.txt blocks `?format=json` for every user agent.** So the Squarespace reader doesn't use the JSON API. It parses the public HTML event list with jsdom. Each listing's "Google Calendar" export link has `dates=20261006T160000Z/20261006T180000Z`, which gives exact UTC times without guessing a time zone. A zod schema (`SquarespaceListingSchema`) checks each listing's shape. A listing that fails the check is rejected with a reason. If the page has no `.eventlist` at all, the reader throws.

## Relevance (#4)

Broad feeds are marked `relevance: "classify"`. Reviewed community calendars (Luma, Meetup) stay `"all"`.

**1. Keyword pre-filter (free).**
- A title noise list drops campus recreation (`REC:`), fitness, worship, defenses, storytime, help desks, and cancellations.
- A listing must then contain at least one builder signal word to go further.

| Feed | Seen | Pre-filtered | Sent to the model |
|---|---|---|---|
| UB | 1,922 | 1,703 (1,044 noise, 659 no signal) | 219 |
| Library | 219 | 173 | 46 |
| WNYLC | 33 | 27 | 6 |

The pre-filter removes 1,903 of 2,174 events (88%) before any tokens are spent.

**2. Batched verdicts.**
- About 40 events go into each call.
- For each event the model returns `{ id, relevant, category, reasonQuote }`.
- `batchedVerdicts` (in `groundedExtraction.ts`) caches each verdict under a sha256 of that event's own text (plus model, schema, and prompt), not per batch. An unchanged event is never classified again, even when it lands in a different batch.

**3. Code decides.** A verdict publishes only when:
- `relevant` is true,
- it has a category, and
- `reasonQuote` is at least 8 characters and appears in that event's own listing (title, categories, description).

The verified `{ category, quote }` is stored on `EventSourceRecord.relevance`. The event page shows it as "Why it's listed: Technology: 'AI for Good Challenge is a three-day hackathon'".

**The hallucination test** (`relevance.test.ts`, real UB fixture, fake model):

| Model answer | Result |
|---|---|
| Correct verdicts with real quotes (hackathon, Innovate & Caffeinate, business webinar, job fair) | published |
| Chemistry colloquium marked not relevant | counted, not published |
| Fitness class "Ignite" with the invented quote "Ignite your startup with AI" | rejected |
| DREAM Lab event quoting another event in the same batch | rejected: a quote must come from *its own* listing |
| Relevant with no quote | rejected |
| Verdict for an id that was never sent | ignored |

**No key.** Cached verdicts still apply. If any candidate is still undecided, the whole feed is `skipped` and keeps its previous records. Publishing only the cached subset would quietly drop the rest.

## Duplicate judge (#6)

**Pair generator** (`src/services/candidatePairs.ts`). It doesn't know about events, so jobs can use it later.
- Records are compared only within a block. For events, the block is the start date.
- Two records from the same source are never paired.
- Names and venues are compared by token overlap: at least 2 shared words and a score of at least 0.4.
- A veto removes pairs whose start times are more than an hour apart.

**Calibration on live data.** I ran the generator over the current artifact plus every pre-filter candidate from the three new feeds. It produced 23 pairs, and 22 are real duplicates:
- The hand-kept CSV already has copies of events from these calendars under different URLs: 10 "3D Printer Certification Class" rows, 6 WNYLC clinics, and 6 UB events.
- The false pair is "Ask Me Anything: IBM" vs "Ask Me Anything: Hospital Systems" on the same day and at the same time (score 0.50). The generator is only meant to propose pairs, and a judge is still needed to settle them.

**Judge.**
- For each pair the model answers `{ same, quoteA, quoteB }`.
- Each quote must come from its own record's name or venue. The date doesn't count as evidence, because blocking already guarantees the dates match.
- Code merges only when `same` is true and both quotes verify. In the test, a "same" verdict for IBM vs Hospital Systems quotes "Ask Me Anything: IBM" for the Hospital record, and it's rejected because that text isn't in the Hospital record.

**Authority** (`eventAuthority`): structured feed (ICS, Squarespace) > page extraction > curated row.
- A structured feed states its facts directly.
- A page source's facts were read by a model under quote checks.
- A curated row is typed by hand and goes stale.
- Ties go to the feed listed first in `EVENT_FEEDS`.
- When a curated row loses, it still lends its id, reviewed host, family, and image, the same as a URL match does. Public `/events/<id>` URLs don't change.

**Clusters.**
- The test merges one clinic that appears three ways: the WNYLC calendar, the Erie County page, and a curated row.
- WNYLC's facts win, the curated id is kept, and the page record joins the cluster through its pair with the curated row. The third pair then merges nothing new.
- `events-refresh-report.json` gets a `dedupe` section with the winner, loser, id each merged event is published under, score, both quotes, rejected verdicts, and pending pairs.

## Live dry run, no key (2026-09-25)

- The nine existing feeds are healthy and publish 27 events.
- The Erie page and all three classify feeds are skipped: 219 + 46 + 6 = 271 events are waiting for classification, and 1,903 were pre-filtered.
- Dedupe: 0 pairs. The duplicates only appear once the classify feeds publish.
- 224 records, unchanged. Without a key, nothing is published that wasn't published before.

## Operations

- No workflow change is needed. `jobs-refresh.yml` already passes `OPENAI_API_KEY` and restores `apps/web/.cache/extractions`, and relevance and duplicate verdicts are cached in the same directory.
- Rough first keyed run: about 6 UB calls, 2 library calls, 1 WNYLC call, and 2 judge calls. After that, only new or edited events cost tokens.

## Blog angle

- A pre-filter is the cheapest model call, because it's the one you never make: a regex cleared 88% of the events.
- Put the cache on the smallest unit you can check (one event), not on the request. Batch composition changes every day, and the events mostly don't.
- A duplicate finder should find too much. Its job is to propose; the judge's job is to settle. Each side is simple because the other exists.
- The hand-kept spreadsheet was already doing dedupe by hand: 22 of the 23 pairs were a person copying events from the same calendars this code now reads.
