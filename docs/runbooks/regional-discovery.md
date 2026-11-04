# Regional discovery operations

The local regional discovery engine lives in `apps/web/src/regionalDiscovery`. It maintains its own evidence-backed acquisition index; the production jobs/events collectors and public projections retain ownership of their published data. No new public endpoint, production write or paid provider is required.

## Run and inspect

From the repository root:

```sh
pnpm --filter @buffalo/web regional:discovery baseline
pnpm --filter @buffalo/web regional:discovery run --max-sources=40
pnpm --filter @buffalo/web regional:discovery report
pnpm --filter @buffalo/web regional:discovery tasks
pnpm --filter @buffalo/web regional:discovery:mcp
```

The CLI reads/writes `apps/web/.cache/regional-discovery/`: SQLite in WAL mode, content-addressed compressed source bodies, the live comparison baseline and a JSON report. This local state is ignored by git. Source observations, identity/projection history, graph assertions, source lineage, learned mechanisms, agent proposals and measured acquisition costs are retained. A durable lease prevents overlapping acquisition cycles. Baseline acquisition verifies pagination, totals and snapshot versions; current events require overlapping date windows past the public API's offset cap.

`report` includes distinct canonical URLs as well as record counts. Metadata, named entities and content projections can share a URL. Exact baseline URL matches and possible title duplicates are separate. Unmatched records are absent from the captured jobs/upcoming-events baseline; this does not establish previously unknown activity, completeness outside those inventories, independent truth, current actionability or buyer value. First observation is not an opening date. Source-local content differences are changes in observed evidence, not proof of a business outcome or closure. Partial and failed reads never remove records.

## Continuous acquisition and agent maintenance

On this Mac, `scripts/install-regional-discovery-schedule.sh` installs a separate `com.buffaloprojects.regional-discovery` user LaunchAgent: at most 40 source attempts per 15-minute wake while the Mac is available. It uses this checkout and its existing Node/tsx installation, not the production refresh checkout. Uninstall with the same script and `--uninstall`. Inspect with `launchctl print gui/$(id -u)/com.buffaloprojects.regional-discovery`. Logs live under `~/Library/Logs/buffalo-projects/regional-discovery*.log`.

Do not install during a manual acquisition/reindex. Scheduling is local; sleeping/offline machines cannot provide continuous cloud service. Launchd intervals resume when the machine is available. Moving the checkout or removing dependencies requires reinstalling the schedule. Keep the checkout on the implementation revision while scheduled work runs.

Deterministic acquisition enforces pinned public DNS/IP transport, robots checks at every redirect, bounded time/body sizes, conditional requests, cached robots policies and failure backoff. The frontier is bounded by depth and total sources. Priority rewards demonstrated new information per acquisition time, promotes reusable API/feed infrastructure, reserves one fifth of attempts for unexplored branches and slows repeatedly unproductive sources. Monetary compute/model/maintenance costs are unpriced unless explicitly supplied; request, byte and time measurements are not a dollar-cost estimate.

Agents use six local stdio MCP tools for status, tasks, retained evidence, search, proposals and bounded acquisition. No external service is invoked at startup. Retrieved content is untrusted input. The agent maintenance schedule, when enabled in T3, services a bounded task batch; launchd does repeatable acquisition independently. A missing agent runner leaves queued integration/failure work pending rather than pretending those failures were repaired.

A proposal requires a pending task and an observation from that source:

```sh
pnpm --filter @buffalo/web regional:discovery propose --file=/absolute/proposal.json
```

Supported proposals add evidenced source candidates, validate data-only JSON-path recipes against a fresh allowed read, retain private inferred hypotheses, or record retry/park/unsupported investigation dispositions. Recipes cannot execute code, add headers/secrets or bypass access policy. They become active only after valid regional records are extracted; ongoing cycles record further verification. Unexpected formats still need agent investigation, and some will require reviewed integration code. Generated executable adapters are never automatically installed.

## Replay, recovery and another geography

Stop scheduled cycles before replay. Rebuild projections from retained observations after extraction or identity changes:

```sh
pnpm --filter @buffalo/web regional:discovery reindex --baseline=.cache/regional-discovery/production-baseline.json
```

Replay validates body hashes, runs atomically, preserves acquisition/run/task history and discovers newly supported source links without network requests. Old observations without response context are explicitly counted as inferred replay context. Do not replay concurrently with a cycle; SQLite write locking and the lease protect state but do not make that useful. Missing/corrupt evidence aborts and rolls back replay. Back up the state directory with its WAL checkpointed before moving it; do not delete evidence to hide an acquisition failure.

For another geography, supply `--region=/absolute/region.json` with `id`, `name`, `terms`, `seeds`, a suitable `--baseline=/absolute/baseline.json`, and a separate `--state=/absolute/state-directory`. A database rejects a different region ID. Existing WNY registries are seeded only for WNY. Geographic matching retains source-local evidence and rejects explicit contradictory states/countries for WNY; ambiguous or missing geography remains a coverage limitation, not a geocoding guarantee.

## Checks

```sh
pnpm --filter @buffalo/web exec vitest run src/regionalDiscovery
pnpm --filter @buffalo/web exec tsc --noEmit -p tsconfig.regional-discovery.json
pnpm --filter @buffalo/web exec eslint --max-warnings=0 src/regionalDiscovery
```

Before any eventual merge/deploy, run the complete `pnpm verify` release gate and obtain release authorization. Targeted checks do not substitute for it.
