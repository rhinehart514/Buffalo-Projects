# Buffalo jobs source operations

## What must become true

Buffalo Projects should keep a broad, current Western New York jobs index without requiring an agent to participate in routine refreshes. Agents are used to discover sources, onboard a source into a deterministic collector, or repair a collector when source evidence shows that it changed. Once that work is complete, `pnpm --filter @buffalo/web jobs:refresh` must be able to collect, validate, deduplicate, and report on the source without agent judgment.

The resident using `/jobs` must see one truthful record for an active opportunity and reach the canonical application path. They must not need to understand which employer, public portal, local board, or applicant-tracking system originally held the opening. Source provenance, uncertainty, and freshness remain visible; Buffalo Projects never implies that an employer confirmed a listing unless that actually happened.

## Operating reality and sources of truth

- `gtm/jobs-research/wave3-canonical-source-registry.json` is the inventory of known sources. Other `gtm/jobs-research/` artifacts contain adapter research, taxonomy, audits, and source-specific evidence.
- `apps/web/scripts/generate-job-collector-configs.mjs` turns those research inputs into `collectorConfigs.ts`. The generated file is evidence of the inputs, not an authoring surface; do not edit it by hand.
- `collectors/registry.ts` exposes the runtime adapters. Prefer extending a reusable ATS or structured-data adapter when several employers share a platform instead of creating employer-specific scraping code.
- `types.ts`, `normalize.ts`, `activeEvidence.ts`, and `urlSafety.ts` define the public data contract and publication gates. Preserve unknown values as unknown. Do not infer salary, location, work mode, freshness, employer confirmation, or other facts that the source did not provide.
- `apps/web/src/data/jobs-snapshot.json` is the generated contract consumed by the public product. `apps/web/artifacts/jobs-refresh-report.json` is operational evidence and is not public inventory.
- Existing source pages and APIs change independently of this repository. A previous count, fixture, or successful run is not proof that a source is healthy now.

Observed source facts, reasonable inferences, and unresolved assumptions must remain distinguishable. A careers-page label can support an employer name; it cannot prove that every returned job is in Western New York. A source returning zero can mean there are no openings, but it can also mean pagination, filtering, or extraction broke.

## Capabilities and judgment

Agents working here can inspect repository history and research artifacts, execute collectors and tests, make bounded requests to public career pages and public APIs, compare live responses with saved fixtures, and modify source research, adapters, normalization, validation, tests, and refresh infrastructure. Use those capabilities to recover the real source contract rather than asking the user to describe it.

Choose the strongest reusable implementation supported by evidence. An employer-specific configuration is appropriate when the shared platform adapter already exists. A new platform adapter is appropriate when the source contract is stable and reusable. A deliberately unsupported or manual source is more truthful when access requires authentication, browser challenges, private credentials, unbounded crawling, or brittle visual automation.

The agent may make reversible implementation decisions, replace a weak adapter design, remove obsolete source-specific workarounds, quarantine unsafe output, and expand a platform adapter to additional known sources. Expansion must improve the same WNY coverage outcome and satisfy the same proof bar; unrelated job-product features do not belong in a source onboarding or repair task.

## Data and publication boundaries

- Fetch only public job inventory and public application metadata. Do not bypass authentication, CAPTCHAs, access controls, host allowlists, or deliberate rate limits.
- Keep requests bounded by explicit timeouts, response-size limits, page limits, concurrency limits, and approved hosts. A redirect must not silently widen the hosts a collector can contact.
- Prefer canonical employer or official public-sector application URLs. Preserve source credit when a local board is the only available source, and never manufacture a direct-employer relationship.
- Stable identity must come from a source's durable external identifier or a deterministic canonical key. Page order, collection time, mutable description text, and random values are not identity.
- Do not publish stale, expired, malformed, unsafe, geographically irrelevant, or structurally uncertain records as active. Quarantine uncertainty and explain it in the refresh report.
- Do not replace a previously healthy source with an empty, partial, truncated, or structurally invalid result merely because the request returned HTTP 200. Preserve the last healthy snapshot until evidence supports the change.
- Local code, fixtures, research records, and candidate snapshots are reversible work. Deploying, pushing directly to a protected branch, changing production credentials or schedules, contacting a source or employer, and representing Buffalo Projects externally require the authority granted by the caller or the repository's existing automation.
- Never expose credentials, personal applicant information, private employer data, or application submissions. This system indexes opportunities; it does not apply for them.

## False wins to reject

- A source appears in the registry but no deterministic runtime collector can refresh it.
- A collector passes against hand-shaped fixture data but cannot parse a representative saved response or the current public endpoint.
- The first page works while later pages are silently omitted, capped, or repeated.
- A source reports many jobs but the collector admits national inventory unrelated to Buffalo or Western New York.
- Mutable source data creates new IDs for unchanged openings, producing duplicate or churn explosions.
- Six copies of one opening survive because their boards or tracking parameters differ.
- A zero-result or partial pull overwrites healthy inventory.
- The report or snapshot was generated, but its direct application URLs, active evidence, source attribution, or counts cannot be independently checked.
- Tests, typechecking, a clean diff, or an agent transcript are presented as proof that live inventory is current. Those prove implementation properties, not source truth.
- An agent remains in the daily path. If recurring collection still needs interpretation, onboarding is incomplete or the source must be explicitly marked manual.

## Proof gates

An agent may call a source onboarded or repaired only when the evidence appropriate to the change can fail and has passed:

- A representative sanitized fixture covers the actual response shape, pagination boundary, empty result, and material malformed or partial behavior. Focused tests run without depending on a live third party.
- A bounded live pull reaches only approved public hosts and returns structured collector evidence. If the source has openings, samples resolve to real canonical detail or application pages. If it has zero, independent page/API evidence supports zero rather than parser failure.
- Two consecutive pulls preserve IDs for unchanged postings and produce explainable count deltas. Exact counts need not match when the employer changes inventory between pulls, but unexplained churn, duplicate growth, truncation, and organization mismatch fail the gate.
- Every publishable record passes URL safety, normalization, active-at-source evidence, and WNY relevance checks. Unknown fields remain unknown.
- Failure behavior is exercised: timeout, partial pagination, invalid structure, unsafe redirect, or implausible empty output cannot replace the last healthy published source data.
- `pnpm --filter @buffalo/web jobs:refresh` completes successfully, its machine-readable report accounts for attempted, healthy, partial, failed, added, removed, and deduplicated results, focused job tests pass, and the web package typechecks.

A passing local run proves the deterministic pipeline can produce a valid candidate. It does not prove that production deployed or that every known WNY source is covered. State those separately.

## Completion contract

Leave behind the implementation and evidence that lets the next routine refresh run without an agent. Report the source or platform added or repaired, current live result and material deltas, fixtures and focused tests that exercise the risk, any quarantined or unsupported behavior, and what remains uncertain. Do not narrate tool usage or agent activity as the result.
