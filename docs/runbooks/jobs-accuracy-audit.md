# Jobs accuracy audit

A weekly check of how often a published job matches its live source. The result is public on [/methodology/jobs-and-events](https://buffaloprojects.com/methodology/jobs-and-events#accuracy).

## Run it

Prefix each command with `mise exec --` so it runs on the pinned Node.

```sh
pnpm jobs:audit                # this ISO week; print only (the default)
pnpm jobs:audit --rendered     # also read each sampled job's live page
pnpm jobs:audit --write        # this ISO week; writes the report
pnpm jobs:audit --source=kaleida-health-www-kaleidahealth-org-careers --count=10
                               # spot-check one or more sources (comma-separated)
```

The script samples about 45 jobs from `apps/web/src/data/jobs-snapshot.json` and reads each source one request at a time per host (1.5 s apart, 15 s timeout, user agent `BuffaloProjectsAccuracyAudit/1.0`). It writes nothing unless given `--write`; then it writes `apps/web/src/data/reports/jobs-accuracy-<week>.json` plus `jobs-accuracy-history.json`, which the methodology page reads. (`--dry-run` is still accepted; it is the default.) It prints a Markdown summary and a GitHub issue body for each flagged source. It never files issues, pushes or deploys. Commit the two files and merge through the normal gate.

`--week=2026-W43` reruns a named week; the week is the sampling seed, so the same snapshot gives the same jobs. An existing week is never overwritten without `--write --replace`.

`--rendered` also fetches each sampled job's page on buffaloprojects.com (`--site=` points elsewhere, such as a preview) and prints where the live page differs from the source: a posted date shown on another day, an employment type the source states but the page doesn't, or a JSON-LD `baseSalary` no rate could be. These are listed beside the report, not counted in its rate.

`--source=<sourceId>[,<sourceId>]` spot-checks named sources instead of drawing the weekly sample: up to `--count` jobs (default 10) from each, drawn with the week's seed. Use it after changing a reader or collector. It prints the same per-job verdicts and summary but is not the weekly sample, so it refuses `--write`.

## Cadence

Weekly, Monday, after the morning jobs refresh, so the sample reflects the snapshot that is live. It takes a few minutes. It could join the launchd refresh later as a step after `jobs:refresh`; that has not been done.

## What it checks

For each sampled job: still open, title, location, pay (stated by the employer vs shown), full-time/part-time, posted date, description, and apply link. Sources are read with the collectors' own code: the Workday and Greenhouse APIs; Infor Landmark boards (Kaleida Health, Catholic Health), whose posting pages render only in the browser, through the same anonymous-session JSON read of the posting form the collector makes (a board answering that the record does not exist counts as closed; Catholic Health's form leaves the posted date empty, so it goes unchecked there); the posting UKG embeds; RecruitFront's labeled fields (school districts: "Position Title", "Salary/Pay Scale", with the JSON-LD for place and posted date, and the description's pay when the page has no pay field); JSON-LD; PeopleAdmin's labeled fields; and the page text as a last resort. Page text includes pages wrapped in one ASP.NET `<form>` (RecruitFront), so their closed notices ("Selected job posting is no longer active") are read. The Infor read identifies itself as `Mozilla/5.0 (compatible; BuffaloProjectsAccuracyAudit/1.0 …)`: the boards' SSO servlet only grants an anonymous session to `Mozilla/…` agents. Employment type is also read from the source's raw words, independent of any collector's mapping: Greenhouse metadata fields named for a type or schedule, the page title, and explicit statements in the page text ("Job Type: Full-Time", "accepting applications for current and future part-time openings"). Pay shown in the employer's own words (pay that is not a rate, such as "$4,500 per 3 credit hour course") is checked against the source's amounts; a shown rate of $0 or outside the plausible band is an error whatever the source says. An amount counts as pay only within its own labeled field, so West Herr's "Base Wage: $62,353.20- $62,400.00" is base pay and the "Potential Compensation with bonus and/or commission" range after it is not. When a source lists several pay bands (Greenhouse postings with one band per location), a shown range is correct when it equals any one band or the span from the lowest band minimum to the highest band maximum. When a labeled pay field names its period ("$19.00 p/hr.", "$140 - $230 per 6 hr day"), a shown rate with another period is `pay-wrong` even when the amounts match. A field the source does not state, or that the reader cannot see, is unchecked; it is never counted as an error.

A job is `unverifiable` (with a reason) when the source refuses (401/403), rate-limits, times out, redirects to another host, or renders only in the browser.

## When it acts

- **More than 25% unverifiable:** the week is marked `unverifiable` and publishes no rate. The page keeps showing the last published week.
- **A source over 15% errors:** the report carries an alert and the script prints an issue body listing that source's errors as finally classified; a source with no errors left prints none. With one or two jobs per source, one error trips it; read the examples before filing.
- **A new error type** (none in the previous published week): an alert. Check whether a collector or the audit changed.

## Self-check

Before committing a week, read the printed errors. Open two or three sources by hand. If the audit is wrong (a closed notice that is really "open until filled", a placeholder salary read as pay), fix the reader with a test and rerun with `--write --replace`. Do not edit numbers in a report by hand.

The baseline (2026-W42) was done by hand on 2026-10-16: 29 of 45 exactly right. Replaying the same saved source responses through the automated reader found the same number of posted-date errors (7) but fewer pay-missing (3 vs 6), description-missing (5 vs 6; the sixth is a browser-only page) and closed (1 vs 3) errors, and no employment-type errors (manual: 5): SuccessFactors and several 43North hiring pages state full-time/part-time only in prose, which the reader does not interpret. Expect automated weeks to undercount those types relative to the baseline. Since 2026-10-19 the reader interprets explicit prose statements of the type (see above), which closes most of that gap; the manual 2026-10-19 audit found 8 such errors in 60 that the automated run reported as 0.

## Stop rules

- No source reachable: the script writes nothing and exits 1 (network problem, not a data result).
- Two unverifiable weeks in a row: stop publishing and fix the readers before the next run.
- A source that asks us to stop reading it, or answers 403 for weeks: remove it from the audit's reach (it stays unverifiable) and note it here.

## Kill switch

`JOBS_ACCURACY_AUDIT=off pnpm jobs:audit` exits without fetching. To take the public number down, delete the section from `apps/web/app/(public)/methodology/jobs-and-events/page.tsx`; the reports stay as history.
