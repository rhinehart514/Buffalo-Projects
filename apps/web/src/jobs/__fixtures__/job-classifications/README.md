# Job classifications labeled set

Fixtures for `src/jobs/classificationEval.ts`, which scores Jev's degree,
work mode, and seniority decisions (`src/jobs/classify.ts`). The eval also
scores the ten golden postings in `../job-facts/postings`, mapping their
expected facts onto classification labels.

## postings/

31 real postings from the 2026-09-25 live refresh: University at Buffalo,
Buffalo State, Tops, Integer, Northrop Grumman, Seneca, Bonadio, General
Mills, and Independent Health. They were drawn by keyword strata (remote,
hybrid, level words in the title, education words, other) so traps and
positives both appear. `description` is the collected Markdown, cut at 5,000
characters; labels were made against the stored text only.

Labels follow the same "stated" rule as the golden set:

- `degree`: `required` (a college degree with no alternative), `preferred`
  (preferred or a plus, or experience can replace a required degree),
  `not_required` (at most a high school diploma or GED, no college
  preference), or `unstated`.
- `workMode`: only what the posting says in words. Physical work does not
  make a job `onsite`. "International remote working arrangements will not
  be considered" and "remote kiosks" are traps, not work modes.
- `seniority`: only a named level (senior, intermediate, level II,
  supervisor, director). Academic ranks and shift numbers are not levels.

Three labels were corrected after the first live run disagreed and a
re-read showed the label was wrong: a social work professorship that does
require a doctorate, and two postings that require a high school diploma but
prefer college coursework (now `preferred`).

## recordings/

Jev answers in the decision-cache format (`jevCacheKey`: model, state,
questions). Replay needs no key. Changing a question, a fixture, or the
model changes the key, and replay fails with "No Jev recording" until
someone runs `pnpm jobs:eval --live` with `TYPESAFE_API_KEY`. After a live
run, check the floors in `src/jobs/__tests__/classificationEval.test.ts`
and the gates in `src/jobs/decisionGates.ts`.
