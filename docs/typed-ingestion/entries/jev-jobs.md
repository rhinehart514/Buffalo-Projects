# Entry 8: Jev decides, the quote checker still owns the facts

Branch `feat/jev-jobs`. It builds on the shared Jev layer (`src/services/jev.ts`) and applies it to jobs. Jev (TypeSafe, `@typesafe-ai/sdk` 0.6.0) is a decision model: it answers choice, score, and yes/no questions with calibrated probabilities. It cannot quote, extract, or do arithmetic.

**Policy.** Jev decides and classifies. Values shown as facts (pay, years, skills) stay with the quote-checked extractor. No `OPENAI_API_KEY` exists, so that extractor is still skipped. Jev has to be useful on its own.

## Step 1: classifications on the contract

**The record.** Each published job now carries `classified`, next to `facts` and never inside it:

```ts
classified: {
  degree:     { value: "required" | "preferred" | "not_required" | "unstated", confidence } | null,
  workMode:   { value: "onsite" | "hybrid" | "remote" | "unstated", confidence } | null,
  seniority:  { value: "intern" | … | "executive" | "unstated", confidence } | null,
  builderFit: { value: number | null /* 0-1 */, confidence } | null,
}
```

- The labels are the fact enums plus `"unstated"`, so `choiceFromEnum` builds each question from the same zod enum the record uses.
- A null field was never asked. Degree and work mode need a description.
- `value` is Jev's answer only when its confidence passed the gate. Otherwise it publishes as `"unstated"` (or a null builder fit), and `confidence` keeps the miss visible.
- The snapshot moved to schema version 3. The committed snapshot was migrated deterministically: every job gained an empty `classified`, and nothing else changed (4,255 lines added, 1 changed).

**One request per posting.** All four questions go in one `systemOne` call. The state is `{title, employer, listedBy, description}`. Postings without a description (all 302 from 43North, plus sources retained after a 429) get a two-question request: seniority and builder fit from the title and employer. Builder fit ranks the startup board's jobs, and those postings don't carry a description.

**Gates.** All thresholds live in `src/jobs/decisionGates.ts`, with the eval evidence for each one next to it.

**Reads.** `jobWorkMode`, `jobDegree`, and `jobSeniority` return `{value, basis, confidence}`, where basis is `"posting"` (a quote-backed fact or a hiring-system field) or `"classified"`. A posting fact always wins. The no-degree, work-mode, and new seniority filters use these readers, so a gated-out decision can never satisfy a filter. The API, the MCP `search_jobs` tool, and the job page show the basis ("Hybrid (from the posting)", "No degree required (classified)").

## Step 2: the live eval

**Fixtures.** The 10 golden job-facts postings plus 31 newly hand-labeled postings from the live refresh (UB, Buffalo State, Tops, Integer, Northrop, Seneca, Bonadio, General Mills, Independent Health). They were drawn by keyword strata so both traps and positives appear. Labels follow the golden set's rule: only what the posting states. Recordings use the decision-cache format, so `pnpm jobs:eval` replays in CI and `--live` re-records.

**First live run** (41 calls, 68K input tokens):

| field | raw accuracy |
|---|---|
| degree | 90.2% |
| work mode | 61.0% |
| seniority | 73.2% |

The 0.90-0.95 confidence bucket was right 25% of the time.

**What the misses said.**
- Jev reads physical work as "on site". A cleaner, a cook, and a forklift operator all came back `onsite` at 0.8-1.0, although none of those postings says so.
- Three misses were my labels. A social work professorship says "a doctorate in Social Work", which is a requirement. Two postings require a high school diploma but prefer college coursework. Jev said `preferred`, and the question's own wording agreed. I fixed the labels and wrote down why in the fixtures README.
- The fix to the questions was one sentence each: "Choose unstated unless the posting says so in words; do not infer it from the kind of work."

**Second live run**, the committed recordings:

| field | raw acc | published acc | accepted | accepted precision |
|---|---|---|---|---|
| degree | 97.6% | 92.7% | 26/41 | 96.2% |
| work mode | 73.2% | 97.6% | 10/41 | 90.0% |
| seniority | 75.6% | 95.1% | 16/41 | 93.8% |

**Calibration** (top choice, all three fields, n=123):

