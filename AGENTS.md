# Buffalo Projects

## Recover context

Confirm this repository is the Git root and inspect the branch and dirty worktree before changing files.

Read:

- `STATE.md` for the best current understanding, material uncertainty, and attention
- `CONTEXT.md` for canonical domain language shared across products and probes
- `context/PRODUCT.md` for current product behavior and boundaries
- `context/HISTORY.md` when causality or prior direction matters
- `context/TASTE.md` before changing what a person sees, reads, understands, chooses, or does
- the relevant file under `docs/adr` before changing an accepted architecture boundary

The repository and reachable systems own current behavior. Dated research, design studies, generated projections, and experiment receipts are evidence from their date, not adopted direction.

## Authority

- Jacob owns new intended direction.
- Reachable production and current external records own live public claims.
- The worktree, configuration, and tests own local implementation claims. Local capability does not prove deployment, use, demand, or outcomes.
- `STATE.md` owns current understanding; `CONTEXT.md` owns canonical domain language; `context/PRODUCT.md`, `context/HISTORY.md`, and `context/TASTE.md` own the durable memory described above.
- `docs/adr` owns accepted architecture. `docs/research` and `docs/gtm` are dated evidence and recommendations. Manifests and delivery configuration own commands, dependencies, and deployment paths.

Preserve disagreements until evidence or the appropriate owner resolves them. Do not promote research, a prototype, generated copy, shipped code, or agent synthesis into project truth by implication.

Public machine descriptions live in `apps/web/app/agents.md/route.ts`, `apps/web/public/llms.txt`, and `apps/web/public/.well-known/buffalo.json`. Keep them aligned with reachable pages and `apps/web/src/incubator/openCohort.ts` when changing public claims.

## Trust and implementation boundaries

- Project owners keep their Project, identity, relationships, direction, choices, and credit. Source owners keep authority over their openings, events, services, rules, prices, applications, and decisions.
- Stored Builder, Project, Contribution, registration, and work data is private unless its owner explicitly shares it. Open Cohort registration permits only the communication described at registration.
- Owner operations live under `/api/builder/*`; public-safe reads live under `/api/builders/*`. `/api/opportunities` is canonical; `/api/targets` is legacy compatibility.
- Public responses exclude Firebase UIDs, credentials, tokens, raw work events, and private Project data. Admin authority comes from controlled claims. External ingestion, webhooks, invitations, and synchronization are idempotent on stable references.
- `firestore.rules` and `storage.rules` are enforcement boundaries. Admin SDK use still requires API authorization and validation.
- New top-level product nouns, integrations, route families, and shared-package I/O require an accepted product or architecture decision.
- New products, workflows, customer types, markets, and agent-operated work begin as bounded probes under `docs/adr/0003-expand-through-the-local-action-engine.md`. Do not promote them into permanent domain language, shared abstractions, navigation, or public claims until recurring attempts, results, trust boundaries, and distribution earn that move.
- Preserve the safer state around builder creation, visibility defaults, account deletion, analytics identity, comment privacy, and co-owner publication. Do not broaden the authenticated invitation without proving the affected boundary.

## Repository and proof

This is a Node 24 and pnpm 10 monorepo. `apps/web` contains the Next.js product and APIs; `apps/cli` and `apps/mcp` contain published adapters; `packages/*` contains shared schema, domain logic, project markdown, density, scanning, and UI. Keep `packages/core` free of I/O.

- Normal repository work: `pnpm check`
- Repository-wide or trust-boundary work: `pnpm check:deep`
- Release-sensitive web work: `pnpm build` plus the relevant Chromium journey
- Firebase rule changes: run the rules suite
- User-facing changes: verify the real journey at desktop and narrow widths, including consequential empty, loading, success, error, and permission states
- Shared design primitives: expose meaningful states on `/design` and keep its showcase coverage green

Report any check that could not run and its exact prerequisite. Preserve unrelated dirty work.
