# Operation and activation

## Default state

All new HTTP/UI/MCP entry points are disabled unless `BUFFALO_INTELLIGENCE_ENABLED=1`. The current production homepage, source pipeline and prior MCP tools are unchanged. Chat synthesis additionally requires `BUFFALO_CHAT_MODEL_ENABLED=1` and a server-only `AI_GATEWAY_API_KEY`; without both, it returns deterministic local wording. No scheduled job or external delivery has been activated.

For an authorized isolated preview, use existing demo Auth/Firestore emulators and enable the feature. Routes:

| Route                                                 | Access and behavior                                                                             |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /chat`                                           | Public chat-style entry; optional model synthesis is separately flagged and source-grounded.    |
| `POST /api/intelligence/chat`                         | Rate-limited retrieval plus bounded Gateway synthesis, with deterministic local fallback.       |
| `POST /api/intelligence/discover`                     | Public, rate-limited, strict bounded body. Local baseline only; does not persist the request.   |
| `GET /api/intelligence/context?id=...`                | Current public record and bounded source-backed neighbors.                                      |
| `GET /api/intelligence/changes?source=...&before=...` | Public index-version history with pagination.                                                   |
| `GET /api/intelligence/workspace`                     | Signed-in owner, current private context and revalidated public references.                     |
| `POST /api/intelligence/workspace`                    | Explicit save, pause/resume, remove, outcome or clear with `expectedRevision`.                  |
| `POST /api/intelligence/workspace/refresh`            | Signed-in owner and exact revision/intent. Optional `shadow: true` requires operator authority. |
| `GET /api/intelligence/workspace/export`              | Owner-only export of all currently retained intelligence context.                               |
| `GET/POST /api/intelligence/operator`                 | Verified operator; public coverage/history and counts-only processing controls.                 |
| `GET /api/cron/intelligence-watches`                  | Feature flag, cron flag and exact secret. No paid provider or outbound delivery.                |

MCP additions are `discover_buffalo` and `inspect_buffalo_context`, both public reads. They call the same runtime. `discover_buffalo` owns retrieval, deterministic constraints, optional internal Jev ranking, policy, revalidation and evidence packaging; Jev is not exposed as a separate tool. No private watch or mutation tools are added to the accountless MCP server. Existing SDK, HTTP transport and manifest contracts remain intact.

## Local verification

Use the repository's pinned Node 24.18.0 and pnpm 10.33.4 with the frozen lockfile. No new dependencies are required.

```sh
pnpm --filter @buffalo/web exec vitest run src/intelligence
pnpm --filter @buffalo/web typecheck:intelligence-tests
pnpm --filter @buffalo/web typecheck
pnpm --filter @buffalo/web eval:intelligence --output=artifacts/intelligence/evaluation.json
```

The last command is a synthetic local-only evaluation. Calling the vendor additionally requires both `--jev` and `--allow-paid-model-calls`; this is a deliberate paid action, not a routine test command. No live vendor call was made during implementation.

The emulator suite requires the exact demo project `demo-buffalo-staged`, local Auth on 9099 and local Firestore on 8180. `vitest.build-emulator.config.ts` refuses other projects and non-loopback hosts. The existing `.github/workflows/build-emulator.yml` supplies the full environment and runs both the existing building journeys and new intelligence journeys. Tests create uniquely prefixed synthetic records and clean only their own records. Never run this suite against a live Firebase project.

## Authorized rollout sequence

1. Reconcile the held base stack and pass the existing full repository release gates. Verify the new pages within the actual authenticated shell and inspect publication withdrawal on the deployed preview.
2. Enable the discovery feature on a preview only. Verify coverage and source URLs; incomplete pages must remain labeled. Review the staged `intelligenceWorkspaces.nextDueAt` collection-group index before applying it through the normal authorized deployment path.
3. Verify private save/edit/pause/remove/clear/export and account deletion with isolated test accounts. Smoke-test unchanged public MCP tools and the two new read tools.
4. For optional scheduled checks, configure an authorized scheduler separately. Set `BUFFALO_INTELLIGENCE_CRON_ENABLED=1` and a server-only `CRON_SECRET`. Each invocation handles at most five accounts and one active intention per account. Five-minute `nextDueAt` spacing is a queue hint, not a promised delivery SLA. Measure backlog before increasing adoption. No scheduler entry has been added to the deployment config.
5. For paid shadow review, separately approve provider use and source rights. Configure server-only `TYPESAFE_API_KEY`, exact comma-separated `BUFFALO_JEV_ALLOWED_SOURCE_IDS`, and `BUFFALO_JEV_SHADOW_ENABLED=1`. Explicitly opt the owner's intention into external processing. A verified operator can request that owner's refresh with `shadow: true`. A key alone grants no source rights or spend authority. At most 20 reviews per owner per UTC day are reserved transactionally; each review may retry within its separate bounded attempt budget.
6. MCP ranking is a separate activation. Keep `BUFFALO_JEV_MCP_RANKING_ENABLED=0` until the public MCP rate limit, a global paid-call budget and consent disclosure have been accepted for the deployment. Then configure the same credential and exact source allowlist and enable the flag. A call still uses Jev only when `allowExternalProcessing: true`; otherwise `discover_buffalo` remains local. Provider failure returns bounded local results and unknown usage rather than failing the tool. Do not add a `jev_score` or provider-routing MCP tool.
7. Collect consentful, human-labeled Buffalo cases before proposing model-controlled ranking. Evaluate against the local baseline, missing-source cases, expiry, adversarial records and difficult negatives. Do not promote model scores to notification authority. Global spend caps, real provider integration acceptance and calibration remain release requirements for broader paid use.

## Recovery

Turn off the relevant feature/cron/shadow flag to stop its new behavior. No external messages need recalling because there is no external delivery. Retain owner-controlled state during an outage; errors must not recreate deleted data or reconstruct revoked public text. Roll back source changes using the reviewed PR path, not a destructive database reset.

A failed model call leaves exact billable usage unknown unless returned by the provider. A failed source read does not mean the source has no opportunities. Re-run an identical source journal run only with identical content and timestamp; run IDs and monotonic ordering are enforced. An operator preview is always dry-run until explicitly confirmed.
