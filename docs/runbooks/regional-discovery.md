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

## What's worth reading

`src/regionalDiscovery/worthReading.ts` is this rule in code. It decides what earns acquisition priority and what becomes an agent task. The engine still keeps every observation.

A source is worth reading when it states, at a public URL in the eight WNY counties, at least one of these:

- an open role
- an event (events stay broad: concerts, campus and holiday events count)
- a company or organization: that it exists, its funding, programs, hiring system or registrations (state filings, licenses, IDA reports)

A license or filing can name a person, like a sole proprietor's name and day phone in the City of Buffalo contractor licenses. Only the business name, license type and status can publish. A person's name and phone number never do.
- a resource a builder can apply to, like an accelerator, grant or space

The rule names what's out, so an unanticipated record type stays in:

- municipal service data: 311 requests, inspections, street, parking and public-safety datasets (Socrata categories Quality of Life, Transportation, Recreation and Public Safety)
- page furniture: web pages, breadcrumbs, list items, images, addresses
- robots refusals, social networks, and crawled links that never produced a record
- a 429, which parks the source for 7 days without a task

A careers or events listing and every seed or registry source stays worth searching before it states a record, because a careers page with no structured data is where a hiring system hides.

### Corrections

When a pass or a person changes a decision, the reason goes here and, if it is a rule, into `OUT_DATASETS` or the rule itself.

- 11/19: NYS environmental datasets in Energy & Environment (remediation sites, spills, orphaned wells, sewer overflows, bulk storage, wastewater plants, waste tires, aquatic sampling, bird areas) are out. Hydropower allocations and grant awards in the same category stay in, because they name organizations.
- 11/19: The first triage would have filtered registry careers pages with no structured data (Graham in Batavia, Rich Products). Seeds, registry sources and listing pages now keep their source task.
- 11/20: Saved filtered views of the City of Buffalo building permits dataset (`i3tg-pndu`, `fwsu-wwzs`, `crgy-dyaw`, `e48j-dfaz`, `bdaa-83my`, `bc86-xja5`, `3tnd-ht8n`, `6d8j-bjaz`) and property assessment views (`s725-isnf`) are out. They are property records and copy one parent dataset.
- 11/20: NYS aggregate labor and aid statistics (UI beneficiaries `xbjp-8sra`, UI initial claims `w34r-gwfk`, TAP recipients by college `6u2t-cy73`) are out. They state counts, not an organization, role, event or resource someone can apply to. Podcast listings are out too.
- 11/20: An HTTP 202 whose body is a SiteGround `/.well-known/sgcaptcha` meta-refresh is a bot challenge, not a read. buffalorising.com has served it since 11/16. The 11/19 pass marked 10 Buffalo Rising tasks `retry` on those 202s; that was wrong. Park them until the engine treats it as blocked.
- 11/21: More aggregate statistics are out: NYS UI average duration (`qkrk-6v78`), labor force by race and region (`ykyj-hw45`), the OMH Patient Characteristics Survey (`fyvf-c7s6`) and BURA's Neighborhood Metrics 2023 (`2hu2-7cik`, ACS neighborhood aggregates). They state counts, not an organization, role, event or resource. `2hu2-7cik` sits in Economic & Neighborhood Development, a kept category, so only `OUT_DATASETS` catches it.
- 11/21: NYS rare plants and animals by county (`i3mj-eh4m`) is out, like the 11/19 environmental datasets.
- 11/21: The City of Buffalo view `87bx-i4zb` ("richmond owners") is a property assessment view, so it is out under the 11/20 line. The 11/20 pass marked it `retry`; that was wrong. Its category is Government, which is kept, so it needs an `OUT_DATASETS` entry.
- 11/22: The City of Buffalo payroll ledger (`bq4j-kywe`) is out. It lists each employee's first and last name, ID, position and pay by check. That's municipal spending about people, not an organization, role, event or resource, and a person's name never publishes.
- 11/22: NYS Climate Smart Communities status (`2c5p-4m2k`) is out. It says which town, city and county governments took a climate pledge or hold a certification. That's municipal program status, not a company or a resource a builder can apply to.
- 11/22: NYS DEC law-enforcement offense counts by region and year (`h4jz-yspd`) are out. They're aggregate statistics, under the 11/20 rule.
- 11/22: buffaloriverworks.com serves the same SiteGround `/.well-known/sgcaptcha` HTTP 202 as Buffalo Rising (11/20 line). Park its tasks too. The production events refresh's "not valid JSON" failure on the RiverWorks Tribe feed since 11/16 looks like this captcha, not a changed feed: the refresh's error shows the body starts with `<html><hea`, and so does the captcha page.
- 11/23: buffalorising.com answered HTTP 200 with real article pages again; the captcha wasn't served. Its article tasks are now judged on what the page states, not parked for the block: an article with only Article markup and past events is `park` (source-discovery) or `unsupported` (integration, since a per-article prose extractor isn't worth building). The engine change for the 202 captcha is still wanted, because the wall can come back. The production RiverWorks feed read healthy the same day (22 events).
- 11/24: Three more datasets are out under existing lines: the OMH Patient Characteristics Survey under a second id (`w8eu-45mn`, like `fyvf-c7s6` on 11/21), NYS biodiversity by county (`pswv-93hk`, like `i3mj-eh4m`) and DEC law-enforcement offense counts by zone (`h2cu-nt33`, like `h4jz-yspd`). They need `OUT_DATASETS` entries.
- 11/25: Four more datasets are out under existing lines. The OMH Patient Characteristics Survey under a third id (`ck8p-rrj5`, row-level patient survey) falls under the 11/21 line. NYS species distribution by county (`tk82-7km5`) falls under the 11/21 line, like `i3mj-eh4m`. NYS long-term industry employment projections (`b7d6-zygf`) are aggregate statistics under the 11/20 line. The City view "CSX Properties" (`fwfj-hp33`) filters the 2026 Final Assessment Roll (`4t8s-9yih`) and falls under the 11/20 line. Its category is Government, so it needs an `OUT_DATASETS` entry.
- 11/25: The NYS DEC SPDES multi-sector general permit facilities (`7hs3-2njf`) are out. They're statewide stormwater and wastewater discharge permits, like the 11/19 environmental datasets.
- 11/26: Two more datasets are out. DEC's Citizen Statewide Lake Monitoring (CSLAP) lakes (`b6x3-58ht`) is lake water-quality monitoring, like the 11/19 environmental datasets. OGS Recycled Commodities and Waste Streams (`cqfk-4aw6`) is tonnage recycled at state office buildings, aggregate statistics under the 11/20 line. Both sit in Energy & Environment.
- 11/26: Two more ids fall under the 11/21 lines: the OMH Patient Characteristics Survey 2017 (`8itk-gcdy`, a fourth PCS id) and the DEC filtered view Biodiversity of Birds by County (`4asw-6tmc`, like `i3mj-eh4m`). They need `OUT_DATASETS` entries.

