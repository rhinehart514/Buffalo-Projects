# Buffalo intelligence

This implementation adds a shared discovery and private-watch system beneath the existing web app and public MCP endpoint. It extends Firebase, current domain-owned publication readers, and the installed MCP SDK. It does not migrate storage or replace Projects, WorkEntries, asks, exhibits, Spaces, Jobs or Events.

## What a person can do

Open `/chat` (or the original `/intelligence` entry), describe an objective, and inspect mixed public results with explicit source evidence and coverage gaps. Search is accountless and does not save the request. `/intelligence/[id]` shows related records connected by actual published organization or place identifiers, not invented partnerships. When the separate chat-model flag and AI Gateway key are configured, `/chat` may ask a model to summarize only the revalidated public shortlist. Retrieval, citations, source authority and every consequential action remain deterministic. Public web search never invokes Jev. The public MCP may use Jev internally only when its separate ranking flag, provider credential, source allowlist and per-request external-processing consent are all present.

Through `/api/intelligence/workspace` (the signed-in page was retired in November 2026; the data and routes remain), a person can explicitly save a private intention, edit, pause, resume, remove or check it. Match receipts retain identities and versions rather than copies of other owners' content. Results are re-read before display; unavailable or changed source material is not reconstructed. Record an outcome, export retained data, or clear the workspace. Deletion of an account recursively removes this nested state through the existing deletion service. Confirmations are in-page and keyboard-accessible.

At `/manage/intelligence`, authenticated operators inspect coverage, versions and source health, preview or commit public index changes, and run a bounded private-watch check. This page does not expose other people's intentions. Existing home/navigation and all production behavior remain unchanged while the feature is disabled.

## Code boundaries

| Area                    | Implementation                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Evidence and identities | `src/intelligence/contracts.ts`, `identity.ts`: strict source-backed records, stable IDs/content hashes, observed versus declared evidence, known versus unknown check times.           |
| Current public state    | `sources.ts`: existing owning-domain public readers and revocation checks. Source failures remain unavailable, not invented empty inventories.                                          |
| Relationships           | `context.ts`: shared published organization/place IDs and current-source checks. No fuzzy identity merges, inferred social edges, or public people profiles.                            |
| Retrieval               | `retrieval.ts`: bounded text/synonym baseline, exact date/location/type constraints and expiry; 48 default candidates. This is not embedding or model inference.                        |
| Judgment and policy     | `discover.ts`, `policy.ts`, `providers/jev.ts`: independent typed relevance/actionability/urgency, source permissions, explicit versioning, shadow comparison and fallback.             |
| Persistence             | `store.ts`, `workspace.ts`: real owner-checked Firestore transactions, revision conflicts, idempotent outcome retry and bounded private retention.                                      |
| Watches                 | `runtime.ts`: round-robin intentions, change-version deduplication, five-account batches, failure deferral and private in-app results. No outbound delivery.                            |
| Source history          | `journal.ts`, `knowledgeStore.ts`: transactional, monotonic, replayable public index version changes. Partial/failed runs cannot imply removals. Default operator operation is dry-run. |
| Shared access           | `/api/intelligence/*`, `mcp.ts`, existing `app/mcp/publicServer.ts`: one discovery implementation.                                                                                      |
| Evaluation              | `evaluation.ts`, `scripts/intelligence-eval.ts`, focused tests and real-emulator journeys. Synthetic cases are regression evidence, not model calibration or customer outcomes.         |

## Connected coverage and limits

