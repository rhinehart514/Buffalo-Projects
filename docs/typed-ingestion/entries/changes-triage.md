# Entry 7: what changed, and why it broke

Two tools built on the typed contracts: a diff that says what changed between two published snapshots, and a triage step that explains failed sources using only the report's own words.

## Part 1: typed snapshot diffs

**Problem.** The daily refresh wrote one line about change: `added: 17, removed: 16`. Nobody could see what was new this week, which events moved, or whether an event someone saved had been cancelled.

**The diff.** `src/changes/diff.ts` has one pure function, `diffRecords`. It takes both snapshots, a key function, and named field projections, and returns `added`, `removed`, and `changed` with typed `{ field, before, after }` entries. Each record type names the fields that matter to a reader:
- Events: `startDate`, `dateOrCadence`, `venue`, `status`. These map to the kinds `moved`, `venue-changed`, `cancelled`, and `status-changed`. A removed event either `ended` (its date passed) or was `withdrawn` (removed before its date).
- Jobs: `pay`, `freshness`, `deadline`. These map to `pay-changed`, `closed`, `reopened`, and `deadline-changed`. Jobs are the only type still coupled to a hand-written TS type, so that coupling lives in one file, `src/changes/jobs.ts`.

**The id that embeds a date.** A feed event's id contains its date (`fiavc-happy-hour-2026-09-29`). Keyed by id alone, a moved event shows up as one removal plus one addition, and an alert for "the event you saved moved" never fires. `diffRecords` therefore takes an optional second identity, `rekey`, which for events is the canonical event URL. An unmatched removal and an unmatched addition are treated as the same record only when they are the only two records that share that value. Two events on the same page share a URL, so they are never paired by guesswork.

**Where "first seen" comes from.** A "new this week" page needs to know when each record first appeared. There were three candidates:
- `postedAt`: the source's claim, not ours. 43North postings carry dates back to April.
- `checkedAt`: the last check, not the first.
- Git history: correct, but Vercel builds from a shallow clone.

So the answer is a committed ledger, `src/data/first-seen.json`. It maps each key to `{ firstSeenAt, removedAt }`, and its timestamps are the snapshot's `generatedAt`, never the wall clock. `advanceLedger` is idempotent, and the ledger forgets removed records after 90 days. When no ledger exists, `pnpm data:changes` rebuilds it by replaying every committed version of both files through the same fold. The replay reads only identity fields (`id`, `sourceUrl`), because the Sept 2 events artifact predates `feedId` and fails the current schema.

**Ledger rebuild (real history).** 19 jobs snapshots (Aug 10 to Sept 23) and 2 events artifacts replayed in about 1.5 s. Result: 1,461 job identities (709 present, 752 departed) and 224 events.

**What the history shows.**

| Snapshot | Jobs | New | Reopened | Removed | Field changes |
|---|---:|---:|---:|---:|---|
| Sept 17 | 707 | 16 | 0 | 17 | none |
| Sept 18 | 707 | 16 | 1 | 17 | none |
| Sept 19 | 704 | 10 | 0 | 13 | none |
| Sept 20 | 704 | 0 | 0 | 0 | none |
| Sept 21 | 698 | 8 | 1 | 15 | none |
| Sept 22 | 706 | 29 | 1 | 22 | none |
| Sept 23 | 709 | 17 | 2 | 16 | none |

- The total barely moves (698 to 709), but about 2% of listings turn over every day. The old `added/removed` counts hid that.
- 24 listings across the history left and came back later. The ledger reports these as `reopened` instead of new.
- Pay changed only 7 times across all 18 steps, and freshness and deadline never changed: all 709 jobs are `current` and none has a deadline. The fields exist, but the sources don't populate them. For jobs, "closed" currently means removed.

