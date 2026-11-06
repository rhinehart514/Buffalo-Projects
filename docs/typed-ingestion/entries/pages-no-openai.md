# Entry 11: reading pages without a generative model

Branch `feat/pages-no-openai`. Policy from here on: no OpenAI key will ever exist. Jev (TypeSafe) answers choice, score, and yes/no questions with calibrated probabilities. It can't write, extract, or quote. So every place that asked OpenAI to produce text now has code propose the candidate text and Jev choose among it.

Three OpenAI uses moved in this branch: page event reading, the relevance reason quote, and Project Field. Job facts are moving on a parallel branch.

## Page events: code proposes spans, Jev picks

Erie County's business events page has no calendar feed and no schema.org markup. Until now it was read by an OpenAI extraction that never ran, so the page was skipped on every refresh.

**Pipeline** (`src/events/page{Blocks,Candidates,Pick,Events}.ts`):

1. **Blocks.** The page's Markdown is split at headings. Two layout rules came from real pages:
   - A heading that is only a date or time ("#### Saturday, October 3" on Wix) is content, not a new block.
   - A lone date just above a heading belongs to the heading below it. WordPress cards put "October 21, 2026" above the title. Squarespace splits it over two lines ("Sep", "25").
   - A section whose list items or table rows each carry a date is split into one block per item.
2. **Candidates.** Every field value is an exact span of the block, and code parses it:
   - dates and times with chrono-node (strict mode), with link targets blanked out so URLs can't supply dates;
   - "10:00 AM 12:00 PM" (Squarespace) joined into one range;
   - monthly rules ("third Wednesday of every month") with one regex; code computes the dates;
   - venues: address-shaped lines with their name and city lines, "Location:" lines, text before a map link, short "Virtual"/"Online" lines, and registered places;
   - titles: the heading, the first bold phrase, and the first line;
   - links in the block on the feed's allowed hosts.
3. **One Jev request per block**, and only for blocks with at least one date or rule. Erie's 12 blocks cost 6 calls; the four articles cost nothing.
   - The block's kind is a choice: `single`, `recurring`, `course`, or `none`.
   - Title, time, rule, venue, and link are each a choice over the candidates plus `none`.
   - Each date is a yes/no.
4. **Code decides.**
   - A block is an event at P(single) + P(recurring) >= 0.75.
   - A field takes Jev's top option at >= 0.6. A choice's probabilities sum to 1, so 0.6 also guarantees a 0.2 lead over the runner-up.
   - The organizer preview shows the picked span for each field ("Page says ...").

## Accuracy on six real pages

Six pages were captured on Sept 25 and labeled by hand. Jev's answers are recorded in the decision-cache format, so tests replay them. `pnpm events:page-eval --live` re-records.

| Page | Platform | Events | Found | Time right | Venue right | Extra |
|---|---|---|---|---|---|---|
| Erie County business events | custom CMS | 12 (4 monthly clinics x 3) | 12 | 12 | 12 | 0 |
| WNY Venture forum | Fission CMS detail page | 1 | 1 | 1 | 1 | 0 |
| WNY Land Conservancy | Wix | 2 | 2 | 2 | 2 | 0 |
| Launch NY events | WordPress | 6 | 6 | 6 | n/a (no venue on page) | 0 |
| WNY Law Center | Squarespace list | 13 | 13 | 13 | 13 | 0 |
| WNY Women's Foundation | Duda (no dates) | 0 | 0 | | | 0 |
| **Total** | | **34** | **34** | **34** | **28/28** | **0** |

- Skipped correctly: Erie's 11-week fellowship and 8-week SCOPE course (both `course` at 1.00) and Launch NY's "SCOPE 8-Week Program" (`course` at 0.93).
- Four recordings of past talks on the Wix page were ruled out by kind (event probability 0.26 to 0.52). The fifth was read as a single event dated Aug 2024 and dropped as past.
- Cost: 34 calls, 37.7K input and 5.7K output tokens, about $0.002.

