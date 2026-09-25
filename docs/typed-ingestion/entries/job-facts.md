# Entry 7: job facts, and an eval that grades the checker

Branch `feat/job-facts`. It follows Entry 5 (the model reads, code decides) and applies the same rule to job descriptions.

## Step 1: the jobs snapshot gets a contract

**Problem.** `PUBLISHED_JOBS_SNAPSHOT` loaded with `snapshotJson as PublishedJobsSnapshot`. The refresh script read the previous snapshot the same way. The two bootstrap seed files loaded with `as unknown as`.

**Decision.**

- `src/jobs/schema.ts` holds the contract in zod, using strict objects. `PublishedJob`, `JobPosting`, `Compensation`, the enums, and `SourceLedgerRun` are all `z.infer` types now. The hand-written interfaces are gone. Only the untrusted collector input types (`Raw*`) stay in `types.ts`.
- `publishedSnapshot.ts` only loads and parses, the same split as events (`schema.ts` + `data/buffalo-events.ts`). The refresh script imports the schema without parsing the old artifact.
- The refresh parses the previous snapshot and schema-checks the candidate before publishing. `validatePublishedSnapshot` keeps its rules.
- The bootstrap path is deleted: `--bootstrap-only`, `data/43north-jobs.*`, `data/buffalo-jobs.*`, and the runtime-JSON writes in the two research scripts that produced them. A missing snapshot now means the refresh starts from an empty one.
- `PublishedJobsSnapshotSchema` is exported so a route can publish it as JSON Schema later.

**The schema caught nothing on the first parse.** All 709 jobs passed as strict objects. The hand-written types had matched the data. They just weren't enforced.

## Step 2: JobFacts

**The record.** Each published job carries `facts`: `pay`, `degree` (requirement and level), `experience` (min and max years), `workMode`, `seniority`, and `skills`. Every field has a `quote` and an `origin` (`source-field` or `description`). A null field means the posting doesn't say. It never means no. The snapshot moved to schema version 2.

**Structured fields first.** Pay and work mode come from the hiring system when it gives them, with no model involved. That lookup turned up a bug:

- All 235 structured pay ranges in the snapshot (every one from 43North) carry `provenance: "unknown"`.
- `disclosedPayFloor` required `"disclosed"`, so the `minPay` filter on `/api/jobs` and in the MCP matched zero jobs.
- The pay fact treats a source field as disclosed unless it is marked estimated. The filters now read the fact.

**Extraction.** `factExtraction.ts` follows `pageEvents.ts`. The model gets `TITLE:` plus the description as Markdown, and every field is `grounded()`. `verifyJobFacts` keeps a claim only when the quote is in the posting (`isQuoted`) and actually says the value:

