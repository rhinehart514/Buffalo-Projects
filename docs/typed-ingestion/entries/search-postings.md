# Entry 11: search that answers with postings, says why, and asks when unsure

Branch `feat/search-postings`. Continues [jev-search.md](jev-search.md), which moved Map search onto Jev, and [jev-jobs.md](jev-jobs.md), which gave every posting gated classifications for degree, work mode, and seniority. Same thesis: code reads and checks, Jev decides only what code can't, and nothing shown is generated text.

## Starting point

The live demo on main showed Jev interpreting well (0.3 to 1 s), but:

- **Results were organizations.** "healthcare jobs" answered "Roswell Park: 139 open roles". Jev judged the employer, with up to three matching openings folded into its description, so a filter like "no degree" or a pay floor never surfaced the posting that satisfied it.
- **Few results, middling relevance.** Most searches returned one to three organizations, with relevance between 0.4 and 0.65.
- **Explanations were prose templates.** `why` and `gaps` were code-written sentences ("Classified as not requiring a degree"). An agent couldn't tell which criterion a sentence was about.
- **The map UI didn't call the search at all.** The composer filtered the field by text; `/api/map/search` served only the MCP.

## Decision 1: rank postings, show organizations

Ranking now happens per posting. `rankPublicMapItems` returns one hit for each matching posting (plus one for each event or place). The rerank judges postings, and `searchResults.ts` then groups them under their organization:

```ts
{ kind: "organization", id, title, totalOpenings, matchingOpenings,
  postings: [{ id, title, pay, location, relevance, checks }] }
```

The organization stays the map identity, so markers didn't change. The rail shows "27 of 139 openings match" and lists the best five.

**One employer can't fill the judged pool.** Roswell Park has 139 healthcare postings that all score the same. Without a cap, the 40-slot judged pool would hold nothing else. `RERANK.perOrganization = 3` limits how many postings from one organization Jev judges. Unjudged postings keep their deterministic order behind the judged ones and still count toward `matchingOpenings`.

## Decision 2: "why this matched" is a typed list, not a sentence

Each posting or event carries `checks: { criterion, label, status: met | unmet | unknown, basis: posting | classified | judged | null }[]`.

- **Code checks the typed criteria:** sector, work mode, schedule, no degree, entry-level, pay floor, and place. It uses the attributed readers from the job contract (a posting fact first, then a gated classification), so the basis is just passed through.
- **"Unknown" is a status, not a failure.** "Pay not stated" and "Degree not stated" are fixed copy for a posting that doesn't say. A silent posting never reads as "no".
- **Jev judges only soft criteria nothing published settles:** entry-level when the posting states no level, beginner-friendly for events, and topic fit. Each is a noul in the same rerank call as the relevance score (no extra request). Each is gated at 0.7/0.3, and an unsure answer adds no chip.
- The UI draws dashed chips for `classified` and `judged`, and the screen-reader text names the basis.

**A finding the checks forced.** Writing the pay-floor check showed that "jobs that pay at least 60k" read "pay" as a role word. Before this, the query required "pay" to appear in the posting. It's now a stop word.

**A senior level counts against an entry-level request.** Now that seniority is on the opening, a stated or classified senior level scores -40 (a strong signal, not a filter). "entry level remote software jobs" no longer puts a "Lead Developer" first.

## Decision 3: ask only when the doubt changes what you see

Jev's calibrated probabilities make "unsure" measurable. A question is asked only for a decision that would filter visible results: jobs vs events when both layers are on, and work style or entry-level when jobs are in play. The copy for every question and option is fixed in the contract, and the person's answer comes back as an explicit filter.

**The first rule asked too much.** It asked about work style whenever any work mode landed unsure. Live probabilities showed why that was wrong:

| Query | onsite | hybrid | remote |
|---|---|---|---|
| healthcare jobs | 0.31 | 0.05 | 0.05 |
| nursing jobs | 0.47 | 0.07 | 0.06 |
| jobs that pay at least 60k near amherst | 0.27 | 0.05 | 0.04 |
| remote | 0.06 | 0.10 | **0.53** |
| entry level remote software jobs | 0.03 | 0.04 | **0.79 / 0.80** |