## Yes/no per candidate didn't work for titles

The first version asked one yes/no question per candidate, as the plan said. It found 22 of 34 events. All 12 misses were Erie's clinics.

- The heading "Business Law Advice at WEDI" scored 0.92.
- The tagline under it, "Free Business Law Advice", scored 0.89.
- The margin rule (0.2) correctly refused to pick either.

Each yes/no question is answered on its own, and the tagline is, taken alone, a fine name for a clinic. Rewording the question ("the name that sets this event apart from the others on the page") moved the pair to 0.85 and 0.74, which is still inside the margin, and found 28 of 34.

A choice makes the candidates compete. The same pairs came out 0.87 to 0.95 for the heading and 0.05 to 0.13 for the tagline, and the result was 34 of 34. Dates stay yes/no because an event can have several.

## Relevance quotes

Accepted broad-calendar events used to get a reason quote from OpenAI, checked against the listing. Now:

- Code splits the listing into lines and sentences (8 to 300 characters, at most 12).
- Jev chooses one of them or `none`.
- A quote is always real text by construction, so `verifiedQuote` and the batched OpenAI verdicts are deleted.
- On the live run this cost 57 calls for the accepted events. They are cached like every other decision.

## Project Field

`/api/project-field` asked OpenAI for prose: why each record matters, uncertainties, and move titles and rationales. A regex evaluator then policed that prose for invented relationships and action verbs. With no key, the route always answered 503.

Now each admitted candidate (at most 24) gets one Jev request. The state is the person's stated work plus the record's name, summary, and facts.

- **fit**: a choice of `direct`, `supporting`, `conditional`, or `unrelated`. A record is matched at confidence >= 0.6, unless it is `unrelated`.
- **impact** and **effort**: expected scores on a 0 to 2 rubric, shown as high at >= 1.4 and medium at >= 0.7.
- **capability**: a choice, asked only when a record has more than one. Today every record has exactly one.
- **timing**: computed by code from the record's own date (14 and 60 days). An opening with no deadline counts as "soon".
- **moves**: at most three, ordered by impact, then timing, then effort.

The first version asked for impact and timing as three-way choices. On a live probe their confidences came back at 0.1 to 0.6, so no move ever passed a confidence gate. Expected scores rank without a gate, and timing is date arithmetic, which Jev reads poorly.

