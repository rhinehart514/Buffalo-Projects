# Wave 7 jobs-ingestion engineering/trust review

Reviewed 2026-08-10 after the generated collector configs, seed corpus, cache service, and cron route were present. Findings below are concrete and limited to the current implementation; line numbers refer to the reviewed working tree.

## Findings

### HIGH — runtime seed bypasses the validated seed acceptance set

- **File/line:** `apps/web/src/services/jobSupplyService.ts:1-5,372-403`; generated corpus `apps/web/src/data/buffalo-jobs.ts:57,10311-10342`.
- **Evidence:** `buildSeedJobPostings()` imports `JOB_SOURCES` and marks every `representativeOpening` `freshness: "current"`. The source registry has 117 sources and 178 representative openings; the generated, opening-validated `BUFFALO_JOBS` has 138 records and explicitly excludes 21 inactive and 43 uncertain validation records. The service therefore bypasses `activeAtSource`, `checkedAt`, validation evidence, and generator exclusions. One registry example is the VA pharmacy-residency opening with deadline `2026-06-01`; more importantly, no-deadline representatives are still forced current without an opening validation.
- **Fix:** Use `BUFFALO_JOBS`/the generated normalized seed as the only seed input. Preserve `activeAtSource`, `checkedAt`, source provenance, and deadline semantics; never infer current status from a representative-opening registry record.

### HIGH — untrusted job URLs accept unsafe schemes and have no reusable host policy

- **File/line:** `apps/web/src/jobs/collectors/http.ts:194-237,280-292`; `apps/web/src/jobs/collectors/jsonld.ts:241-277`; `apps/web/src/services/jobSupplyService.ts:266-292`.
- **Evidence/reproduction:** `extractJsonLdJobPostings('<script type="application/ld+json">{"@type":"JobPosting","title":"N","url":"javascript:alert(1)","hiringOrganization":{"name":"E"}}</script>', 'https://example.test/careers')` returns `applicationUrl: "javascript:alert(1)"`. `canonicalUrl()` and the cache identity normalizer only parse URLs; neither requires HTTPS or rejects `javascript:`, `data:`, `file:`, loopback/private hosts, or a mismatched application host.
- **Fix:** Centralize an HTTPS-only URL validator for all stored links and image URLs, reject unsafe/reserved hosts and schemes, and enforce an approved source/ATS host relation before publishing. Apply a separate SSRF-safe allowlist/egress check at every server fetch. The current scheduled route uses static generated HTTPS configs, but this sink is unsafe for upstream payloads and future config changes.

### HIGH — cache documents can exceed Firestore’s 1 MiB document limit

- **File/line:** `apps/web/src/services/jobSupplyService.ts:26-27,406-419,858-916,932-936`.
- **Evidence/reproduction:** Calling `writeJobPostingCache()` with 100 postings whose titles are 4,000 emoji characters and descriptions are 4,000 emoji characters produced a serialized document of 2,534,158 bytes (2.42 MiB). Only description length and posting count are bounded; title, employer, URLs, location, compensation, source metadata, and total UTF-8 size are not. The mapping of all input postings occurs before the count cap.
- **Fix:** Bound every free-text/URL field before normalization, enforce a deterministic serialized UTF-8 budget below 1 MiB (preferably with headroom), and record truncation/quarantine metadata. Bound raw input before the first large map so a source cannot consume memory before the write cap.

### HIGH — employer/source attribution can be contradicted by JSON-LD

- **File/line:** `apps/web/src/jobs/collectors/jsonld.ts:245-272`; `apps/web/app/api/cron/jobs-ingest/route.ts:249-286`.
- **Evidence/reproduction:** A JSON-LD posting with configured source organization `Canonical Employer` and embedded `hiringOrganization.name = "Impostor"` returns `employer: "Impostor"` while retaining `source.organization: "Canonical Employer"` and the canonical source ID. The cron route normalizes and writes it without an employer/source consistency check.
- **Fix:** Compare embedded employer/hiring organization with the immutable configured source (including an explicit approved-alias table); quarantine mismatches or retain the discrepancy as non-publishable evidence. Do not present a canonical source as the employer for an unrelated JSON-LD posting.

### HIGH — Firestore cache metadata and image fields are accepted without registry/approval validation

- **File/line:** `apps/web/src/services/jobSupplyService.ts:453-515,797-832`; image normalization `apps/web/src/jobs/normalize.ts:645-668`.
- **Evidence/reproduction:** `parseJobPostingCacheDocument()` accepted a healthy cache document with unknown `sourceId: "forged"`, a claimed `canonical-employer` tier, attacker-controlled source URL, and a posting whose source ID did not match the document. It also accepted `image.url: "javascript:alert(1)"` with `reviewState: "unreviewed"`; the read gate would publish it when scan flags and freshness pass. Canonical-tier scoring then lets such metadata win reconciliation.
- **Fix:** Resolve source organization, tier, URL, sector, and image recommendation only from the immutable generated registry keyed by source ID; reject unknown/mismatched source IDs and non-HTTPS/unapproved/unreviewed images before a document can be healthy or merged.

