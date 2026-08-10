# Wave 10 jobs-ingestion adversarial recheck

Rechecked 2026-08-10 against the current hardened working tree. Scope was the
14 concrete findings in `wave7-ingestion-review.md`, plus regressions in the
image-cache integration. No implementation files were changed in this audit.

## Promotion outcome

The focused jobs suite, typecheck, lint, and syntax checks pass. The original
high-severity bypasses are resolved, but promotion is **blocked** by unresolved
medium-severity residuals: fetch host policy is not enforced at every collector
fetch, route and read-time deadline parsers can drift, partial detail scans can
still publish when list-level evidence is asserted, cache-write timeouts do not
cancel the underlying write, and runtime image provenance differs from the
audited seed. The generated same-origin image cache is also not consumed by the
runtime. The remaining response-body fallback allocation is low severity.

Original finding counts: **8 resolved, 5 partially-resolved, 1 open**.

## Original finding recheck

### F1 — HIGH — runtime seed bypasses the validated acceptance set

**Status: resolved.** `apps/web/src/services/jobSupplyService.ts:377-405`
now builds only from `BUFFALO_JOBS.filter(seed => seed.activeAtSource === true)`;
it resolves source metadata through the immutable registry and copies
`activeAtSource`, `checkedAt`, `validationEvidence`, and `sourceProvenance`
(`397-402`). The seed test at
`apps/web/src/services/__tests__/jobSupplyService.test.ts:78-95` passed.

Read-only probe: generated corpus `138`, active validated records `138`,
service seed records `138`; the first record retained `activeAtSource: true`,
`checkedAt: "2026-08-10"`, validation evidence, and one provenance record.
The prior representative-opening registry path is no longer used as runtime
seed input.

### F2 — HIGH — unsafe job URLs and no reusable host policy

**Status: partially-resolved.** The unsafe-scheme/reserved-host publication
sink is fixed. `apps/web/src/jobs/urlSafety.ts:263-295` requires public HTTPS,
rejects credentials and reserved/private hosts, and
`apps/web/src/jobs/collectors/http.ts:414-424` refuses unsafe request URLs
before calling the fetcher. The cron output gate at
`apps/web/app/api/cron/jobs-ingest/route.ts:190-220,610-612` additionally
restricts posting URLs to the configured source/ATS host relation.

The exact URL probe returned `safe: null` and `fetchCalled: false` for
`javascript:`, `data:`, `file:`, loopback, and link-local URLs; a normal public
HTTPS URL was fetched. The route test at
`apps/web/app/api/cron/jobs-ingest/route.test.ts:344-360` quarantines an
untrusted posting host.

Residual: `fetchTextWithStatus()` has no approved-host option. A direct caller
can still fetch `https://untrusted.example/jobs` because it is public HTTPS;
the probe recorded `fetchCalled: true`. Generated configs are currently static
and the route rejects mismatched output, so no current publication bypass was
reproduced. The approved source/ATS host relation should be carried into every
server-side fetch call, not only applied after collection.

### F3 — HIGH — cache documents can exceed Firestore's 1 MiB limit

**Status: resolved.** `apps/web/src/services/jobSupplyService.ts:576-609`
bounds raw fields and caps input before normalization; constants at `30-40`
bound text, URLs, postings, and set a 900,000-byte budget. The UTF-8 check at
`1199-1210` runs before the adapter write (`1290-1296`).

The prior oversized reproduction (100 postings with 4,000 emoji characters in
title and description) now throws
`job posting cache document exceeds 900000 bytes (1127567)` and does not call
the adapter. The focused regression test at
`apps/web/src/services/__tests__/jobSupplyService.test.ts:278-309` passed.

### F4 — HIGH — JSON-LD employer can contradict configured source

**Status: resolved.** `apps/web/src/jobs/collectors/jsonld.ts:314-349`
compares `hiringOrganization` with the configured organization and throws or
quarantines on mismatch before constructing the posting (`368-397`).

The prior `Canonical Employer` / `Impostor` payload now throws
`CollectorError` with code `organization_mismatch`; an unsafe JSON-LD URL is
normalized to `url: null` and `applicationUrl: null`. The route cannot publish
that result.

### F5 — HIGH — cache metadata and image fields are not registry/approval-validated

**Status: resolved.** `apps/web/src/services/jobSupplyService.ts:342-369`
resolves source metadata solely from `JOB_SOURCES`; `approvedImage()` at
`416-439` requires reviewed safe URLs and an approved provenance; cache parsing
at `691-753` rejects unknown or mismatched source IDs and normalizes postings
against immutable source data.

