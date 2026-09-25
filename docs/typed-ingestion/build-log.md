# Typed ingestion build log

Raw material for the typesafe dev blog. Each entry records the problem, the evidence, the decision, and the numbers. Newest last.

## Thesis

AI is the fallback, not the backbone. The backbone is one zod contract per record type (`JobSchema`, `EventSchema`). Every reader has to produce records that pass it: an ics feed, a JSON API, JSON-LD on the page, a hiring-system API, or an LLM. Downstream code cannot tell which reader produced a record. The LLM earns its place only where no structured source exists. When it does run, every value it returns carries a quote that code checks against the page.

## Starting state (2026-09-25)

- Jobs: 13 automated collectors (Workday, Greenhouse, Lever, JSON-LD) plus the 43North board. All rules and regex, run once a day in GitHub Actions.
- Events: a 204-row hand-kept CSV, run through a hand-rolled parser into `buffalo-events.json`. Last rebuilt Sept 2.
- Opportunities: about 11 programs in a hard-coded TS list, in a different repo.
- Types: every data file loads with `as` or `as unknown as`. Zod only runs at the API and MCP edges.
- AI: `openaiClient.ts` already makes zod-typed OpenAI calls (`zodTextFormat`), but only search uses it.

## Entry 1: one bad row failed a 310-job board

**Problem.** The 43North board had been failing since Sept 14 as an "incomplete board scan". Its 297 jobs, 42% of everything published, were being kept alive by the 14-day retention window and would expire around Sept 28.

**Evidence.**
- The completeness check required `collected === sourceTotal`.
- One listing, "Head of Growth & Partnerships | Endeavor México", applies through `careers.endeavor.org`. That host isn't on the apply-URL allowlist, so the collector correctly dropped the row.
- The drop left `collected = total − 1`, and the check then failed the whole board.

**Decision.**
- Count policy rejections as their own evidence field (`policyRejectedCount`).
- A board is complete when `collected + policyRejected === total`, pagination wasn't truncated, and no listing request failed.
- Put that rule in one exported function (`considerScanCompleteness`) that both scripts use, and include the first failure messages in the reason.
- Rejected option: allowlisting `careers.endeavor.org`. That only lasts until the next portfolio company brings a new host.

**Result.** Live board: 310 listed, 309 collected, 1 rejected by policy, complete.

**Blog angle.** Validation that can't tell "we chose to drop this" from "we failed to read this" punishes you for being careful. Make the difference a typed field, not a count.

## Entry 2: Workday said it was done after 40 jobs

**Problem.** Five employers (M&T, KeyBank, General Mills, Integer, Bonadio) each showed exactly 40 observed jobs, and all were marked healthy.

**Evidence.** Live M&T request: page 1 returns `total: 810` and page 2 returns `total: 0`. The loop re-read `total` on every page, saw `offset 40 >= 0`, and stopped.

**Decision.**
- Keep the first page's `total`.
- Track whether the listing was actually exhausted. If the loop stops for any other reason (page bound, job bound), record a `truncated` failure, which makes the source `partial`, so the refresh keeps previous data instead of publishing a short list.

**Second problem the fix exposed.**
- Reading all 810 M&T listings means 810 sequential detail fetches at about 0.7s each: 500 details took 6 minutes in a live dry run.
- Most of those jobs aren't in WNY, and the listing rows already include `locationsText`.
- Fix: move the WNY rule out of the refresh script into `src/jobs/geography.ts`. The Workday collector takes a `listingInScope` check and skips rows that are plainly outside WNY before fetching their details. Summaries like "3 Locations" stay in scope, because only the detail page can resolve them.
- Raise the Workday page bound from 25 to 50. Live totals: M&T 810, KeyBank 608, Moog 493, General Mills 336.

**Blog angle.** "Healthy" was a claim no one had checked. The source's own `total` is evidence, so keep it and compare against it.

## Entry 3: retries, and a 500 that looked like a broken board

