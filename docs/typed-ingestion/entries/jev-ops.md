# Entry: Jev triage, a shared host throttle, and the job contract

Three operations fixes on the typed pipeline: triage decides with Jev instead of writing prose, collectors share one rate budget per host, and jobs get the same published contract events got.

## Part 1: triage becomes a decision

**Problem.** `data:triage` asked an LLM for `{ likelyCause, evidenceQuotes, suggestedFix }` and threw the answer away unless every quote was found in the report (entry 7). Two of the three fields were free text that no code checked, and the check only applied to the quotes.

**Decision.** Jev can't write text, so the question changed shape. It now asks two typed questions:
- `cause`: `choiceFromEnum` over a zod enum of ten causes: missing credentials, host policy, pagination mismatch, validation, rate limited, auth or bot wall, site changed, timeout or network, source empty, and other.
- `severity`: a 0 to 3 `score` with a written rubric.

`src/triage/runbook.ts` is a `Record<FailureCause, RunbookStep>`. Each cause maps to a summary, a runbook step, and the regexes that count as evidence for it. So the fix is code, and every evidence quote is a regex match copied from the report. Nothing the model returns is shown as text. The earlier rules now live in the same record, tried in key order.

**Gates.**
- Jev's cause is used when its confidence is at least 0.6.
- Below 0.6, Jev counts as unsure and the rules answer.
- If Jev is confident but the report has no evidence for its cause, and a rule matched a different cause, the rule wins. The issue says why, e.g. `Jev chose rate-limited at 0.95, but the report has no rate-limited evidence`.
- If no rule matches, Jev's cause stands, and the evidence is the report line itself.
- Answers are parsed with zod against the enum, so a label outside the runbook falls back to the rules.
- `decide()` caches answers by content hash, so a second run on the same report costs nothing.

**Live (Sept 25, fixtures from this log, no cache).** 8 cases, 8 calls, 7,137 input and 999 output tokens, 1.2 s in total at 4 concurrent calls.

| Case | Cause (confidence) | Severity |
|---|---|---:|
| Erie County page, key missing | missing-credentials (1.00) | 1.84 |
| TEGNA Greenhouse timeout | timeout-or-network (1.00) | 2.77 |
| M&T Workday stopped at 40 of 810 | pagination-mismatch (0.99) | 2.90 |
| 43North host policy | host-policy (1.00) | 0.92 |
| KeyBank / M&T / Moog / Roswell HTTP 429 | rate-limited (1.00 each) | 1.34 / 1.04 / 0.55 / 0.75 |

Severity follows the counts, not the cause. The rows below show what each source published against what it observed:
- M&T: 40 of 810 → 2.9
- KeyBank: 2 of 152 → 1.34
- Moog: 188 of 192, all kept → 0.55

**Probes (novel text).**
- `stopped at 94 of 804 jobs …; … HTTP 429`: Jev chose rate-limited (0.97). The ordered rules would have chosen pagination, because pagination comes first. Jev picked the root cause, and the report backs it, so its answer is kept.
- `collector returned partial`: Jev was unsure (other, 0.45), so the rules answered.
- HTML where JSON was expected: site-changed (0.75), which is lower confidence. A challenge page would also fit.
- A redirect to `login.microsoftonline.com`: host-policy (1.00), agreeing with the rule. A person would call it a login wall. The report text says "host policy", and both followed the words.

**Live run on today's artifacts.**
- The four event sources skipped for a missing key: missing-credentials, severity 1.9 to 2.4. Jev weighs "observed 1,925, published 0" (UB) as real loss, even though retention keeps the previous records.
- M&T, held by the growth gate: validation, severity 1.79.
- A second run was answered entirely from the cache: 5 hits, 0 calls.

## Part 2: one rate budget per data center

**Problem.** A local refresh got HTTP 429 from Workday on four sources: KeyBank, M&T, Moog, and Roswell Park. They are different hostnames (`mtb.wd5…`, `moog.wd5…`) but share one data center, `wd5.myworkdayjobs.com`. The refresh ran 4 sources at a time, each fetching details one after another, so wd5 saw four request streams at once.

**Measurements (the four sources together, live).**