Jobs and Events use current published snapshots, not a new live citywide crawl. Asks, exhibits and weekly outputs use the first public page (at most the owning reader's page size); more pages are explicitly marked outside the candidate window. Spaces use current public projections. Source-level read deadlines bound these reads and unavailable sources stay visible in coverage.

Organizations, programs, procurements, standalone projects and resources are valid future record kinds but currently return `not_connected` as standalone inventory. Organization and place identifiers already connect current Jobs/Events/Spaces. There is no new private-person index, Lightcast redistribution, Slack ingestion, mentor routing or fabricated cold-start activity.

The source journal records entry, change or departure from the **published index**, not proof that a job opened/closed or an event was canceled upstream. It retains public identifiers, hashes, observation timestamps and run provenance, not raw source text. Each source state is bounded to 5,000 records and 700 KB; history pages contain at most 20 runs. The existing Event acquisition pipeline remains its source owner's responsibility. Full raw-snapshot retention, general crawler onboarding, probabilistic entity resolution, embedding search and graph expansion are not implemented here.

## Storage and privacy

Private data lives at `builders/{uid}/intelligenceWorkspaces/state`. Authentication determines `uid`; clients cannot name another owner. The transaction checks current account status and the exact expected revision. Limits: 20 intentions, 100 match receipts, 500 deduplication references and 200 self-reported outcomes. Removed intentions erase their associated retained receipt, outcome and deduplication data. Clearing context does not reset a daily external-review spend reservation.

Public source-version state lives at `intelligenceSourceState/{sourceHash}` with bounded `runs` history. An `expiresAt` timestamp is supplied for possible 180-day TTL, but **TTL has not been enabled and no expiry is promised**. No security rule was relaxed. The new due-work collection-group index is staged in `firestore.indexes.json`, not applied to a live database.

Never substitute cached text for revoked source authority. User-reported attendance, applications and outcomes are not independently verified. A source-backed link is not a permission grant, introduction, booking or employment judgment. The system neither ranks people for employers nor sends applications.

## Jev implementation

The adapter pins `jev-1.13.0` and calls `POST https://api.typesafe.ai/v1/systemone` only after authorization. It implements the official Noul yes/no probability contract, not a fictional independent confidence field. Question keys are only response identifiers; each instruction names its actual candidate context. Exact arithmetic, dates, source authority and side effects stay in code.

Before sending data, every candidate source must be explicitly allowlisted and the user must have authorized external processing. Calls go through the shared Jev runner in `src/services/jev.ts` (the TypeSafe SDK) with a six-second attempt timeout and one retry for interactive discovery. Requests are byte-bounded with a finite per-review candidate count; answers are validated against exact questions, the pinned model version and 0..1 probabilities. Failure falls back to local ranking and reports usage as unknown where the provider did not return accounting. Payloads and credentials are not included in logs or public errors.

Jev remains an implementation detail of discovery, not an MCP tool. The public web search and scheduled watches cannot initiate paid calls. Operator shadow review stores versioned judgment without changing result ordering. A separate, default-off MCP ranking flag can apply the same bounded judgment pipeline before `discover_buffalo` returns its shortlist; failure falls back to local ranking. The MCP contract stays one read operation, and no provider output can override source withdrawal, exact filters, permissions or side-effect policy. No local model calibration, live key check, provider SLA measurement, cost benchmark, fine-tuning or autonomous action is claimed.

The first ranked axes remain deliberately narrow: relevance, actionability and interruption value. Exact dates, expiry and source freshness stay deterministic because the provider is not trusted with arithmetic or source authority. Gaps and the `review`/`inspect` disposition tell an agent when deeper investigation is warranted; Buffalo does not perform that generative investigation itself.

The intended split is: Buffalo supplies current local reality and evidence; Jev decides which bounded records deserve cognition; the calling agent supplies conversation, research and planning. A later phase may materialize versioned judgments when public records change so active private intentions can be checked once and queried cheaply. This PR stores versioned judgments on private match receipts and deduplicates watch results, but it does not yet build a cross-user opportunity graph or grant notification authority to a model score.

Official contract checked September 22, 2026: [API](https://docs.typesafe.ai/api), [model limitations](https://docs.typesafe.ai/model-jaggedness/jev-1.13). The vendor documents weaknesses with numbers, dates, indirect questions and adversarial state. Precisely typed output does not establish factual correctness.

## Release boundary

See [operation and activation](operations.md), [threat model and remaining work](readiness.md), and [verification evidence](verification.md). This branch is staged behind flags and held unmerged. Passing focused tests is not a deployed system, complete Buffalo coverage, a calibrated decision service, or clearance to contact anyone.