The forged known-source probe parsed only after replacing forged organization,
tier, and image with the registry's canonical values; an unknown source ID
returned `null`. The mismatched source-ID and unsafe-image tests at
`apps/web/src/services/__tests__/jobSupplyService.test.ts:346-430` passed.

### F6 — MEDIUM — active/deadline gates are inconsistent and accept invalid evidence

**Status: partially-resolved.** Both gates now require `freshness ===
"current"`, reject invalid calendar dates, and preserve date-only deadlines
through the stated date. Read-time logic is in
`apps/web/src/services/jobSupplyService.ts:775-880`; route logic is in
`apps/web/app/api/cron/jobs-ingest/route.ts:368-468`. Tests for date-only,
unknown freshness, and `2026-02-30` at
`apps/web/src/services/__tests__/jobSupplyService.test.ts:97-107,432-439` and
route tests at `route.test.ts:206-243` passed.

Residual drift is concrete: the route rejects an explicit hour above 23 at
`route.ts:409-413`, while the service parser delegates to `new Date()` at
`jobSupplyService.ts:816-821`; Node normalizes `2026-08-10T24:00:00Z` to the
next day, and the read gate returned active for that value. The tested ordinary
cases agree, but the parsers should be shared before promotion.

### F7 — MEDIUM — detail-fetch failures can look healthy

**Status: partially-resolved.** Workday, Greenhouse, and Lever now record
detail failures (`workday.ts:260-275`, `greenhouse.ts:227-247`,
`lever.ts:229-245`), and `collectorResult()` marks a result partial when a
detail/listing failure exists (`apps/web/src/jobs/collectors/http.ts:73-95`).
The route quarantines a partial scan without explicit list-level active evidence
at `route.ts:604-608`; `route.test.ts:245-271` passed.

Residual: an asserted list-level active signal still permits the partial detail
fallback to publish. `route.test.ts:273-298` intentionally reproduces this:
partial `true`, one detail failure, and `activeEvidence: true` result in one
healthy write. The policy needs either field-level evidence sufficient for the
fallback or a quarantine/diagnostic state whenever required detail fetches fail.

### F8 — MEDIUM — scan metadata claims HTTP 200 and omits pagination

**Status: resolved.** Collector status and pagination are carried into the
typed scan (`apps/web/app/api/cron/jobs-ingest/route.ts:43-72,497-521`), with
actual statuses/pages captured by the collectors. The route no longer supplies
a hardcoded 200. Tests at `route.test.ts:273-322` observed HTTP 206 and three
pages, and the 45-test focused suite passed.

### F9 — MEDIUM — empty/quarantined writer can erase the last healthy cache

**Status: resolved.** `writeJobPostingCache()` derives status and only calls
the publication adapter for `healthy` at
`apps/web/src/services/jobSupplyService.ts:1263-1297`; failed, empty, and
quarantined results remain returned diagnostics and do not replace the source
document. The service regression at
`apps/web/src/services/__tests__/jobSupplyService.test.ts:441-483` and route
empty-scan test at `route.test.ts:157-176` both passed.

### F10 — MEDIUM — cron budget does not bound cache writes

**Status: partially-resolved.** The route now has a 50-second total budget,
8-second source budget, 4-second cache-write race, and `maxDuration = 60`
(`apps/web/app/api/cron/jobs-ingest/route.ts:21-27,524-552`; `vercel.json:8-11`).
The timeout regression at `route.test.ts:362-395` passed: a slow source failed
with `cache-write-timeout` while another source wrote successfully.

Residual: `Promise.race()` only stops awaiting the write. The underlying
`writeJobPostingCache()`/Firestore promise has no `AbortSignal` or cancellation
handle and can continue after the route has timed out. The adapter needs a
deadline-aware cancellable write (or a bounded server-side operation) before
this is fully resolved.

### F11 — MEDIUM — anticipated salary range is marked disclosed

**Status: resolved.** `apps/web/src/jobs/normalize.ts:401-422,536-545`
recognizes anticipated, estimated, projected, target, expected, and starting
range cues. The probe for
`$16.00/hour anticipated New York-based starting range` returned
`provenance: "estimated"`, min/max `16`; normalize tests passed.

### F12 — MEDIUM — image provenance is mislabeled and cache merges can discard approved images