**What changed for users.** The Brief (the route's Markdown and projections) shows fixed, reviewed copy for each decision value (`src/intelligence/projectField/copy.ts`). "Why it may matter" is now one of three fit sentences instead of a generated one. There are no per-record uncertainty lines; the `conditional` copy says to check the source. Move titles come from the capability kind ("Inspect the published record"). The interpretation and projections lost `whyItMatters`, `uncertainties`, `title`, `rationale`, and `uncertainty`. The prose evaluator (`src/evals/projectField`) is deleted, because nothing it checked can be produced anymore. No page in the app calls this route today, so the change shows up only in the route's JSON and Markdown.

**Live probe, three intents** (70 calls, 56K tokens, about 0.7 s for 24 candidates at concurrency 6):

- "Learning React, first frontend job": Frontend Developer (0.83), Front End Developer (0.87), Junior Developer (0.69), and Mid-Level Front-End (0.61) are `direct`. Nurse and banking audit roles came back `unrelated` at 0.99 to 1.00.
- "Hardware startup, prototyping and investors": 17 matches, all `supporting`: 43North, the WNYVA forum, and investor events.
- "Food truck permits": 1 match out of 24 lexical candidates (the food industry summit). The keyword selector feeds it mostly "Business ..." job titles, and Jev refuses them.

These thresholds are not calibrated on labeled intents; the code says so next to the gate.

## Live refresh (2026-09-25, `--dry-run`, cold cache)

| | Result |
|---|---|
| Erie County page | healthy, 12 events published (4 monthly clinics x 3 dates), 2 courses rejected, 6 Jev calls |
| UB / BECPL / WNYLC | 45 / 13 / 6 published, 70 / 14 / 0 awaiting review |
| Community feeds | 9 healthy, 27 events |
| Records | 280 (204 curated) |
| Dedupe | 6 candidate pairs, all unsure at 0.75 to 0.81 |

The six unsure pairs are new: Erie's clinics now meet the same clinics on the Law Center's calendar and in the curated rows ("Business Law Advice at the Exchange at Beverly Gray" vs "Small Business Clinic"). A person clears them.

| Jev phase | Calls | Cache hits | Tokens |
|---|---|---|---|
| Page events | 6 | 0 | 7,140 |
| Relevance | 684 | 1,493 | 628,632 |
| Relevance quotes | 57 | 7 | 29,241 |
| Dedupe | 6 | 0 | 3,198 |
| Builder fit | 194 | 22 | 97,100 |
| **Total** | **947** | **1,522** | **765,311** |

- Cost: about $0.031.
- Latency: p50 165 ms, p95 230 ms.
- Wall time: 56 s.

## OpenAI removal: what's left and why

Everything in events, relevance, Project Field, the refresh-events script, the privacy page, and `.env.example` is OpenAI-free. `openaiClient.ts`, the `openai` dependency, `openaiClient` tests, and the generative half of `groundedExtraction.ts` (`grounded`, `extractFromSource`, `extractionCacheKey`) are still imported by job facts, which the parallel branch is converting:

- `src/jobs/factExtraction.ts`
- `src/jobs/factsRefresh.ts`
- `src/jobs/factsEval.ts`
- `src/jobs/__tests__/facts.test.ts`
- `scripts/refresh-jobs.ts`
- `scripts/jobs-eval.ts`

Once those land, the rest can go. What has to stay is `isQuoted` and `normalizeForQuote` (the page tests use them), plus `ExtractionCache` and `fileExtractionCache` (every Jev cache).

`citation-monitor/` asks ChatGPT what it says about Buffalo Projects. That's a measurement of another product, not an OpenAI dependency of the app, so it was left alone.

## Surprises

- **chrono's defaults were wrong for pages.**
  - `forwardDate` moved "September 2nd through November 11th" to 2027, because Sept 2 had passed.
  - Casual mode read "today" in a blog paragraph as a date.
  - Strict mode with chrono's closest-year rule fixes both.
- **Platform layouts decided the block rules, not event semantics.** Wix styles dates as headings. Squarespace and WordPress put the date above the title, so a naive heading split hands each event the next event's date. On Squarespace every block had two date candidates, its own and its neighbor's.
- **A floor makes a margin redundant for a choice.** Probabilities that sum to 1 can't have two options at 0.6. The margin parameter was deleted.
- **Reading the page made more work for dedupe, not less.** The county page lists the same Law Center clinics that the Law Center's own calendar lists, so the first real read produced six new unsure pairs.
- **Prettier formats HTML fixtures when you point it at a directory.** The commit hook's glob skips `.html`, but a manual `prettier --write src/events` rewrote a committed fixture. The Markdown didn't change, so the recorded Jev keys still matched.

## Blog angle

- A decision model can read a page if something else holds the pen. Code proposes every span the answer could be, and the model votes. Every published value is text on the page by construction, so there is nothing to quote-check.
- Pick the question type by the shape of the answer. "Which one" is a choice; "which ones" is a yes/no per option. Independent yes/no questions all said yes to a tagline, and a choice put it at 0.1.
- Arithmetic belongs to code even when the model is right there. Dates, monthly rules, and "is this within two weeks" were each a better fit for twenty lines of code than for a question.
- Deleting generated prose deleted its guardrails too. The Project Field evaluator existed to catch invented relationships and "apply now" in model text. With fixed copy per decision, none of those failure modes exist.
