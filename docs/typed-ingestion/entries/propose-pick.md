# Entry 11: code proposes, Jev picks

Branch `feat/propose`. It follows Entry 8 (Jev decides, the quote checker owns the facts) and closes the gap that entry left open: no OpenAI key will ever exist, so the quote-checked extractor never ran and every description fact stayed empty.

**Policy.** Jev can't write, quote, or do arithmetic. It can answer yes/no and choice questions about text it's shown. So code finds every span that could be the answer, Jev says which one is, and code parses the published value from that exact span.

## Step 1: `src/services/propose.ts`

- **Generators** return `{id, text, start, end, context, section}`. `text` and `context` are exact slices of the source. `section` is the nearest heading above the span.
  - Money: amounts and ranges read from Markdown, never raw HTML (`$102,000-<span>$128,000` broke the prototype). The upper bound may drop its `$` (`$136,000-170,000`), a unit may sit between the bounds (`$55/hour - $65/hour`), and `billion`/`K` scale the amount.
  - Years: digits, words, and parentheticals (`Four (4) years`, `2 to 3 years`, `5+ years`). `4-year degree` doesn't match.
  - Vocabulary terms: every mention, not just the first. The longest term wins at one spot.
  - Dates: `chrono-node` in strict mode, kept only when the phrase names a month or is fully numeric. Plain chrono proposed "the M" (from M&T) 193 times, and "within 10 days" and "24/7" also parsed as dates.
- **Context.** A short line (`$27.20`) also takes the lines above it, up to and including a heading (`Salary Starting Rate:`).
- **`scoreCandidates`** makes one cached `decide()` request per field. The state is the job plus `{cN: {section, text}}`. The questions are a yes/no per span, plus an optional preference and an optional typed choice.
- **`selectOne`** needs the winner to reach `floor` and to lead every span with a *different value* by `margin`. The same value stated twice doesn't compete with itself. When a preference was asked and an accepted span has it, only preferred spans compete.
- **`selectEach`** keeps every span at or above the floor.
- **`pick()`** asks and selects in one call. Tests use fake runners (14 tests).

## Step 2: job facts, schema v4

`src/jobs/descriptionFacts.ts` asks up to four requests per posting and skips any field with no candidates:

- **Pay:** is this the pay offered for this job; which period (`PAY_PERIODS`); does it apply to this job's location. Code takes the most probable period under which every amount is plausible, so revenue and purchase limits fail. "Starting"/"up to" next to a single amount make it a min or max.
- **Experience:** is this a number of years of experience applicants need. Every accepted span is a path, and the fact is the least any path asks.
- **Skills:** 150 tags in `src/jobs/skills.ts`. Words that are also product names (Excel, Word, Epic, SAS) only match capitalized. Each mention gets a yes/no plus required, preferred, or mentioned. Each tag keeps the strongest requirement across its mentions.
- **Deadline:** is this the last day to apply.

Contract changes:
- `facts` drops `degree` and `seniority`. Only the OpenAI path filled them, and Jev classifications carry both.
- `skills` gains `requirement`.
- New `deadline` fact: the hiring-system field first, the description second. The job page, API, MCP, change feed, and CSV read `jobDeadline()`. Expiry still uses only the hiring-system field, so a misread can't hide a live job.
- Snapshot version 4, migrated deterministically: all 1,528 jobs had those fields null.
- `factExtraction.ts` and the OpenAI budget are deleted, with no fallback.

## Step 3: the eval

**Fixtures.** 52 postings from 15 sources:
- the 10 golden postings, relabeled to vocabulary skills;
- 37 live ones chosen for several money spans, year phrases, skills, or dates;
- 5 NYPA postings whose salary depends on location.

Labels were written from the text before any Jev answer was recorded (rules in the fixtures README). The recordings replay in CI, and `pnpm jobs:eval --live` re-records.

**First live run.** Presence was already good (pay 97/92, experience 100/100, skills 99/99 precision/recall). But only 62% of found skills had the right requirement: Jev saw "Experience with JIRA" without the "Preferred Qualifications" heading above it. Adding `section` raised that to 94.6% without touching the other fields.

**Tuning.** `tuneRules` grid-searches floor × margin per field for the best F0.5 and keeps the *strictest* tied rule, because live postings carry more decoys than labeled ones. The first hash split put all 5 labeled deadlines in the held-out half, so the split is now stratified by deadline. Tuned on 27 postings:

```
pay {floor 0.3, margin 0.05}  experience {0.5}  skills {0.3}  deadline {0.8, margin 0.3}
```