**Problem.** The first full dry run after entries 1 and 2 still showed 43North as incomplete. This time the reason was an HTTP 500 on one listing page, followed by a misleading "reached the 8-page safety bound" message.

**Decision.**
- `fetchTextWithStatus` retries once, with a short exponential backoff, on transient failures only: 5xx, 429, timeout, or network error. A 404 is never retried.
- Every collector gets the retry for free, because they all go through the one fetch helper.
- The "safety bound" message is only added when the loop actually ran out of pages. Before, it was also added after a failed request.
- Detail-page failures are now included in a source's reported reason, next to listing failures. M&T had been showing "collector returned partial" with nothing explaining why.

**Result (live).**
- 43North: healthy, 302 published.
- M&T: 274 observed (was 40), held back by the 4x growth gate. That's the gate doing its job. The daily workflow gained an `accept_growth` input so a person can approve the jump after reading the report.

**Full dry run, all sources (before the retry):** 709 → 804 published, +105/−10. KeyBank went from 8 to 45 published jobs.

## Entry 4: events stop being a spreadsheet

**Starting point.** 204 hand-kept CSV rows went through a hand-rolled CSV parser into `buffalo-events.json`, which was then loaded with `as unknown as EventSourceRecord[]`. 54 events were upcoming.

**The contract.** `src/events/schema.ts` defines `EventSourceRecordSchema` in zod. The TS type is now `z.infer` of the schema, not a hand-written interface. The artifact is parsed when it loads, so bad data fails the build instead of reaching a page.

**The schema caught two problems on its first run.**
1. The committed artifact had no `feedId` field. That's expected for a new field, and it showed the schema lived in the same module that parsed the data. The refresh script couldn't import the schema without parsing the old artifact. Fix: `schema.ts` holds the contract; `data/buffalo-events.ts` only loads the data.
2. Six CSV rows had an unquoted Cloudinary image URL containing commas (`c_crop,h_415,w_1200,…`). The hand-rolled parser split each URL across columns and kept only the first piece, so six published events carried a cut-off `imageSourceUrl` for weeks without anyone noticing. `csv-parse` in strict mode refused those rows. I repaired the CSV by quoting the fields.

**The readers.**
- `src/events/ics.ts` uses `ical.js` (Mozilla, no dependencies). Nine feeds: three Luma calendars (TechBuffalo, 43North, Launch NY) and six Meetup groups.
- Luma omits the `URL` property and puts the event link in `DESCRIPTION`. The reader takes the first URL on an allowed host.
- Meetup omits `LOCATION` entirely. The first version treated an empty location as "Online" and moved an event at UB's Davis Hall online. An empty location now means unknown.
- Past, cancelled, and out-of-area events are counted, not published. The out-of-area check runs on Luma's statewide calendars and uses the same WNY geography module as jobs.

**Merging (`src/events/merge.ts`).**
- The feed owns the facts: name, time, venue, status.
- A curated row for the same event URL keeps its id, so public `/events/<id>` URLs don't change, plus its hand-written family, type, audience, and image.
- URL keys collapse `lu.ma` into `luma.com`, drop `www.`, and ignore trailing slashes.
- A feed that fails keeps its previous records, the same retention idea as jobs.

**Result (live).** All nine feeds were healthy on the first run. 27 upcoming feed events: 7 took over curated rows, 20 are new. Upcoming events went from 54 to 74. The daily workflow now refreshes jobs and events and commits both in one bot commit and one deploy.

## Entry 5: the AI layer — the model reads, code decides

**Tool choice.** No new LLM framework. The repo already had `createStructuredResponse` in `openaiClient.ts`: OpenAI Responses with `zodTextFormat`, and `openai@7.5.0` handles zod v4 natively. Alternatives considered and rejected:

