# Job occupations labeled set

Fixtures for `src/jobs/occupationEval.ts`, which scores O\*NET-SOC occupation
coding (`src/jobs/occupationMatch.ts` proposes, `src/jobs/occupationCoding.ts`
has Jev pick).

## postings/

32 real postings from the 2026-09-28 snapshot: 14 technology roles (M&T
Bank, 43North startups, Integer, UB) and 18 others across manufacturing,
health care, banking, retail, food service, gaming, media, trades, and
faculty. `description` is the collected Markdown, cut at 4,000 characters.

`expected` lists every O*NET-SOC 2019 code a careful coder could defend for
the posting's main work, judged from the stored text. Several postings have
more than one: a network engineer can be a network architect or a systems
administrator, and O*NET itself lists "Organizational Change Management
Specialist" under Business Continuity Planners while Management Analysts
fits the duties. An empty list would mean no occupation fits; none do yet.

## recordings/

Jev answers in the decision-cache format (`jevCacheKey`: model, state,
questions). The question includes the proposed codes, so changing the
vendored O\*NET titles, the proposer, the question, a fixture, or the model
changes the key, and replay fails with "No Jev recording" until someone runs
`pnpm jobs:eval --live` with `TYPESAFE_API_KEY`. After a live run, check the
floors in `src/jobs/__tests__/occupationEval.test.ts` and the occupation gate
in `src/jobs/decisionGates.ts`.

The occupation data includes information from the O\*NET 31.0 Database by the
U.S. Department of Labor, Employment and Training Administration (USDOL/ETA),
used under the CC BY 4.0 license (see `ONET_ATTRIBUTION` in
`src/jobs/occupations.ts`).
