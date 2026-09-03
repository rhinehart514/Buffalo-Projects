# Buffalo Projects

## Recover context

Confirm this repository is the Git root and inspect the branch and dirty worktree before changing files.

Read [`context/README.md`](context/README.md) first. It maps canonical owners and gives task-specific reading paths. Follow the smallest path that can materially change the work:

- ordinary implementation starts with `context/PRODUCT.md`, the relevant code and tests, and the applicable ADR;
- company, product-direction, roadmap, and public-claim work also requires `COMPANY.md` and `STATE.md`;
- authority, identity, privacy, publication, and external-action work requires `CONTEXT.md`;
- human-facing work requires `context/TASTE.md`;
- read `context/HISTORY.md` only when causality or prior direction matters; and
- use `docs/research/README.md` to select dated evidence instead of loading the research directory broadly.

The repository and reachable systems own current behavior. Dated research, design studies, generated projections, and experiment receipts are evidence from their date, not adopted direction.

## Authority

- Jacob owns new intended direction.
- Reachable production and current external records own live public claims.
- The worktree, configuration, and tests own local implementation claims. Local capability does not prove deployment, use, demand, or outcomes.
- `COMPANY.md` owns durable company meaning and public interpretation; `STATE.md` owns current understanding; `CONTEXT.md` owns canonical domain language; `context/PRODUCT.md`, `context/HISTORY.md`, and `context/TASTE.md` own the durable memory described above.
- `docs/adr` owns accepted architecture. `docs/research` and `docs/gtm` are dated evidence and recommendations. Manifests and delivery configuration own commands, dependencies, and deployment paths.

Preserve disagreements until evidence or the appropriate owner resolves them. Do not promote research, a prototype, generated copy, shipped code, or agent synthesis into project truth by implication.

Public machine descriptions live in `apps/web/app/agents.md/route.ts`, `apps/web/public/llms.txt`, and `apps/web/public/.well-known/buffalo.json`. Keep them aligned with `COMPANY.md`, reachable pages, and `apps/web/src/incubator/openCohort.ts` when changing public claims.

## Trust and implementation boundaries

- Project owners keep their Project, identity, relationships, direction, choices, and credit. Source owners keep authority over their openings, events, services, rules, prices, applications, and decisions.
- Stored builder, Project, Contribution, registration, and work data is private unless its owner explicitly shares it. Open Cohort registration permits only the communication described at registration.
- Owner operations live under `/api/builder/*`; public-safe reads live under `/api/builders/*`. `/api/opportunities` is canonical; `/api/targets` is legacy compatibility.
- Public responses exclude Firebase UIDs, credentials, tokens, raw work events, and private Project data. Admin authority comes from controlled claims. External ingestion, webhooks, invitations, and synchronization are idempotent on stable references.
- `firestore.rules` and `storage.rules` are enforcement boundaries. Admin SDK use still requires API authorization and validation.
- New top-level product nouns, integrations, route families, and shared-package I/O require an accepted product or architecture decision.
- Shared Intelligence, reusable Capability and Infrastructure, first-party product strategy, and institutional competition follow `docs/adr/0005-build-the-shared-intelligence-and-capability-layer.md`; native company language and the current product model follow `docs/adr/0006-use-buffalo-projects-native-company-grammar.md`. Do not force those possibilities into the current products, seven historical territories, or the action lifecycle.
- New consequential products, workflows, customer types, markets, and agent-operated external Actions begin as bounded probes under `docs/adr/0003-expand-through-the-local-action-engine.md`. Intelligence, Capability, and Infrastructure experiments that do not prepare or perform an external Action follow ADRs 0005 and 0006 and still require real usefulness before permanent domain language, shared abstractions, navigation, or public claims.
- Preserve the safer state around builder creation, visibility defaults, account deletion, analytics identity, comment privacy, and co-owner publication. Do not broaden the authenticated invitation without proving the affected boundary.

## Repository and proof

This is a Node 24 and pnpm 10 monorepo. `apps/web` contains the Next.js product and APIs; `apps/cli` and `apps/mcp` contain published adapters; `packages/*` contains shared schema, domain logic, project markdown, density, scanning, and UI. Keep `packages/core` free of I/O.

- Normal repository work: `pnpm check`
- Repository-wide or trust-boundary work: `pnpm check:deep`
- Release-sensitive web work: `pnpm build` plus the relevant Chromium journey
- Firebase rule changes: run the rules suite
- User-facing changes: verify the real journey at desktop and narrow widths, including consequential empty, loading, success, error, and permission states
- Shared design primitives: prove meaningful states through focused component or journey coverage

Report any check that could not run and its exact prerequisite. Preserve unrelated dirty work.

## Code quality

Read [CODING.md](CODING.md) for the shared engineering standard. For non-trivial JavaScript or TypeScript work, also read the [anti-slop guide](tools/oxlint/anti-slop/README.md). Its executable owners are [Oxlint configuration](.oxlintrc.json), the [rules](tools/oxlint/anti-slop/rules), the [ratchet](scripts/check-anti-slop-baseline.mjs), and its [baseline](.anti-slop-baseline.json).

Preserve type evidence, parse untrusted values once at their I/O boundary, inject dependencies through owned interfaces, and construct objects explicitly. Fix the contract before suppressing a rule. A genuine boundary exception may use only a targeted `oxlint-disable-next-line` with a concrete reason. Never use broad disables, rename code to evade a rule, routinely raise the baseline, or trade an inherited finding for a new one. Run `pnpm lint:anti-slop` while implementing and the required repository check before handoff.