| Option | Why not |
|---|---|
| Vercel AI SDK | Adds a second layer over a client that already works, and has had zod v4 bugs |
| BAML | Needs a second schema language and a code-generation step |
| Anthropic structured outputs | Its Citations feature doesn't work together with structured output, and it's a second vendor |
| Mastra, Effect AI | Too heavy for this job |

**The pieces.**

`src/services/groundedExtraction.ts`
- `grounded(schema)` turns any value schema into `{ value, quote }`. Both are nullable, because strict mode requires every key and null means "the page is silent".
- `isQuoted(quote, source)` checks the quote appears on the page after normalizing curly quotes, dashes, Markdown markup, whitespace, and case.
- `extractFromSource` sits in front of the model with a content-hash cache. The key is sha256 of model, schema name, JSON Schema, instructions, source URL, and page text, so any edit to the schema or prompt invalidates exactly the affected entries.

`src/services/pageText.ts`
- jsdom removes noise elements (scripts, styles, navigation, headers, footers, forms) and turndown converts the rest to Markdown.
- Links are made absolute first, so an extracted URL can be checked against the same text the model saw.

**The first real page rewrote the design.**
- The Erie County Business Hub events page has no dates. It says "Third Wednesday of every month" and "every first Tuesday of the month".
- A model could produce "2026-10-21" from that, but no quote could ever back a computed date.
- The answer: the schema has `monthlyRule: grounded({ ordinal, weekday })`. The model returns the rule as data with its quote. Code checks the quote names that ordinal and weekday, and then code computes the dates (`monthlyOccurrences`).
- Dates the page does state go in `dates[]`, and each quote must contain the day of the month it claims. Times must name the hour they claim.
- Rule of thumb: an LLM is good at reading and bad at calendar arithmetic, so give it only the reading.

**Cache stability.** The model needs to know "now" to put a year on dates written without one. Putting the full date in the prompt would change the cache key every day, so the prompt carries `CURRENT MONTH: 2026-09` instead. Anything earlier in the month is past, and code drops it anyway.

**The hallucination test (`pageEvents.test.ts`).** A fake model answer against the real erie.gov page, mostly right and partly invented:
- A real event with a correct rule and times → kept; code computes Oct 6, Nov 3, Dec 1.
- A real event whose rule claims Thursday when its quote says Wednesday → rule rejected.
- An invented "Founder Pitch Night" → rejected; its name isn't on the page.
- A real event with a date quote that doesn't name the day → date rejected.
- Every rejection is a readable string in the refresh report.

**Merging changes.**
- Page sources link every event to the page itself, so an event's key is URL + date.
- A curated row matches on URL + date, or on URL alone when no other curated row shares that URL.
- A curated match keeps its reviewed `host` (e.g. "Western New York Law Center and WEDI", not the page owner).

**Operations.**
- Without `OPENAI_API_KEY`, page sources are reported as `skipped` and keep their previous records.
- CI restores `.cache/extractions` with `actions/cache`, so an unchanged page costs nothing.
- The report counts model calls, cache hits, and tokens.
- The first run pinned `actions/cache` to a SHA from memory. The SHA was a real commit, but not the current `v4` tag, which was caught by checking the tag with `gh api`.

## Entry 6: more job sources, no AI needed

A research pass on which hiring system each large WNY employer uses showed most "unreachable" employers do publish machine-readable feeds. Every source below was checked live (dry run) and reported healthy, with its count matching the total the source itself states.

| Source | Adapter | Observed | Published |
|---|---|---|---|
| Independent Health | Workday (config only) | 22 | 22 |
| WGRZ/TEGNA | Greenhouse | 311 | 6 |
| Rich Products | SuccessFactors RSS (new) | 152 | 9 |
| NYPA | SuccessFactors RSS | 84 | 8 |
| Tops | SuccessFactors RSS | 247 | 68 |
| University at Buffalo | PeopleAdmin Atom (new) | 287 | 287 |
| Buffalo State | PeopleAdmin Atom | 63 | 63 |
| West Herr | WordPress REST (new) | 42 | 42 |