**The diff found a bug on its first run.** Events from Sept 2 to Sept 25: 20 added, 0 removed, and 7 changed. All 7 changes were `venue-changed`, and all 7 went to an empty string. For example, `bgs-in-person-meeting-20261022` went from "Tri-Main, 2495 Main Street Suite 454 Buffalo" to "", and `bgs-virtual-hangout-20261008` went from "Online" to "". Meetup calendars omit `LOCATION` (entry 4), and the merge let the feed's silence overwrite a reviewed curated venue. As shipped, the saved-event alerts would have told everyone who saved one of those 7 events that its venue had changed to nothing. Fix: `overlay` keeps the curated venue when the feed has none, with a test. The daily refresh will restore the committed artifact on its next run.

**Turning changes into value.**
- `/new-this-week` shows current jobs and upcoming events whose first committed snapshot falls in the seven days before the latest refresh. As of the Sept 25 ledger, that is 55 of 562 public jobs (Moog 23, M&T 14, Roswell Park 5) and 20 of 74 upcoming events. The page is in the sitemap.
- Saved-event alerts: map saves are stored at `builders/{uid}/savedOpportunities/event:<id>`. `savedEventAlerts` emits typed payloads keyed by that exact saved id, using the *previous* id when a moved event's id changed. Kinds: `moved`, `venue-changed`, `cancelled`, `withdrawn`. Delivery is not wired yet. The hook is a `collectionGroup("savedOpportunities")` lookup by id, then one message per owner through the existing nodemailer transport.

## Part 2: failure triage

**Problem.** Each refresh already writes a reason for every source it couldn't read. Reading those reasons, and knowing what they mean, took a person who remembered entries 1 to 6.

**The step.** `pnpm data:triage` reads both refresh reports. It picks out every `failed`, `partial`, `retained`, or `skipped` source, sorted by pipeline, then severity, then id. For each one it writes `{ likelyCause, evidenceQuotes[], suggestedFix }` into `artifacts/data-triage.md`, formatted as an issue body.

**Grounding.** The model sees two sections: FACTS (status, counts, last success) and FAILURE TEXT (the run's `reason` and `rejected[]` strings). Code keeps the model's answer only when *every* quote is found in FAILURE TEXT, checked with the same `isQuoted` normalization entry 5 uses for pages. Otherwise the answer is discarded, the reason for discarding it goes into the issue, and a rule answers instead. The rules are a short, ordered list of the failure shapes from this log, and each one quotes the text it matched. Without a key, the rules answer every source.

**Fixtures from this log.**
- 43North: `incomplete board scan … Collector refused URL outside the approved host policy: https://careers.endeavor.org/…` → host-policy rule. The suggested fix is to count the rejection, not to allowlist the host.
- M&T (Workday): `Workday listing stopped at 40 of 810 jobs (page or job bound)` → pagination rule.
- TEGNA (Greenhouse): `Collector request timed out after 45000ms`, the symptom of a loop over a `page` parameter the API ignores.
- Erie County page: `OPENAI_API_KEY is not set`.

**The hallucination test.** A fake model answers the M&T case with two quotes: the real `Workday listing stopped at 40 of 810 jobs`, and `page 2 returned total: 0`. The second one is *true*: it's exactly what entry 2 found. But this report doesn't say it, so code rejects the whole answer and names the invented quote. A quote copied from FACTS (`status: partial`) is rejected too.

**Live run (Sept 25, both dry runs).**
- Jobs: 709 → 1,304 candidate postings (+692/−97). 18 sources healthy, and 1 retained: M&T, 272 observed against 16 published, held by the growth gate.
- Events: 9 feeds healthy, and the Erie County page skipped (no key locally).
- Triage wrote a 2-section issue body: `source count increased beyond the publication gate` (review, then rerun with `accept_growth`) and the missing key.

**Blog angle.** A diff is a contract test for time: the first one caught a merge that had been quietly deleting venues. And for AI triage, "grounded" has to mean grounded in *this* evidence. A model that remembers the right answer from somewhere else is still making it up.
