# Performance and code cleanliness audit

Date: 2026-09-09. Repository: Buffalo Projects. Starting commit: `53c22f8e2aebdfc832b4b782d1dabc519baba8bc`.

This is a read-only audit of product source, with five `gpt-5.6-luna` agents at `max` reasoning covering frontend, backend, shared packages, CLI/MCP and supporting tools, and build/test tooling. The primary agent inspected cross-cutting public projection paths and checked framework documentation through Context7. Recommendations are proposals, not implemented changes.

## Highest-confidence findings verified by the primary agent

### P1 — Build the organization index once per public projection

Evidence: `apps/web/src/queries/buffaloNow.ts:177` loops over every published job and calls `findDerivedPublicOrganization`. That function calls `derivePublicOrganizations` at `apps/web/src/organizations/publicIndex.ts:221`, reading the full job/event inputs, constructing organization records, and sorting them for every lookup.

With 566 jobs and 72 events, six local calls to `getBuffaloNowProjection("2026-09-09", "2026-09-09T12:00:00Z")` took **1809.2, 1288.0, 1267.1, 1531.3, 1890.0, and 2492.8 ms**. These are function timings in a local `tsx` process while other work was active, not production latency or a before/after optimization benchmark.

Build an organization lookup once per projection, including the current ID, slug, and legacy-alias behavior. Resolve jobs against that lookup. Preserve publication dates, reviewed identities, collision handling, and fallback slugs. Avoid introducing an indefinite global cache for date-sensitive data.

This eliminates 565 redundant index constructions for the measured input. The same path serves map fields, map object details, map search, the public MCP search, saved opportunities, and job collections. It should therefore precede isolated rendering optimizations.

Validation: compare complete projection output before/after for fixed dates; exercise reviewed IDs, legacy aliases, unknown organizations, slug collisions, and expired jobs. Repeat local measurements in isolation and measure API/page timings separately.

### P2 — Reuse the projection between job collection metadata and rendering

Evidence: `apps/web/app/(utilities)/jobs/employer/[employer]/page.tsx:27` and `:58` independently call `getBuffaloNowProjection`. The location and sector routes repeat this arrangement. Each page's metadata and body rebuild the same public dataset.

Use a server-only request-scoped cached loader shared by metadata and page rendering, keyed by stable inputs. Keep the underlying pure projection builder independently testable. This reduces redundant work during a render or prerender; do not claim that it caches across HTTP requests or shares work across all generated pages.

Context7's Next.js 15 documentation supports React `cache` for deduplicating non-fetch work within a render: [Next.js caching documentation](https://github.com/vercel/next.js/blob/v15.1.8/docs/01-app/02-building-your-application/04-caching/index.mdx). The project is on Next.js 15.5.x; Context7 supplied version 15.1.8 documentation, so implementation should be checked against the installed version.

Validation: count loader invocations for one metadata/page render, preserve date-sensitive output, and compare production build duration after fixing the index construction above.

## Frontend

### P1 — Separate map geometry from hover and selection

`apps/web/src/map/PublicMapCanvas.tsx:527` includes `hoveredId` and `selectedId` in the feature-collection memo. The effect at `:567` then sends all three collections through `setData`. `mapGeometry.ts:163` traverses items and placements to build them. Hovering a result should not rebuild the complete geographic dataset.

Keep geometry stable and update only interaction state, through feature state or a small separate source after checking the installed MapLibre API. Profile pointer and keyboard movement and count source updates. This is verified repeated work; dropped frames and savings have not been measured. Jobs are grouped into map items, so 566 jobs does **not** imply 566 markers.

### P2 — Reduce whole-list rerenders and per-marker layout work

`apps/web/src/map/PublicMapShell.tsx:355` defines an unmemoized result row; the result mapping around `:1313` supplies fresh callbacks. Hover state is owned by the parent. Stabilize row callbacks and memoize rows where the React Profiler confirms avoidable renders.

Separately, `PublicMapCanvas.tsx:731` loops over markers on continuous zoom. `keepMarkerInsideMapFrame` at `:43` reads element and container dimensions and writes marker state for each marker. Cache dimensions, separate reads from writes, and coalesce updates to one animation frame while preserving offscreen focus behavior. Confirm forced-layout costs in a browser trace before assigning a speedup.

The result list and DOM marker creation also grow with the visible dataset (`PublicMapShell.tsx:1591`, `PublicMapCanvas.tsx:585`). Measure actual item/placement counts before introducing virtualization or marker limits. Those changes need keyboard and screen-reader checks and may change browsing behavior.

### P2 — Give workspace refreshes one owner and prevent stale responses