**How each adapter proves it read everything.** Every new adapter compares its count against a total the source states in a separate place:
- SuccessFactors: the "Showing 1 to 25 of 152 Jobs" text on the search page.
- PeopleAdmin: "View Results (N)" on the search page.
- WordPress: the `X-WP-Total` header.
- If the total is missing or the count comes up short, the source is `partial`, never `healthy`.

**Findings.**
- SuccessFactors RSS ignores `startrow`, `page`, and `offset`, but the undocumented `rows=1000` returns the whole site in one response.
- Greenhouse's board API ignores `page` entirely. A loop that stops on "fewer rows than a page" never stops, because every page returns all 311 TEGNA jobs. It's now one request, checked against `meta.total`.
- Independent Health's Workday has the same `total: 22` then `total: 0` behavior as M&T.
- Independent Health also uses "Hybrid Career" as its primary location and lists the real place ("Buffalo, NY (14221)") under `additionalLocations`. The Workday mapping now takes the first entry that looks like "City, ST" and reads the work mode from the placeholder. That fixed 21 of 22 postings; the last one lists no place at all.
- NYPA's WNY jobs are all at the Niagara Power Project in Lewiston, which wasn't in the WNY place list, so every one would have been filtered out. The fix is one word in `geography.ts`.
- UB's Atom field `pa:lookup_full_part_time` holds an equal-opportunity boilerplate paragraph on 198 postings. Portal-specific fields can't be trusted, so the adapter doesn't read them.
- West Herr's REST API has an empty description on 41 of 42 posts, because the site theme renders the body. The adapter extracts only what's there: title, date, and location tags.

**Where AI is still needed for jobs:** National Fuel, Synacor, CUBRC, and (behind browser sessions) Kaleida and Catholic Health. Everything else was reachable with deterministic code.

## Entry 7: twelve ideas, five branches, one contract

After the backbone landed, twelve follow-on ideas were built in parallel: five git worktrees in this repo plus one in the tools repo, each on its own branch from the same commit. Each workstream wrote its own entry:

- [Published contracts and the Events MCP](entries/contract-mcp.md): ideas 1 and 2
- [Job facts, filters, and evals](entries/job-facts.md): ideas 5 and 11
- [Event relevance, dedupe, and broad feeds](entries/event-ai.md): ideas 4 and 6
- [Typed changes, new-this-week, and failure triage](entries/changes-triage.md): ideas 3 and 10
- [Organizer self-serve sources and the schema-driven admin form](entries/organizer-sources.md): ideas 8 and 12
- Opportunities verifier and quoted resume matches: ideas 7 and 9, in the tools repo at `docs/grounded-evidence.md`

**What the merges showed.**
- Three branches independently turned the event feed config from a TS interface into a zod schema, and two turned the source-ledger run into one. The idea spreads on its own once one type is a schema: everything next to it wants to be one too.
- Every conflict was two schemas for the same thing, never two ideas about behavior. Resolving each one meant combining the fields into one schema. The worst file was `schema.ts`: one branch added `.describe()` text for the published JSON Schema, the other added `.meta({ title, description })` for the admin form. `meta` covers both uses, so the merged field feeds the public contract and the generated form from the same line.
- A new field shows every place that reads the schema. When `relevance` (set by the classifier) joined `EventSourceRecordSchema`, the form generated from that schema offered it to admins as an editable field. It's now in an explicit `SYSTEM_FIELDS` list: fields in the contract that people can't set.
- Two branches pulled the same date and slug helpers out of `ics.ts` under different names (`localDateTimeRange` vs `dateTimeRange`, `slug` vs `eventSlug`). One set of names was kept and the callers renamed.
- `refresh-events.ts` was rewritten by both the relevance branch and the registry branch. The merge keeps one reader (`readEventFeed`, now with Squarespace), then relevance classification, then the Firestore registry, then dedupe.