- **Pay:** the quote contains each amount, parsed as numbers, so `$85K`, `85,000`, and `85000.00` all match. It also states a currency. A period the quote names must agree with the claim. A period it leaves out is accepted only when the size makes it obvious (15,000 or more a year, 200 or less an hour). The amount must also fall inside per-period plausibility bounds.
- **Degree:** the quote names the level (bare "MS" or "BA" only counts next to "degree" or "in", so "MS Office" is not a master's). "Required" is refused when the quote says preferred or equivalent. "Not required" and "preferred" need the words.
- **Experience:** the quote says "years" and names the numbers, as digits or as words ("Four (4) years").
- **Work mode, seniority, skills:** the quote names the value. A skill must appear in its own quote and be a clean tag.

**The refresh.** `factsRefresh.ts` runs every description through `extractFromSource`, whose content-hash cache (`.cache/extractions`) makes an unchanged description free. A budgeted `create` wrapper does the rest:

- The cache is always read first.
- The model is called at most 150 times per run.
- With no `OPENAI_API_KEY`, or once the budget is spent, the wrapper throws a typed skip. The job then keeps the description facts from the previous snapshot.

Descriptions are still dropped before publishing. Facts are the only part of a description that reaches the snapshot. The report gains `facts`: model calls, cache hits, skips, tokens, rejection count with 50 samples, and per-field coverage.

Live dry run, no key: 22 Independent Health descriptions, 22 skipped, snapshot valid.

## Step 3: using the facts

- `matchesFactFilters` in `facts.ts` is the one filter used by `/api/jobs`, `searchPublishedJobs`, and the jobs MCP `search_jobs`. It covers work mode, minimum pay and period, `payDisclosed`, `noDegreeRequired`, and `skill`. The API and MCP responses carry `facts` with quotes.
- On the jobs map search, "no degree" is detected from the person's own words, not from the AI intent, so the AI contract didn't change. It becomes a required criterion that only postings stating it satisfy. Skill tags count as role evidence ("figma jobs"). Pay and work mode read from facts.
- `noDegreeRequired` covers postings that call a degree not required or only preferred, let experience substitute, or ask for high school at most. Labeling TEGNA's "bachelor's degree … preferred — equivalent experience considered" is what widened it from "not required" alone.
- `projectMatches.ts` was left alone because it has uncommitted work in the main checkout. `skillTags(job)` is ready for it.

## Step 4: the eval (#11)

**Fixtures.** 10 real postings from 6 hiring systems (NYPA, Rich Products, TEGNA, Independent Health, Roswell Park, UB), read through the existing collectors and trimmed to what the model sees. Expected facts were verified by hand. The recordings use the extraction cache format, one `<cacheKey>.json` per posting. Vitest replays them with no key. `pnpm jobs:eval --live` calls the model and rewrites them.

**The recordings are synthetic.** No key was available, so they're hand-written plausible answers with 11 planted mistakes:

|                         | Precision | Recall | FP  |
| ----------------------- | --------- | ------ | --- |
| Model taken at its word | 80.0%     | 90.6%  | 12  |
| After verification      | 94.1%     | 90.6%  | 3   |

- All 9 catchable mistakes were rejected, and no correct claim was lost (48 true positives both ways).
- Pay, degree, and experience reach 100% precision after verification.
- 2 mistakes survive, and the test pins them as known limits:
  - "hybrid" quoted from "cloud infrastructure across hybrid and multi-cloud environments".
  - "executive" quoted from the title "Broadcast Director".

A quote check proves the model read a word. It can't prove it read the word correctly.

**Gotchas found while labeling:**

- Rich Products' descriptions open with "annual sales of $5.9 billion". A pay claim of 5.9 a year passes the quote, number, currency ("$"), and period ("annual") checks. The fix is per-period plausibility bounds (for example, 10,000 to 5,000,000 a year).
- NYPA's security guard posting says "remote gate operation", which a naive work-mode check would accept as remote. The golden set records it as unstated. The synthetic recordings don't test it.
- Rich's pay lines use non-breaking spaces (`$16.00\xa0-\xa0$16.00`). `isQuoted` folds them through NFKC, so a model quote typed with normal spaces still matches.
- Rich labels every pay line "Annual Range/Hourly Rate" whatever the period. The amount decides.
- NYPA calls its posted salary range "estimated". It's the employer's own posted range, so it's labeled as disclosed pay.
- Vitest runs in jsdom here, where `import.meta.url` isn't a `file:` URL. The fixture path is resolved from the working directory instead.

## Backfill numbers

Full live dry run of all sources, no key: 709 → 1,304 published (+692/−97, mostly entries 2 and 6 landing), validation clean. 945 of those jobs had a description at refresh time. 43North, the biggest board, supplies none. Pay coverage from structured fields is 245 and work mode is 453. At 150 model calls per run, the first backfill takes about 7 daily runs. After that, a run costs only new or changed descriptions. No live token numbers yet, because no key was available.

## Blog angle

A grounding check has to be measured too. The eval scores two things on the same answers: the model taken at its word, and what survives code. The gap between them is what verification is worth, here 80% to 94% precision with no recall cost. The misreads that survive are the list of checks still to build. Planting mistakes you know should be caught is how you find out whether the checker works before a real model ever runs.
