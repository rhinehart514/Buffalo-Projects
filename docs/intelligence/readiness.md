# Readiness and remaining work

This is a working implementation of discovery, explicit private intent, bounded watch processing, typed provider integration and source-version history. It is not the complete long-term city intelligence system described in exploration.

## Threats covered in code and tests

| Failure                                             | Enforcement                                                                                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User supplies another owner's ID                    | Strict request schemas reject owner injection; verified auth determines the storage path.                                                                                       |
| Two edits overwrite each other                      | Firestore transaction and exact revision precondition; stale HTTP writes return 409.                                                                                            |
| A retry duplicates an outcome                       | Stable event IDs and receipt/action deduplication, checked after auth and before stale-revision rejection.                                                                      |
| A public project or ask becomes private             | Source-owned public readers are rechecked; receipts contain references, not recoverable copied text.                                                                            |
| Account changes while an export is loading          | Account-keyed component session and mounted checks prevent the prior account's late export from displaying.                                                                     |
| Removing an intention retains deduplication traces  | Intent-associated seen references, receipts and outcomes are erased together.                                                                                                   |
| A model invents confidence, IDs or unbounded output | Fixed Noul schema, known keys, pinned model, byte/candidate/timeout/retry limits and safe fallback.                                                                             |
| Public callers consume paid inference               | Public and cron runtimes are always local; paid review additionally needs source allowlist, explicit consent, operator authority and a daily reservation.                       |
| Provider/source outage becomes false negative data  | Unavailable coverage and unknown accounting are explicit. Partial/failed index runs cannot erase unseen records.                                                                |
| Event dates are guessed by a model                  | Real calendar validation and comparison remain deterministic; undated/expired events are not silently scheduled.                                                                |
| Prompt injection causes an external action          | No executable action handler is exposed to the judgment output. External transport is fixed, redirects denied, and scope bounded. Semantic misclassification is still possible. |
| A click becomes a fabricated successful outcome     | Outcomes require explicit user reporting and retain `self_reported` evidence status.                                                                                            |
| A queued failure monopolizes the first batch        | Bounded failed owners are deferred without recreating missing state. Global fairness and backlog SLOs still need load testing.                                                  |

## Work not claimed complete

The current sources cover six public record kinds with explicit page limits. New procurement/program/resource/organization adapters, licensed Lightcast rights, full raw observation replay, general identity-merge review, embeddings, multi-hop graph discovery and broad source-health automation still need implementation or source-specific agreements. No fake records fill these gaps.

The Jev adapter is contract-tested with synthetic responses. A live credential check, vendor data-processing approval, price/latency measurement, real Buffalo label set, calibration and operational budget management have not been performed. Shadow results are not a production ranking or a permission grant. The default-off MCP ranking path is an architectural seam, not approval to activate paid public inference; it still needs a global spend budget and consent review. There is no generative investigation/escalation agent or automatically generated opportunity proposal pipeline.

Scheduled checks produce private in-app references only. The source-journal operator action is not an upstream crawl. No scheduler, index deployment or TTL policy was activated. Large-scale pagination, work leasing, global spend accounting and observed backlog/latency targets are not established by the small local test set.

No email, push, community ingestion, mentor routing, introductions, applications or partner writes are implemented here. Adding them requires explicit recipient/source authority, durable idempotent delivery, revocation semantics and separate acceptance evidence. MCP remains an access adapter, not the intelligence system itself.

The component browser review exercises actual React search/evidence components with synthetic data. It does not replace a full authenticated Next.js browser journey or a production build. Existing base-stack and repository-wide release findings remain blockers until independently cleared. No baseline, rule or release gate was relaxed.
