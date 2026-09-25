# Job facts labeled set

Fixtures for `src/jobs/factsEval.ts`, which scores description facts read by
propose-and-pick (`src/jobs/descriptionFacts.ts`): pay, minimum years of
experience, application deadline, and skills with their requirement.

## postings/

52 real job descriptions from 15 sources, all read through the existing
collectors on 2026-09-25:

- Ten golden postings from the first job-facts set (NYPA, Rich Products,
  TEGNA, Independent Health, Roswell Park, UB). Their descriptions were
  trimmed by hand then; the trims removed boilerplate only. These ten also
  carry `classes`, the degree, work mode, and seniority labels that
  `classificationEval.ts` scores.
- 37 postings from the live refresh, chosen because they have several money
  spans, several "N years" phrases, many skill mentions, or a date: General
  Mills, Independent Health, Integer, KeyBank, M&T, Moog, NYPA, Northrop
  Grumman, Rich Products, Roswell Park, Seneca, SUNY Erie, Tops, UB, and
  TEGNA. `description` is the full collected Markdown (`factsMarkdown`),
  untrimmed, so every decoy is still there.
- Five NYPA postings outside Western New York whose salary range depends on
  location ("$160,000-$200,000 in Albany and $184,000-$230,000 in White
  Plains"). `location` is what the collector reported.

## Labels

`expected` holds what a careful reader would publish. Labels were written
from the text before any Jev answer was recorded.

- `pay`: the pay offered for the posted job, with its period. A single
  amount introduced as "starting" is a minimum (`max: null`); the scorer
  treats a single amount and a range of one as equal. Bonuses, shift
  differentials, company revenue, and first-year earnings "inclusive of
  overtime" are not pay. A posting that lists different rates for two titles
  (Roswell's Assistant/Associate Counsel, Clinical Center Associate II/Senior,
  Tops' selector training rates) is labeled `null`: either rate alone misstates
  the other title. Where ranges differ by location, the range for the
  posting's location is the pay.
- `experience`: the smallest number of years of work experience the posting
  names as required or preferred on any path ("5 years with a BS, 3 with an
  MS, or 0 with a PhD" is 0). Ages, degree lengths, probation periods,
  clearance windows, and company history are not experience.
- `deadline`: the last day to apply, only when the posting states it
  ("Posting Closing Date", "Job Posting Expiration Date"). A bonus window,
  an open-interview day, or a class start date is not a deadline.
- `skills`: every term from `JOB_SKILL_VOCABULARY` the posting uses as a
  skill, with `required` (listed under requirements or minimum/basic
  qualifications), `preferred` (preferred, ideal, a plus), or `mentioned`
  (duties only). A term used in another sense is not a skill: "SAP methods"
  (statutory accounting), "CPT, OPT" (work authorization), "first aid
  supplies".

The golden set's skills were relabeled to vocabulary tags when the
vocabulary was written, and the vocabulary includes the broadcast tools
TEGNA names. Skill recall is therefore bounded by the vocabulary: a skill it
does not list cannot be proposed, found, or scored.

## recordings/

Jev answers in the decision-cache format (`jevCacheKey`: model, state,
questions), one file per field request. Replay needs no key. Changing a
question, a candidate generator, a fixture, or the model changes the key, and
replay fails with "No Jev recording" until someone runs
`pnpm jobs:eval --live` with `TYPESAFE_API_KEY`. That also re-records the
classification set; restore its recordings if its questions did not change.
After a live run, check the floors in `src/jobs/__tests__/factsEval.test.ts`
and re-tune `JOB_FACT_RULES` in `src/jobs/decisionGates.ts` from the printed
tuned rules.
