# Job facts golden set

Fixtures for `src/jobs/factsEval.ts`, which scores JobFacts extraction
(`src/jobs/factExtraction.ts`) field by field.

## postings/

Ten real job descriptions from six hiring systems. They were read through the
existing collectors on 2026-09-25: NYPA and Rich Products (SuccessFactors RSS),
TEGNA (Greenhouse), Independent Health and Roswell Park (Workday), and the
University at Buffalo (PeopleAdmin).

- `description` is the Markdown that `jobFactsSource` makes from the collected
  HTML, trimmed by hand. The trims removed company boilerplate, EEO text,
  benefits text, and emoji. Nothing else was reworded. Rich's "annual sales of
  $5.9 billion" was kept on purpose as a pay trap. Non-breaking spaces are left
  as captured.
- `expected` holds the facts a careful reader would publish, checked by hand
  against the text. A null field means the posting doesn't state it. `skills`
  are lowercase tags written as in the posting.

Judgment calls in `expected`:

- A bachelor's degree "preferred — equivalent experience considered" counts as
  `preferred`.
- A high school diploma with no qualifier counts as `required` / `high_school`.
- "#LI-hybrid" counts as a stated hybrid work mode.
- "Broadcast Director" and "hybrid and multi-cloud environments" do not state a
  seniority or a work mode.

## recordings/

Model answers in the extraction cache format: one `<cacheKey>.json` per
posting, where the key comes from `extractionCacheKey` (model, schema,
instructions, URL, and text). Replay reads these, so CI needs no key and gives
the same result every run.

**The committed recordings are synthetic.** No OPENAI_API_KEY was available,
so they were hand-written to look like plausible model output. They contain
eleven deliberate mistakes:

- Nine are the kind verification exists to catch. All nine are rejected: a wrong
  amount, company revenue read as pay, a changed year count, a softened degree,
  two invented quotes, a remote claim quoting unrelated text, an onsite claim
  with no onsite wording, and an unnamed skill (SQL).
- Two can't be caught by a quote check: "hybrid" quoted from "hybrid and
  multi-cloud environments", and "executive" quoted from the title "Broadcast
  Director". The eval test pins both as known limits.
- One more synthetic claim, the skill "ci/cd", is a real tag in the text but
  isn't in `expected`.

To replace them with real recordings:

```sh
OPENAI_API_KEY=... pnpm jobs:eval --live   # re-records every posting, then scores
pnpm jobs:eval                              # replay only
```

Changing the prompt, the schema, the model, or a description changes the cache
key. Replay then fails with "No recording for <id>" until someone re-records
with `--live`. After a live run, update the score floors in
`src/jobs/__tests__/factsEval.test.ts` and the pinned rejections, which were
written against the synthetic answers.
