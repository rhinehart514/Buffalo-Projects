# Jobs accuracy audit

A weekly check of how often a published job matches its live source. The result is public on [/methodology/jobs-and-events](https://buffaloprojects.com/methodology/jobs-and-events#accuracy).

## Run it

```sh
export PATH=/opt/homebrew/opt/node@24/bin:$PATH
pnpm jobs:audit              # this ISO week; writes the report
pnpm jobs:audit --dry-run    # print only
```

The script samples about 45 jobs from `apps/web/src/data/jobs-snapshot.json`, reads each source one request at a time per host (1.5 s apart, 15 s timeout, user agent `BuffaloProjectsAccuracyAudit/1.0`), and writes `apps/web/src/data/reports/jobs-accuracy-<week>.json` plus `jobs-accuracy-history.json`, which the methodology page reads. It prints a Markdown summary and a GitHub issue body for each flagged source. It never files issues, pushes or deploys. Commit the two files and merge through the normal gate.

`--week=2026-W43` reruns a named week; the week is the sampling seed, so the same snapshot gives the same jobs. An existing week is never overwritten without `--replace`.

## Cadence

Weekly, Monday, after the morning jobs refresh, so the sample reflects the snapshot that is live. It takes a few minutes. It could join the launchd refresh later as a step after `jobs:refresh`; that has not been done.

## What it checks

For each sampled job: still open, title, location, pay (stated by the employer vs shown), full-time/part-time, posted date, description, and apply link. Sources are read with the collectors' own code: the Workday and Greenhouse APIs, the posting UKG embeds, JSON-LD, PeopleAdmin's labeled fields, and the page text as a last resort. A field the source does not state, or that the reader cannot see, is unchecked; it is never counted as an error.

A job is `unverifiable` (with a reason) when the source refuses (401/403), rate-limits, times out, redirects to another host, or renders only in the browser.

## When it acts

- **More than 25% unverifiable:** the week is marked `unverifiable` and publishes no rate. The page keeps showing the last published week.
- **A source over 15% errors:** the report carries an alert and the script prints an issue body. With one or two jobs per source, one error trips it; read the examples before filing.
- **A new error type** (none in the previous published week): an alert. Check whether a collector or the audit changed.

## Self-check

Before committing a week, read the printed errors. Open two or three sources by hand. If the audit is wrong (a closed notice that is really "open until filled", a placeholder salary read as pay), fix the reader with a test and rerun with `--replace`. Do not edit numbers in a report by hand.

The baseline (2026-W42) was done by hand on 2026-10-16: 29 of 45 exactly right. Replaying the same saved source responses through the automated reader found the same number of posted-date errors (7) but fewer pay-missing (3 vs 6), description-missing (5 vs 6; the sixth is a browser-only page) and closed (1 vs 3) errors, and no employment-type errors (manual: 5): SuccessFactors and several 43North hiring pages state full-time/part-time only in prose, which the reader does not interpret. Expect automated weeks to undercount those types relative to the baseline.

## Stop rules

- No source reachable: the script writes nothing and exits 1 (network problem, not a data result).
- Two unverifiable weeks in a row: stop publishing and fix the readers before the next run.
- A source that asks us to stop reading it, or answers 403 for weeks: remove it from the audit's reach (it stays unverifiable) and note it here.

## Kill switch

`JOBS_ACCURACY_AUDIT=off pnpm jobs:audit` exits without fetching. To take the public number down, delete the section from `apps/web/app/(public)/methodology/jobs-and-events/page.tsx`; the reports stay as history.