### MEDIUM — active/deadline gates are inconsistent and treat invalid evidence as active

- **File/line:** `apps/web/app/api/cron/jobs-ingest/route.ts:154-167,263-286`; `apps/web/src/services/jobSupplyService.ts:537-604`.
- **Evidence:** The cron gate uses `new Date(deadline)` and returns `true` when parsing fails. The read gate also treats an unparseable deadline as active, and both gates allow `freshness: "unknown"` because they reject only `stale`/`expired`. Date-only semantics disagree: the cron gate compares `new Date("2026-08-10")` (midnight UTC) to `now`, so a posting can be rejected during its deadline day, while the read gate intentionally keeps it active through the day.
- **Fix:** Share one strict parser/gate. Invalid non-rolling deadlines and unknown freshness should quarantine or remain seed-only; date-only deadlines should consistently remain active through the stated date in the chosen timezone.

### MEDIUM — detail-fetch failures are silently published as healthy listings

- **File/line:** `apps/web/src/jobs/collectors/workday.ts:221-229`, `greenhouse.ts:191-204`, `lever.ts:196-205`; route `apps/web/app/api/cron/jobs-ingest/route.ts:263-286`.
- **Evidence:** All generated API configs request details, but each collector catches a detail error and falls back to the list row. The route then requires only title/application URL/external ID, allows unknown freshness/deadline, marks deterministic normalization and active evidence true, and writes the fallback as healthy. A blocked/stale detail endpoint can therefore look like a verified active scan with no partial-scan diagnostic.
- **Fix:** Return per-source/detail failure counts and mark the scan partial; require explicit list-level active evidence or quarantine when required detail fields fail. Do not convert missing detail evidence into healthy status.

### MEDIUM — duplicate clustering key drops distinct same-title requisitions

- **File/line:** `apps/web/src/services/jobSupplyService.ts:640-652,659-715`.
- **Evidence/reproduction:** Two normalized canonical-employer postings, IDs/URLs `req-1` and `req-2`, both titled `Registered Nurse` at `Hospital` in `Buffalo, NY`, share `duplicateClusteringKey: hospital|registered nurse|buffalo ny`. `reconcileJobPostings([a,b], [])` returns one posting (`req-1`). This is the expected collision pattern for standing pools, concurrent requisitions, and multi-location roles.
- **Fix:** Use stable ID or canonical application URL for actual merges. Treat the clustering key as a review/possible-duplicate signal, or require the audited high-confidence cluster evidence before merging; add tests for same-title distinct requisitions and multi-location roles.

### MEDIUM — scan metadata claims HTTP 200 and omits pagination evidence

- **File/line:** `apps/web/app/api/cron/jobs-ingest/route.ts:189-210,274-285`; collector contract `apps/web/src/jobs/collectors/types.ts:15-37,57-60`.
- **Evidence:** Every successful source calls `scanMetadata(..., 200)`, even though the collectors discard response status and may receive any `2xx`; `pagesFetched` is always `null` although API collectors paginate. The cache can therefore advertise an observed 200/full scan without source evidence.
- **Fix:** Propagate response status, pages fetched, and detail/partial counts in a typed collector result. Use `null`/unknown when not observed; never hardcode 200.

### MEDIUM — source writer can erase the last good cache on an empty/quarantined call

- **File/line:** `apps/web/src/services/jobSupplyService.ts:858-916,932-936`.
- **Evidence:** `writeJobPostingCache()` accepts `status: "empty"`/`"quarantined"`, builds a document with zero or withheld postings, and unconditionally `.set()`s it over the source document. A future caller can therefore replace the last healthy postings with an empty scan. The current jobs-ingest route avoids this path for empty/active-missing scans (its test confirms no writer call), so this is a service-contract defense issue rather than a current route regression.
- **Fix:** Preserve the last healthy postings and write quarantine/failed diagnostics separately, or require an explicit replace-empty operation with a source scan token.

### MEDIUM — the 50-second cron budget does not bound cache writes

- **File/line:** `apps/web/app/api/cron/jobs-ingest/route.ts:20-21,217-237,274-286,300-340`; schedule `vercel.json:41`.
- **Evidence:** Collector requests have an abort timer, but `await writeJobPostingCache()` runs after collection with no deadline or adapter timeout. The route has no `maxDuration` export/configuration. A slow Firestore write can outlive the 50-second admission deadline and consume the deployment’s function budget; `elapsedMs` is only reported after completion.
- **Fix:** Give cache writes a deadline-aware timeout/cancellation path, set and verify deployment `maxDuration`, and leave headroom below it. Treat timed-out writes as failed without blocking other source results.

### MEDIUM — salary text marks an anticipated starting range as disclosed