## The daily pass

One sitting that clears what discovery and the refresh found. A pass is done when `regional:discovery check` passes, a second agent has spot-checked 5 decisions, and any code it produced is on a branch with `scripts/check` green.

```sh
pnpm --filter @buffalo/web regional:discovery baseline            # refresh the live comparison
pnpm --filter @buffalo/web regional:discovery triage --apply      # apply the worth-reading rule to the queue
pnpm --filter @buffalo/web regional:discovery batch               # 25 oldest failures + 25 top candidates, re-read now
pnpm --filter @buffalo/web regional:discovery propose --file=...  # one decision per batch task
pnpm --filter @buffalo/web regional:discovery match-duplicates    # proposals from the live index
pnpm --filter @buffalo/web regional:discovery resolve --file=...  # one resolution or a list
pnpm --filter @buffalo/web regional:discovery check               # the automated done checks
```

Duplicates come last because the batch re-read and a fresh baseline create new ones. `resolve` records "same as X" or "different" with a reason and deletes nothing. `unresolve --record=<id>` undoes one. `triage` sets rejected tasks to `filtered` and sets out-category datasets aside; `restore-filtered` puts all of it back. The handoff is `~/Library/Logs/buffalo-projects/discovery-pass.md`. It leads with live data at risk from the refresh triage, then the duplicates resolved with their undo commands. On this Mac, the local `discovery-pass` skill (`.claude/skills/discovery-pass`, untracked) runs it on a schedule.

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