**Result.** The fully merged tree passes 2,453 tests across 354 files, typechecks under both configs, and lints clean. A live dry run: 9 community feeds healthy. The erie.gov page and the three broad feeds are skipped because there's no key; they have 271 events waiting for a relevance verdict. The Firestore registry is skipped because there are no credentials. Each skip keeps the source's previous records, so nothing is lost.

## Entry 8: Jev classifies jobs

[Jev decides, the quote checker still owns the facts](entries/jev-jobs.md). Typed Jev decisions for degree, work mode, seniority, and builder fit sit next to the quote-backed facts on the job contract, behind gates read off a calibration table from 41 hand-labeled postings. A full classification of 1,247 jobs took 62 seconds and 1.38M input tokens. A cached rerun took 48 calls. "No degree required" went from matching 0 jobs to 114.

## Entry 9: Jev triage, a shared host throttle, and the job contract

See [entries/jev-ops.md](entries/jev-ops.md). Triage now asks Jev to choose a cause from a typed runbook and to score severity, with rules as the fallback. Four Workday tenants turned out to share one rate limit on wd5 (32 HTTP 429s before, 0 after a shared per-host throttle). Jobs got `/schemas/job.json` and MCP output schemas.

## Entry 10: Jev decides, code publishes

[entries/jev-events.md](entries/jev-events.md). Every event decision moves to Jev, TypeSafe's calibrated decision model: broad-calendar relevance, duplicate merging, builder-fit ranking, and spam screening for organizer submissions. Each one has a reviewed threshold object calibrated on committed, hand-labeled live data. The keyword pre-filter was removed after it was shown to drop 8 real builder events. First keyed run: 870 Jev calls, about 721K tokens, p50 169 ms, about $0.03, and 65 broad-calendar events published with 83 held for review.

## Entry 11: code proposes, Jev picks

[entries/propose-pick.md](entries/propose-pick.md). Description facts come back without an extractor. Code proposes every money amount, "N years" phrase, vocabulary skill, and calendar date as an exact span, Jev answers a yes/no per span, and a floor-plus-margin rule tuned on labeled data picks. On 25 held-out postings, pay reached 90.9% precision and 100% recall, and experience and deadline were 100/100. A cold refresh took 2,225 Jev calls (about $0.06 of input) and added pay to 827 jobs, experience to 680, skills to 546, and deadlines to 33. The OpenAI job path is gone.

## Entry 12: event pages without OpenAI

[entries/pages-no-openai.md](entries/pages-no-openai.md). The page is split into blocks. Jev decides which blocks are events and picks each field from spans code proposes (chrono-node for dates); code still computes dates from monthly rules. Project Field became typed Jev decisions shown with fixed, reviewed copy.
- 34 of 34 events found across 6 real pages.
- The erie.gov page publishes 12 events.

## Entry 13: search that answers with postings

[entries/search-postings.md](entries/search-postings.md). Search ranks and judges individual postings, then groups them under their employer ("27 of 139 openings match"). Each result shows "why this matched" chips, with Jev decisions drawn dashed. It asks one fixed-copy clarifying question, and only when the answer would change what's on screen.
- Relevance of good matches went from about 0.5 (judging whole employers) to 0.9 or higher (judging postings).

## Entry 14: alerts and demand

[entries/alerts-demand.md](entries/alerts-demand.md).
- Saved searches are re-scored every day against newly published jobs and events and sent as one digest per person, with fixed copy and an unsubscribe link.
- Search demand is logged as typed intents only; free text keeps only words the site publishes, so a name or address someone types is never stored. Do Not Track and Global Privacy Control turn logging off.
- Zero-result demand appears in the admin area, for example: "weekend maker events: 4 searches, 1 result".

**Integration.** After these four branches merged with the other session's organization work:
- OpenAI was deleted from the codebase entirely.
- Production deploys now ship prebuilt output from outside the git checkout. Vercel had been blocking deploys whose commit author, the snapshot bot, isn't a team member.
- The full suite passes: 2,596 tests.