**Held out** (25 postings, tuned rules, committed recordings):

| field | precision | recall | n (labeled) |
|---|---|---|---|
| pay | 90.9% | 100% | 20 |
| experience | 100% | 100% | 19 |
| deadline | 100% | 100% | 2 |
| skills | 97.8% | 100% | 45 |
| skill requirement right | 97.8% | | 45 |

All 52: pay 95.7/100, experience 100/100, deadline 100/100, skills 98.9/100, requirement 94.7%.

**Calibration** (spans scored; "rate" is the share that are the labeled value):

| p | pay spans | rate | skill mentions | rate | date spans | rate |
|---|---|---|---|---|---|---|
| 0.00-0.20 | 25 | 0% | 1 | 0% | 7 | 0% |
| 0.20-0.50 | 12 | 33% | 6 | 100% | 0 | - |
| 0.50-0.70 | 9 | 33% | 10 | 100% | 0 | - |
| 0.70-0.90 | 37 | 86% | 44 | 98% | 5 | 80% |
| 0.90-1.00 | 10 | 100% | 88 | 100% | 1 | 100% |

- Decoys sit below 0.2: "$5.9 billion", "$2 billion spend", "$3,500 sign-on bonus", "18 years of age", "within 10 years".
- Pay in the 0.2-0.7 band is where two plausible ranges split the mass. The absolute number there means little, which is why the rule is a margin and not a cutoff.
- Location: all 5 multi-location NYPA postings publish the right range, including Syracuse read as "Upstate".

**Remaining errors.**
- Two postings list rates for two titles (Roswell "Assistant $115,283 / Associate $145,685"). Jev picks the lower one past the margin. The labels say null.
- "GAAP and SAP methods" (statutory accounting) is accepted as the SAP skill.
- "Competent in the use of Microsoft Office" under a KSA heading reads as mentioned, not required.
- Live only: Moog's bonus window ("submit their application between July 20 and November 30, 2026") publishes as a deadline on 2 postings. The labeled Moog posting scored just under the tuned floor.

## Step 4: the refresh

`refreshJobFacts` runs over `mapLimited` (20 in flight) with the shared 1,200/min limiter and the same decision cache as classification. When there's no runner and no cached answer, or a call fails, the job keeps its previous facts. The report adds calls, tokens, wall time, per-field `gained`, and coverage.

**Live full dry run, 2026-09-25** (1,532 jobs published, validation clean):

| | cold | warm |
|---|---|---|
| descriptions read | 1,198 | 1,013 (KeyBank, Roswell retained after source errors) |
| Jev calls | 2,225 | 0 (1,741 cache hits) |
| input / output tokens | 1,506,693 / 231,172 | 0 |
| facts wall time | 111.5 s | 3.9 s |
| whole run | 9 min 2 s (collection dominates) | 9 min 31 s |

**Coverage gained** (cold run): pay +827 (1,063 with pay, up from 236 hiring-system fields), experience +680, skills +546, deadline +33. Before this, every one of these was 0 from descriptions.

- Published periods: 445 year, 378 hour. No annualized pay fell outside $20K-$400K.
- 31 of the 33 deadlines are stated closing or expiration dates (23 KeyBank, 7 SUNY Erie, 1 UB search). 2 are Moog's bonus window. Several KeyBank expiration dates are already past while the posting is still listed; expiry ignores description facts.
- Cost: about 1,258 input tokens per posting. At $42 per billion input tokens, the cold run's input is **$0.063**. Output pricing isn't published.

**Workflows:** no change is needed. `jobs-refresh.yml` already passes `TYPESAFE_API_KEY` and persists `.cache/extractions`, which now holds the fact decisions too.

## Surprises

- The section heading was worth 32 points of requirement accuracy and nothing else. Jev's reading of "Experience with JIRA" depends entirely on which heading it sits under.
- Tuning is unstable at this size. Two live recordings of the same fixtures tuned pay to {0.5, 0.3} and then {0.3, 0.05}. With 20-25 labeled values per field, the rule is weakly identified, which is why ties resolve to the strictest rule.
- Workday descriptions carry literal `&#xa;` entities into quotes (KeyBank). Decoding them changes every classification cache key, so it's left for a follow-up.

## Blog angle

A decision model can't extract, but it doesn't need to. Hand it the candidates, and extraction becomes a series of multiple-choice questions whose answers are already exact quotes. The generator bounds recall, the model decides relevance, and code owns every number. The calibration table shows where the rule has to be relative: when two answers are both plausible, Jev splits its confidence between them, so "clearly ahead of the rest" is the signal, not "above 0.8".