Jev leans "on site" for any job request. That's the same physical-work habit [jev-jobs.md](jev-jobs.md) found in the classifier, and it isn't doubt about what the person asked for. Now the only work style Jev asks about is one the person typed, and only when its probability is in a 0.3 to 0.7 clarify band. The band is separate from the 0.8 filter gate, because "remote" in "entry level remote software jobs" scored 0.79 on one run and 0.80 on the next. That's a yes, not a question.

## Decision 4: agents get the same understanding

- **Jobs MCP `search_jobs`:** `query` is now plain language. It runs the same interpretation and maps only what a filter can express: words the person typed (never the parser's expansions), one sector or work mode, a place, an annual pay floor, and no degree. It returns them as `interpreted: { mode, interpretation, filters }`, and explicit filters win. Entry-level stays a preference and is left to an explicit `seniority`: the local parser reads "no degree" as entry-level too, and as a hard filter it cut "healthcare jobs with no degree" from 33 postings to 4.
- **The pay floor is annual.** `minAnnualPay` compares pay converted to a year, so an hourly posting and an annual one meet the same floor.
- **Map MCP `find_what_matters`:** returns the search contract itself (filters, clarification, grouped results, checks) with absolute URLs, and accepts `clarified` answers. Its output schema is `PublicSearchResponseSchema` with two fields omitted.

## Live results (dev server, real data, 2026-09-25)

Interpretation plus rerank took **0.59 to 1.07 s per search**. The first request of a run took 1.4 to 1.7 s (cold).

| Query | Before (main) | After |
|---|---|---|
| entry level remote software jobs | ACV Auctions and Peeva as organizations, both partial fits (0.55, 0.50) | ACV Auctions, 4 of 35 openings: Analyst I, HRIS (0.56) ✓ Technology ✓ Remote ✓ Entry-level (classified); Software Engineer IV ✗ Entry-level (judged). No question: remote 0.79 is in the band's "yes". |
| healthcare jobs | Roswell Park: 139 open roles | Roswell Park, 139 of 139, top posting 0.92 |
| … then "what about ones with no degree?" | the same organization | **27 of 139**: Clinical Laboratory Assistant I (0.64) ✓ Healthcare ✓ No degree (classified) ✓ Entry-level (classified) |
| maker events this weekend | 3D Printer Certification Class (0.64) | Same event (0.66) ✓ Topic fit (judged). "weekend" is still a word, not a date filter. |
| i want to start a food business | not measured | Small Business Legal Clinic at West Side Bazaar (0.52), Food Industry Center of Excellence Summit (0.39) |
| jobs that pay at least 60k near amherst | "pay" required as a role word | 8 organizations, e.g. Floe 3 of 4 ✓ Pay $60,000+ ✗ Near Amherst. No posting in Amherst discloses pay of $60K or more, and the chips say so. |
| remote | not measured | Asks "Which work style?" (Remote / Hybrid / On site / Any). Choosing "Any" drops the filter. |
| hybrid | not measured | Hybrid jobs at KeyBank (18 of 46, ✓ Hybrid classified), M&T (185 of 244), Moog, and Independent Health, with relevance 0.93 to 0.97. Asked "Jobs or events?" on two of three runs: layer_job landed at 0.21, right on the 0.2 reject edge. |

Relevance for exact matches rose from 0.4-0.65 (organizations) to 0.9+ (postings). Organization-level judging diluted the score: an employer with 139 roles is never "exactly what was asked", but one of its postings can be.

**Not measured:** rerank token counts with the soft-criterion nouls (up to four questions per judged result instead of one). Latency didn't move measurably.

## Verification

- Fake-runner tests cover every path:
  - no key,
  - an exhausted budget,
  - interpretation failure,
  - rerank failure,
  - the per-organization cap,
  - soft checks,
  - clarification materiality and answers,
  - the handler, both MCPs,
  - the UI ask, clarify, and follow-up loop.
- The full suite, `tsc`, and `eslint --max-warnings=0 app src` pass. The only failure is `new-this-week` (date-dependent), which fails the same way on main.

## Blog angle

Group for people, rank for truth. Judging an employer with 139 openings averages away the one posting that fits. Judge the postings and group afterward, and the score stops lying. The same move makes explanations honest: once each criterion is checked against a typed fact with a basis, "why this matched" is a list of checks, not a paragraph, and "unknown" becomes something you can show. And a calibrated model tells you when to ask, but only if you read its table first. Jev's 0.3-0.47 "on site" lean on every job query looked like doubt, and it was really a habit.