| Run | Requests | 429s | Result | Wall |
|---|---:|---:|---|---:|
| Before: no throttle, 1 retry at 750 ms | 669 | 32 | 3 of 4 partial; M&T stopped after 94 jobs when a listing page returned 429 | 174 s |
| 3 in flight, 200 ms apart | 862 | 15, all waited out | 4 of 4 complete | 312 s |
| 2 in flight, 250 ms apart (chosen) | 847 | 0 | 4 of 4 complete, peak 198 requests/min | 349 s |
| Refresh script, `--source` set of four, 2/250 ms | — | 3, all waited out (wd5 still warm from the runs above) | KeyBank 2 → 45 published, Moog 191, Roswell 141; M&T held by the growth gate | 332 s |
| Full dry run, all sources | — | 0 | 18 healthy, 1 retained (M&T growth gate); 709 → 1,302 candidate postings | 387 s |

**Findings.**
- Workday sends no `Retry-After` on its 429s.
- Both the unthrottled run and the 3/200 ms run got their first 429 at 58 s. The throttled run had sent 269 requests in the minute before it. The limit looks like roughly 270 requests per minute per client, across all tenants on the data center.
- The chosen 250 ms spacing caps a data center at 240 requests a minute.
- The "before" run was faster only because it gave up: M&T stopped reading after its first listing-page 429.

**Design (`src/jobs/collectors/hostThrottle.ts`).**
- One `HostThrottle` for the whole process, used by `fetchTextWithStatus`, so every collector and the events reader share it.
- Limits are keyed by throttle group: `*.wdN.myworkdayjobs.com` collapses to `wdN.myworkdayjobs.com`, and every other host is its own group.
- Starts are queued in arrival order per group. Workday allows 2 requests in flight with 250 ms between starts. Other hosts allow 4 in flight with no spacing.
- The throttle queue sits in front of the request timeout, so time spent waiting in line doesn't count toward the 45 s timeout.
- A 429 pauses the whole group, not just the request that got it. The pause lasts `Retry-After` (seconds or an HTTP date) or, without one, 5 s, then 10 s, then 20 s. The request then retries, up to 3 waits. A `Retry-After` over 30 s fails the request instead of stalling the run.
- Waits are counted per source (`evidence.rateLimitWaits` and `rateLimitWaitMs`, set in `collectConfiguredSource`) and show up in the report as `rateLimitWaits`.
- Tests use a virtual clock and fake fetchers: requests in flight across tenants, start spacing, a group-wide pause from `Retry-After`, the 5/10/20 s back-off with give-up, and the 30 s bound.

## Part 3: the job contract, published

- `src/jobs/publicJobSchema.ts` defines `PublicJobSchema`, the record `/api/jobs` serves. It is built from `schema.ts`'s own enums, fact shapes, and source fields; `schema.ts` itself is unchanged. `toPublicJob` is now typed as `PublicJob`, so the compiler keeps the two in step.
- The registry serves it as `/schemas/job.json`, and `buffalo.json` and `llms.txt` list it automatically. A test rebuilds a validator from the served document: every live public job passes it, and a job with `opportunityKind: "gig"` fails.
- Every jobs MCP tool declares an `outputSchema`. `AgentJobSchema` is `PublicJobSchema.pick(…)` plus the masked compensation, so each field keeps its public type.
- Search in the jobs API and the jobs MCP matches query words at word starts, through `src/lib/wordMatch.ts`, now shared with events search. "apecon" no longer finds Tapecon, and "ny" no longer matches inside "Albany".

**Surprises.**
- The job the MCP returns is deliberately *not* a superset of job.json, unlike events. The MCP nulls pay numbers unless the posting disclosed them. 235 of the 709 current postings carry numbers with `provenance: unknown`. The public contract keeps the numbers and labels their provenance. Two consumers, two honest shapes, one source of types.
- `z.object(Strict.shape)` reopens a strict object for publishing. The fact objects stay closed, because `fact()` in `schema.ts` is strict and uses a refine.

## Operations

- Remove `OPENAI_API_KEY` from the "Triage sources that need attention" step in `.github/workflows/jobs-refresh.yml`. Triage now uses only `TYPESAFE_API_KEY`.
- Restore `.cache/extractions` before that step (it already holds Jev answers), so a repeated report costs no calls.

**Blog angle.** Ask a decision model for a decision, not an explanation. A choice over your own enum has one field a model can get wrong, and code can check that field against the report. Everything a person reads is either runbook text written ahead of time or text copied from the report. And rate limits belong to the server you're calling, not to your source list: four employers turned out to be one data center.