**Status: partially-resolved.** Generation now uses audited relationships in
`apps/web/scripts/generate-jobs-data.mjs:540-562`; the generated seed metadata
(`apps/web/src/data/buffalo-jobs.ts:10847-10853`) reports employer 45,
source-page 11, official-careers-page 21, official-ATS 6, and zero unjustified
ATS classifications. `preserveApprovedImage()` at
`apps/web/src/services/jobSupplyService.ts:928-960` and its test at
`jobSupplyService.test.ts:164-176` retain an approved seed image when a cache
candidate lacks one.

Residual runtime provenance mismatch remains. `sourceImage()` at
`jobSupplyService.ts:311-340` re-derives provenance only from source URL and a
small relationship regex, rather than carrying the audited classification.
Index-aligned comparison of all 138 active seed records found **71** mismatches:
generated expected counts were employer 45, source-page 11,
official-careers-page 21, official-ATS 6, unknown 55; runtime counts were
source-page 33, official-careers-page 50, unknown 55. Examples include
Amherst and Audacy expected `employer` but runtime `source_page`, and BlueCat
expected `official_ats` but runtime `official_careers_page`. This is a remaining
source-attribution issue, not an unapproved-image bypass.

### F13 — LOW — recursive JSON-LD traversal can overflow

**Status: resolved.** `collectJobPostingNodes()` is iterative and bounded by
depth/node limits at `apps/web/src/jobs/collectors/jsonld.ts:36-49,85-149`;
location traversal is iterative too (`151-221`). The prior 5,000-level nested
array now returns zero postings without throwing; traversal-limit evidence is
reported as partial by the collector.

### F14 — LOW — response-size fallback allocates before checking the limit

**Status: open.** The native stream path is incrementally bounded, but the
no-reader branch at `apps/web/src/jobs/collectors/http.ts:307-335` still calls
`response.text()` before measuring UTF-8 bytes. The exact injected-response
probe called `text()` once, allocated a 1,000,000-character string, then threw
`response_too_large` for a 10-byte limit. Require a bounded reader or a
trustworthy content-length/text contract for custom fetchers. This is low
severity and does not by itself block the stated high/medium gate.

## Image-cache integration regression

**MEDIUM — open: generated same-origin image cache is inert at runtime.**
`apps/web/src/data/job-source-images.ts:60-72,211+` contains 55 local manifest
entries and the corresponding `apps/web/public/jobs/sources` directory contains
55 files. A repository search found no runtime import of `JOB_SOURCE_IMAGES`
outside that generated file. The service still publishes the remote registry
image from `jobSupplyService.ts:311-340`, and the public API returns
`image.url` directly at `apps/web/app/api/jobs/route.ts:422-435,470-475`; it does
not map to the manifest `localPath`. This leaves same-origin caching unused and
keeps the provenance mismatch above visible in runtime output. Integrate the
manifest only after preserving its audit/provenance metadata and validating the
local-path mapping.

## Additional regression checks and cleared behaviors

- Cron authorization still short-circuits before collectors/cache
  (`route.test.ts:114-124`); no auth regression reproduced.
- Cache read failures still fall back to the active validated seed; the focused
  service suite passed the Firestore-failure case.
- Same-title distinct requisitions remain separate: the test at
  `jobSupplyService.test.ts:142-162` passed, while `duplicateClusteringKey`
  remains only a review signal and is not used by `postingKeys()`
  (`jobSupplyService.ts:916-925`).
- Generated collector/config/image scripts remain syntactically valid.

## Verification

- `pnpm --dir apps/web exec vitest run src/jobs/collectors/__tests__/collectors.test.ts src/jobs/__tests__/normalize.test.ts src/services/__tests__/jobSupplyService.test.ts app/api/cron/jobs-ingest/route.test.ts --no-coverage` — **4 files, 45 tests passed**.
- `pnpm --dir apps/web typecheck` — **passed** (only the existing Node 22 vs local Node 24 engine warning).
- `pnpm --dir apps/web exec eslint src/jobs app/api/cron/jobs-ingest/route.ts` — **passed**.
- `node --check apps/web/scripts/generate-jobs-data.mjs`, `generate-job-collector-configs.mjs`, and `cache-job-source-images.mjs` — **passed**.
- Read-only probes reran seed acceptance, URL/SSRF scheme handling, JSON-LD URL and organization mismatch, UTF-8 cache budget, forged cache metadata/image, salary provenance, deadline drift, image provenance counts, image manifest count, and no-reader response-size behavior.
