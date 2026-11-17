# Posting statements labeled set

Fixtures for `runStatementEval` in `src/jobs/factsEval.ts`, which scores the
code readers in `src/jobs/postingStatements.ts` (and the work-mode reader in
`statedWorkMode.ts`) against hand labels. No model is involved, so there are
no recordings.

## postings/ (tune, 86) and holdout/ (67)

Real postings from the bundled snapshot (`src/data/jobs-snapshot.json`,
generated 2026-10-23), with `description` exactly as published
(`job-descriptions.json`). Each set was drawn by hash order of job id,
stratified so every fact has postings that mention it (shift, license, entry
level, degree, union, benefit, sign-on bonus, work mode and employment type
words), plus random postings, at most six (tune) or five (holdout) per source.

- `postings/` is the tune half. The readers were written and adjusted against
  it, so its precision is optimistic.
- `holdout/` was drawn and labeled after the readers were frozen and has never
  been tuned on. Its precision decides `PUBLISHED_STATEMENTS`: a field below
  95% there is not published, and `evalFloors.ts` fails when a published
  field drops below 95% on the holdout or on both halves together.

## Labels

Labelers read each title and full description, never the code, and wrote
only what the posting states about this job, following one guide. The guide's
rules, in short:

- `workMode`, `employmentType`: an explicit statement; an address, a
  hashtag, an option ("may telework") or benefits boilerplate is not one.
- `shifts`: day, evening ("2nd shift"), night ("3rd shift", overnight),
  weekend, rotating, on call, as the job works them. Differentials, a 24/7
  facility, overtime and "possible weekends" are not shifts.
- `hoursPerWeek`: weekly hours stated for this job.
- `licenses`: licenses and certifications required, now or as a condition of
  employment. Preferred ones and "ability to obtain" are excluded. Credentials
  outside the tag list were labeled `other` and are not scored.
- `entryLevel`: the posting says entry level or no experience required.
- `requiredDegree`: the least degree required, null when experience can
  replace it or it is only preferred.
- `union`: a stated union or bargaining-unit position (true) or a stated
  non-union one (false).
- `benefits`: benefits the posting lists as offered.
- `signOnBonus`: only with a stated amount.

`labelNotes` keeps the labeler's notes on ambiguous calls. `adjudication`
records a label changed after scoring and why; only one tune label was
changed (a second benefits paragraph the labeler missed). No holdout label was
changed.