| confidence | n | accuracy |
|---|---|---|
| 0.00-0.50 | 7 | 28.6% |
| 0.50-0.70 | 8 | 50.0% |
| 0.70-0.80 | 8 | 50.0% |
| 0.80-0.90 | 12 | 58.3% |
| 0.90-0.95 | 15 | 86.7% |
| 0.95-1.00 | 73 | 97.3% |

**Gates chosen from that table.**
- Degree accepts at 0.80: 25 of 26 accepted stated labels are right.
- Work mode accepts at 0.95: 9 of 10 right, and every stated mode is found. The miss is a cleaner marked `onsite` at 0.95.
- Seniority accepts at 0.90: 15 of 16 right. The miss is "Journeyperson" read as `mid`, which the golden set leaves unstated.

**Caveat.** The gates and the question wording were tuned on the same 41 postings, so these numbers are optimistic. The next labeled batch should be held out.

## Step 3: cross-source dedupe

`src/jobs/crossSourceDedupe.ts` proposes pairs with the generic `candidatePairs` module:
- blocked on the employer's first significant word;
- title overlap ≥ 0.75;
- exactly one side from 43North;
- employer-token overlap ≥ 0.5.

Jev answers one `noul("same job posting")` per pair. At or above 0.9 the pair merges and the employer's record is kept. At or below 0.2 both records are kept. Pairs in between are listed in the report for a person.

**Surprise.** The live run found **0 candidate pairs**. The real overlap, 10 Rich Products listings, already shares application URLs, so the exact-URL dedupe catches it. That dedupe preferred the 43North copy, which has no description and carries Rich's annual salaries as hourly pay: "Fulfillment Planner" at **$61,676-$83,444 an hour**. The exact-URL rule now keeps the employer record too. The Jev path is covered by fake-runner tests and waits for a board listing that links somewhere else.

## Step 4: ranking by builder fit

- Builder fit is a 4-level score rubric, from "unrelated to building" to "core builder work: engineering, product, design, research, or an early role at a startup". It publishes as expected score / 3 when confidence is at least 0.5.
- `/new-this-week` lists new jobs by fit.
- `/api/jobs?sort=builder-fit` and MCP `search_jobs {sort: "builder-fit"}` page through the fit order with a shared cursor (`fit`, `postedAt`, `tie`).
- The map's jobs lens gains "Most relevant to builders".
- Sanity check from the live cache: the top of the list is Floe, HeronAI, Bechamo, Mean Guppy, Peeva, and Arbol engineering roles. The bottom is UB program directors and physicians. Average fit is 0.52 on the 43North board (278 rated) and 0.25 across employer sources (859 rated).

## Live numbers (full dry run, 2026-09-25)

| | cold run | next run |
|---|---|---|
| jobs classified | 1,247 (575 with description, 672 title only) | 1,247 |
| Jev calls | 1,247 | 48 |
| cache hits | 0 | 1,199 |
| input / output tokens | 1,377,471 / 165,328 | 49,488 / 8,781 |
| classification wall time | 62.5 s (≤ 20 in flight, 1,200/min spacing) | 3.4 s |
| failures | 48 (disk full while writing the cache, after the call; previous decisions kept) | 0 |

- **Cost.** About 1,105 input tokens per posting. At the published $42 per billion input tokens, the cold run's input costs **$0.058**. Output pricing isn't published on the homepage. No per-run call cap is needed.
- **Gate outcomes** (next run, accept / unsure / reject):
  - degree: 505 / 61 / 9
  - work mode: 259 / 234 / 82
  - seniority: 966 / 213 / 68
  - builder fit: 1,153 / 68 / 26
- **Published values:**
  - degree: 70 not required, 44 preferred, 40 required, 421 unstated
  - work mode: 19 hybrid, 26 on site, 0 remote, 530 unstated
  - seniority: 137 senior, 115 mid, 76 lead, 64 executive, 56 entry, 11 intern, 788 unstated
  - builder fit: 397 at 0, 404 at 0.25, 173 at 0.5, 91 at 0.75, 88 at 1.0, 94 unknown
- **What it bought.** With the extractor skipped, "no degree required" matched **0** jobs. It now matches **114**, every one labeled "classified".

## Blog angle

A calibrated decision model makes the confidence table the design document. The same numbers that showed Jev's 0.95+ answers are right 97% of the time also showed that the gap between 0.80 and 0.95 hides one habit, reading physical work as "on site". The gate goes where the table says, not where a round number feels safe. The model disagreeing with the labels was worth reading too: three times it was right, and the fix was the label.