- **File/line:** `apps/web/src/jobs/normalize.ts:513-521`; source `apps/web/src/data/job-sources.ts:342`.
- **Evidence:** Any numeric string with no explicit provenance is assigned `"disclosed"`. The Audacy opening is `$16.00/hour anticipated New York-based starting range`, but normalization marks its numeric compensation disclosed rather than estimated/uncertain.
- **Fix:** Detect cues such as `anticipated`, `estimated`, `starting range`, and `target`, preserve the original text, and set provenance to `estimated` unless the source explicitly states a guaranteed/disclosed range.

### MEDIUM — approved image provenance is mislabeled and fresh cache merges can discard approved images

- **File/line:** generator `apps/web/scripts/generate-jobs-data.mjs:535-547`; service `apps/web/src/services/jobSupplyService.ts:336-352`; route/cache handoff `apps/web/app/api/cron/jobs-ingest/route.ts:274-286` and service `873-880`.
- **Evidence:** The generator calls every approved image whose `imageSourceUrl` differs from the canonical source URL `official_ats`, even when the audit says first-party district/station/careers page. Current generated data has 83 image-bearing records, 29 with this host/provenance mismatch; 12 distinct registry candidates are first-party assets (for example Audacy `audacy.com/wben` and district HR pages). Separately, collector config sources do not carry registry images; a healthy cache candidate with the same URL wins the seed candidate and replaces its reviewed image with an unknown image (reproduction: seed logo + cache same posting without image => reconciled winner has `image.url: null`).
- **Fix:** Carry audit `directPublisherRelationship`/provenance through generation and classify ATS only for an actual ATS relation. Hydrate cache sources from the immutable registry or preserve the reviewed seed image when the collector has no approved image.

### LOW — recursive JSON-LD traversal can overflow the collector

- **File/line:** `apps/web/src/jobs/collectors/jsonld.ts:63-92`.
- **Evidence/reproduction:** A valid 5,000-level nested JSON array in one JSON-LD script caused `RangeError: Maximum call stack size exceeded`; 1,000 levels succeeded. The route catches the failure as a source failure, but a repeatedly hostile page can force repeated failures and CPU/memory churn.
- **Fix:** Traverse iteratively with maximum depth and node counts; convert limit violations to a bounded quarantine reason.

### LOW — custom responses without a stream bypass incremental response-size enforcement

- **File/line:** `apps/web/src/jobs/collectors/http.ts:117-139`.
- **Evidence/reproduction:** When `response.body` has no reader, `readResponseText()` calls `response.text()` first and only then checks bytes. A custom response returning a 1,000,000-byte string with a 10-byte limit is fully allocated before `response_too_large` is raised. Native fetch normally provides a stream, but the public injected fetcher contract explicitly permits an absent body.
- **Fix:** Require a bounded reader or enforce a trustworthy content-length before calling text; otherwise make the fetcher contract expose a byte-limited text reader.

## Explicitly cleared / false alarms

- **Collector pagination and ordinary response bodies are bounded:** generated configs use bounded page/job limits (max 25 pages and 1,000 jobs), and streamed responses enforce the 5 MiB cap. The two residual issues above are the non-stream fallback and recursive JSON-LD shape.
- **Current empty-scan route behavior is safe:** the cron route quarantines empty or active-evidence-missing results without calling the writer; the route test covers this. The writer API remains vulnerable to a future caller replacing a healthy document, as noted above.
- **Cache read failure degrades to seed:** the service catches adapter read failures and returns active seed postings; the focused test covers this. This does not cure the invalid seed selection or forged-document acceptance findings.
- **Cron auth and Firestore client access:** `CRON_SECRET`/signature checks are enforced before collection, and no client-readable/writable `jobPostingCache` rule was found (the ruleset’s default deny applies). No auth/rules bypass was reproduced.
- **Generated image approval itself is not bypassed:** the current generated registry contains 61 image candidates, all `logo-only` or `usable-contextually`; no `needs-review`/`reject` candidate was emitted. The finding is provenance classification and cache preservation, not an unapproved generated asset.
- **Generated collector allow-list and cron schedule are now wired:** the route consumes `SUPPORTED_COLLECTOR_CONFIGS`, and `vercel.json` includes `/api/cron/jobs-ingest`. The earlier heuristic-config and missing-cron concerns are not findings in this revision.

## Verification run

- `pnpm --dir apps/web exec vitest run src/jobs/collectors/__tests__/collectors.test.ts src/jobs/__tests__/normalize.test.ts src/services/__tests__/jobSupplyService.test.ts app/api/cron/jobs-ingest/route.test.ts --no-coverage` — 4 files / 22 tests passed.
- `pnpm --dir apps/web typecheck` — passed.
- `pnpm --dir apps/web exec eslint src/jobs app/api/cron/jobs-ingest/route.ts` — passed.
- `node --check apps/web/scripts/generate-job-collector-configs.mjs && node --check apps/web/scripts/generate-jobs-data.mjs` — passed.
- Read-only `tsx` probes reproduced unsafe JSON-LD URL output, cache document size over 1 MiB, duplicate-key loss, forged cache metadata/image acceptance, JSON-LD stack overflow, and image/provenance counts cited above.