`apps/web/app/(authenticated)/app/hooks/useAppData.ts:29` creates a separate controller for each refresh without cancelling the previous refresh or guarding response order. `HomeScreen.tsx:430` refreshes when the project modal closes and again in `onCreated`; successful creation invokes both callbacks.

Remove the duplicate refresh. Keep a current request generation or shared in-flight refresh, cancel superseded work, and prevent stale responses from committing state. Distinguish deliberate cancellation from the existing timeout error toast. Validate with delayed, out-of-order responses and project creation.

Organization, space, and cohort management detail loaders have similar route-change races: `manage/organizations/[id]/screen.tsx:90`, `manage/spaces/[spaceId]/screen.tsx:194`, and `manage/cohorts/[cohortId]/screen.tsx:253` under the authenticated route group. Share cancellation conventions, not necessarily a generic data framework.

### P2 — Share organization team data between workspace and Team section

`apps/web/app/(authenticated)/manage/organizations/[id]/OrganizationWorkspace.tsx:62` loads team data into parent state; `OrganizationTeam.tsx:54` independently loads it again when mounted. The child also refreshes after mutations. Give the data a single owner and refresh it once. Do not remove the Overview fetch without checking whether its team counts need it. Validate section navigation, invitations, role changes, and revision handling.

Context7 supports separating independent effect synchronization and avoiding unnecessary object/function dependencies: [React useEffect](https://react.dev/reference/react/useEffect). It does not establish the runtime cost of these particular components.

## Backend and data access

### P1 — Stop hydrating every discovery candidate before pagination

`apps/web/src/services/discoverySearchService.ts:614` queries up to 300 eligible builders; `:621` loads every candidate projection before filtering and pagination. Each eligible projection calls project and vouch loaders at `:480`. The project loader performs two queries (`apps/web/src/projects/repository.ts:207`), and the vouch loader performs another (`apps/web/src/services/vouchService.ts:234`). This can produce approximately **900 additional queries for 300 eligible builders**, plus the initial query. Document reads can be much larger.

Prefer a bounded search read model or summary query, with full details hydrated only for returned candidates. A new index is an architectural proposal: preserve current consent, revocation, organization-type eligibility, and owner-controlled data. Do not introduce stale discovery permissions to gain speed. First reproduce query counts with an emulator and compare output under revocation and eligibility changes.

### P1 — Query management memberships by subject

Cohort management lists all cohorts and then every cohort's grants: `apps/web/app/api/manage/cohorts/route.ts:37`, `apps/web/src/cohorts/repository.ts:631`, `:1213`. Space management repeats the pattern: `apps/web/app/api/manage/spaces/route.ts:19`, `apps/web/src/spaces/repository.ts:269`, `:441`.

Query grants for the authenticated subject, then fetch only candidate parent records. Retain active-grant and exact-scope checks. Where a membership index is introduced, define transactional updates and revocation behavior. Measure read counts as unrelated tenants/resources grow; one user's listing should not read every tenant's grant history.

### P2 — Avoid rereading public Space parents

`apps/web/src/spaces/publicResolver.ts:164` lists complete records, then `:170` calls the single-record resolver for each ID. That resolver reads the parent again at `:85`. Extract a resolver accepting an already-read record; retain the existing publication, place, operator, and grant checks. Deduplicate repeated operator reads within one operation where safe. Assert one parent read per listed space and unchanged publication output.

### P2 — Bound organization and managed-resource fanout

`apps/web/src/organizations/capabilities.ts:408` lists organizations and then hydrates each at `:451`; missing connected-source options trigger one source-connection subcollection read per organization (`:311`, repository `:1018`). `apps/web/app/(public)/organizations/page.tsx:20` is dynamic. Batch source summaries or reuse them within the operation. Cross-request caching requires explicit publication/withdrawal invalidation; it is not an automatic recommendation.

`apps/web/src/services/networkManagementService.ts:263` also rereads candidate organizations and scans all `spacesV2` documents for operator confirmation. Query operator IDs and reuse fetched records, preserving draft and acceptance checks. Public cohort slug resolution additionally falls back to listing every cohort (`apps/web/src/cohorts/capabilities.ts:510`); add a targeted slug lookup.

Firestore cursors and limits can bound actual query results, unlike slicing after retrieval: [Firestore cursor pagination](https://firebase.google.com/docs/firestore/query-data/query-cursors). Any new query shape needs indexes and output-policy parity tests.

### P2 — Consolidate duplicated job search behavior

`apps/web/app/api/jobs/route.ts:81` through its handler contains parsing, filtering, ordering, and pagination also implemented in `apps/web/src/services/jobSearchService.ts:20`. Create one pure query implementation and keep HTTP aliases, status codes, and response formatting in the route. Compare both implementations against the same corpus first; publication and pagination differences must be resolved intentionally rather than silently choosing one.

## CLI, MCP, and supporting applications

### P1 — Reuse machine inventory when creating an evidence graph

`apps/mcp/src/discovery.ts:593` calls `findMachineProjects`. With `includeResumeBrief`, `:660` calls `buildResumeBrief`, which calls `findMachineProjects` again at `:254`. This repeats filesystem/Git scanning and related hosted reads.

Extract a pure `buildResumeBriefFromInventory` operation and use the existing inventory. Keep the standalone entry point responsible for its own scan. Assert exactly one inventory scan for an evidence graph with a resume brief and identical results.

### P2 — Use bounded concurrency for independent scans and uploads

`apps/mcp/src/discovery.ts:148` scans roots/targets sequentially. `packages/scanner/src/scan.ts:1294` builds loose-directory candidates sequentially. Use a small concurrency limit, preserving stable output order and per-target errors; benchmark on a large tree without saturating disk or spawning unbounded Git processes.

`apps/mcp/src/tools.ts:346` creates up to 25 projects with serial HTTP calls, and `apps/cli/src/scanCommands.ts:707` does the same. A bulk endpoint or bounded uploads with per-item results and idempotency can reduce elapsed time. Validate partial failures, retries, ordering, and duplicates before changing write concurrency.

### P2 — Bound CLI capture before reading files

`apps/cli/src/syncCommands.ts:100` walks to depth three without a total entry limit. Around `:300`, it reads up to 30 matching text files without a byte-size bound. Limit traversal work and inspect file sizes or read bounded prefixes before content analysis. Test oversized JSON/notebook files and very broad directory trees.

Session capture also reads the entire Git range before selecting a batch (`apps/cli/src/recordCommands.ts:239`) and uploads commits serially. Preserve oldest-contiguous backlog semantics if streaming or batching this. **Do not replace it with `git log --reverse --max-count=50`: the limit selects commits before reversing and can skip older backlog.**

### P2 — Enforce campaign request size while streaming

`campaigns/early-access/app/api/early-access/route.ts:58` buffers `request.text()` before checking its character length. The limit therefore does not bound allocation and is not a byte count. Reject excessive declared lengths early and cap bytes while reading the stream, including requests without Content-Length. Validate multibyte and chunked bodies.

### P2 — Reduce campaign image bytes and serial monitoring work

`campaigns/early-access/lib/Sketch.tsx:18` embeds two 1254×1254 source PNGs reported by the auditor at about 848 KB and 760 KB for small cropped illustrations. Produce appropriately sized crops/variants and verify transferred bytes and visual parity. `SourceSketch.tsx:134` and `:224` also bypass image optimization. This is a candidate asset improvement, not a measured page-load improvement.

`citation-monitor/run.py:100` executes provider calls serially and reopens its log for each successful response. Use bounded provider-aware concurrency and one append handle, maintaining quotas and failure isolation. Validate with mock providers; avoid live paid calls merely to benchmark the audit.

## Shared package correctness and cleanup

### P1 correctness — Fix serializability checks that reject shared references

`packages/module-contracts/src/index.ts:219` tracks every visited object in a WeakSet without removing it after recursion. Reusing a plain array in two manifest fields is therefore reported as a cycle. Track the active ancestor path, with cleanup after recursion; preserve real-cycle rejection. Add cases for shared arrays/objects and genuine cycles. This is a correctness defect, not a latency claim.

### P1 packaging — Verify emitted ESM directly in Node

`packages/schema/package.json:5` publishes ESM from `dist/index.js`, but `packages/schema/src/index.ts:3` re-exports extensionless relative paths. `packages/core/src/index.ts:2` has the same pattern. The package auditor reported direct Node import failing with `ERR_MODULE_NOT_FOUND`, despite typechecks passing. Emit Node-compatible specifiers throughout the graph or bundle the public packages. Smoke-test the built or packed public exports in plain Node; source-alias tests alone do not exercise the package contract.

### P3 — Simplify repeated pure traversals after higher-impact work

- `packages/scanner/src/gitSignals.ts:104` and `:137` independently scan commit paths for recency and recent work; `scan.ts:737` invokes both. Derive both results in one pass, preserving ordering and filtering.
- `packages/scanner/src/scan.ts:676` and `:684` repeatedly filter the file list per candidate. Reuse per-candidate file metadata before building a more complex prefix index.
- `packages/projectmd/src/index.ts:874` repeatedly scans Evidence and metadata sections. Parse each once and reuse normalized values; round-trip the existing Markdown corpus.
- `packages/surface-runtime/src/index.ts:827` validates existing renderers and clones the list for each insertion; bulk registry construction at `:851` is quadratic. Validate once and use a Set for IDs. The auditor's synthetic 500/1,000/2,000-renderer timings were approximately 126/533/1,840 ms, but the app's current registry is small, so this is lower priority.
- `packages/module-contracts/src/index.ts:344` and `:496` repeat serializability traversal before freezing. Remove redundant passes only after fixing cycle detection; keep detailed validation errors.

## Build, tests, and CI

### P2 — Reuse the prepared runtime archive when its input is unchanged

`apps/web/scripts/prepare-codex-runtime.mjs:36` always gzip-compresses the installed binary at maximum compression. Both normal build scripts invoke it. The build auditor measured **9.35 seconds** for a 214,716,336-byte binary producing an 85,610,935-byte archive on this machine.

Cache by input identity, package version, OS, and architecture, and write the archive atomically. Do not skip solely because an output file exists. Validate checksum/decompression and repeat timing with unchanged and changed inputs. A lower compression level is a separate build-time versus deployed-byte tradeoff.

### P2 — Install only browsers exercised by each CI job

`.github/workflows/ci.yml:78` and `.github/workflows/e2e-emulator.yml:47` install all Playwright browsers, while their test commands select Chromium. Install Chromium explicitly for those jobs. Retain or add other browsers only in jobs that run them; do not reduce actual test coverage to save installation time. Verify workflow commands and installation logs.

### P2 — Run generation and typechecking once per aggregate check

Root `package.json:25` invokes MCP app generation; MCP smoke regenerates it, adapter verification builds it again, and MCP typecheck generates it again (`apps/mcp/package.json:32`, `scripts/verify-adapter-packages.mjs:31`). At least four paths generate the same profile-card source in `check:deep`.

Make generation reusable or an explicit prerequisite while keeping standalone smoke, typecheck, and publish commands correct. Similarly, web `check:deep` already typechecks, and the final root recursive typecheck includes web again. Remove the duplicate invocation **without dropping checks for the other packages**. Compare generated output and audit aggregate task coverage.

### P3 — Remove stale configuration and clarify dependency ownership

`turbo.json` defines tasks, but root scripts/dependencies do not invoke or install Turbo. Remove dead configuration unless there is a concrete decision to adopt it; installing a task runner is not necessary just to clean up the file. `packages/ui/package.json:15` uses React 18 while the web uses React 19; establish compatible peer/development dependencies before sharing React components across those consumers. This is not evidence that the current web bundle contains two React copies. `@types/qrcode` belongs in web development dependencies; moving it is install hygiene, not a claimed browser bundle reduction.

The `cacheMaxMemorySize: 0` Next configuration is a deployment-specific investigation, not a verified bottleneck. Confirm why it exists and measure the actual hosting cache before changing it.

## Suggested order

1. Fix repeated organization-index construction, duplicate MCP scanning, and redundant workspace refreshes. These have concrete causes and can preserve behavior.
2. Separate map interaction updates from geometry and profile hover/zoom in the live browser.
3. Replace subject-independent management scans and discovery fanout, with permission/publication parity tests.
4. Consolidate team loading and job search logic; fix package cycle detection and emitted ESM.
5. Benchmark and then address scanner, assets, CI, and lower-volume pure traversal costs.

Product decisions remain with Jacob: persistent-cache freshness, introducing a discovery read model, deferring account restoration on public pages, pagination/virtualization, and reducing which map markers are visible. These should not be bundled into an automatic cleanup pass.

## Verification and limits

- `pnpm exec vitest run src/queries/buffaloNow.test.ts src/map/data.test.ts --coverage.enabled=false` in `apps/web`: **9 tests passed across 2 files**, 14.11 seconds total. This verifies existing behavior, not proposed optimizations.
- Context7 was used for Next.js request deduplication, Firestore cursor pagination, and React effect dependencies.
- The package auditor reported all package typechecks and package test suites passing. The build auditor separately ran a core smoke test; its broader web Vitest diagnostic was stopped after exceeding its time window, so the full web suite is **not** reported as passing.
- The build compression diagnostic regenerated the ignored `apps/web/.codex-runtime/codex.gz` artifact. No product-source edits were made by this audit; this report is the deliverable.
- No fresh production build, production load test, authenticated live dataset benchmark, or browser performance trace was run by the primary agent. Existing `.next` output was not treated as a measurement of current source.
- Other work changed files in this checkout during the audit. Those changes were left untouched. File references describe inspected source and may move with concurrent edits.
- Generated artifacts, dependencies, media, historical reports, and every individual test were not audited line by line. This is repository-wide coverage of principal code areas, not a guarantee that every defect was found.
