# Buffalo Projects

Make it easier to make things happen in Buffalo.

## Start here

1. Confirm this repository is the Git root. Inspect the branch and dirty worktree before relying on context or changing files.
2. Read `STATE.md` for consequential company, product, GTM, operating, funding, expansion, positioning, current-work, or evidence decisions.
3. Read `PUBLIC.md` before changing outward narrative or claims.
4. Read the nearest `STRATEGY.md` when judgment is required. Read global, root, and nearer `DESIGN.md` files before changing what a person sees, reads, understands, chooses, or does.
5. Load only the nearest code, tests, manifest, ADR, research, or operating material that can change the move.

Routine implementation usually needs this file, the nearest code, and the nearest package manifest.

## Authority

- Jacob owns new intended direction.
- `STATE.md` owns accepted company meaning, current evidence, strategic dispositions, contradictions, and next proof.
- Reachable production at `https://buffaloprojects.com` and current external records own live public claims.
- The worktree, configuration, and tests own local implementation claims. Code proves capability, not deployment, use, demand, or outcomes.
- `PUBLIC.md` owns public meaning and claims boundaries. It cannot overrule live reality.
- `DESIGN.md` owns active interface decisions; rendered behavior, tokens, components, and routes are the closest visual truth.
- `docs/adr` owns accepted architecture decisions. `docs/research` and `docs/gtm` are dated evidence and recommendations, not adopted direction.
- Manifests and delivery configuration own commands, dependencies, enforcement, and deployment paths.

When sources disagree, preserve the disagreement until the correct owner or evidence resolves it. Never turn research, a prototype, generated copy, shipped code, or agent synthesis into accepted company truth by implication.

Repository context is private working material. Public machine descriptions in `apps/web/app/agents.md/route.ts`, `apps/web/public/llms.txt`, and `apps/web/public/.well-known/buffalo.json` are outward claims. Keep them aligned with reachable pages and `apps/web/src/incubator/openCohort.ts`.

## Work from reality

1. Recover the intended result from the conversation, product, code, tests, configuration, data, and external evidence before asking Jacob to reconstruct it.
2. Keep accepted direction, local implementation, deployment, live mutable state, use, and outcomes distinct.
3. Find the constraint blocking the next real result and make the strongest reversible move in scope.
4. Preserve contradictions until evidence or authority resolves them.
5. Prove the changed reality at the closest owner. A plan or file is not completion.

Bring Jacob in for public publishing, external communication, meaningful spend, production impact, irreversible deletion or migration, security or permission changes, sensitive exposure, and legal or contractual commitments. Do useful work up to that boundary first.

## Product and trust boundaries

- Project is the only durable top-level work object. Public language uses ordinary nouns and actions.
- The Project Owner keeps their Project, identity, relationships, direction, choices, and credit.
- Builder, Project, Contribution, registration, and work data are private unless the owner explicitly shares them. Stored data never becomes public by default.
- Open Cohort registration permits only the communication described at registration. It does not permit publication of identity or work.
- Source owners remain responsible for their openings, events, services, rules, prices, applications, and decisions.
- Owner operations live under `/api/builder/*`; public-safe reads live under `/api/builders/*`.
- `/api/opportunities` is canonical; `/api/targets` is legacy compatibility.
- Public responses exclude Firebase UIDs, access tokens, API-key hashes, raw work events, private Project data, and vouch tokens.
- Admin authority comes from controlled claims. External ingestion, webhooks, invitations, and provider synchronization are idempotent on stable references.
- `firestore.rules` and `storage.rules` are enforcement boundaries. Admin SDK use still requires API authorization and validation.
- New top-level product nouns, integrations, route families, and shared-package I/O require an accepted product or architecture decision.

Preserve the safer state around known builder-creation, visibility-default, account-deletion, analytics-identity, and comment-privacy drift. Do not broaden the authenticated invitation until the relevant boundary is repaired and proved.

## Repository shape

This is a Node 24 and pnpm 10 monorepo. The nearest manifest owns commands and dependencies.

- `apps/web`: Next.js product and APIs.
- `apps/web/app/(map)`: the shared full-viewport Map at `/`, `/jobs`, and `/events`.
- `apps/web/app/(public)`: public reading routes.
- `apps/web/app/(utilities)`: focused Job and Event routes.
- `apps/web/src/map`, `jobs`, `events`, and `organizations`: public-information behavior.
- `apps/web/src/incubator`: active Open Cohort facts, registration, communication, and removal tokens.
- `apps/web/src/services`: shared infrastructure and inherited behavior awaiting a clearer owner.
- `apps/cli` and `apps/mcp`: published developer adapters.
- `packages/*`: shared schema, pure domain logic, project markdown, density, scanning, and UI. Keep `packages/core` free of I/O.

Generated and experimental design boards remain references until explicitly promoted. Preserve inherited authenticated behavior safely without presenting it as the current public invitation.

## Proof

- Domain, serializer, and privacy changes cover owner, shared or link-only, public, and unauthorized states.
- Firebase rule changes pass the rules suite.
- User-facing changes use the real journey at desktop and narrow widths, including consequential empty, loading, success, error, and permission states.
- Shared primitives expose meaningful states on `/design` and keep showcase coverage green.
- Public-claim changes verify the rendered route and aligned machine-readable surfaces.
- Normal repository work passes `pnpm check`; repository-wide work passes `pnpm check:deep`. Release-sensitive web work also passes `pnpm build` and the relevant Chromium journey.

Report the exact prerequisite for any check that cannot run. Preserve unrelated dirty work. Lead the final account with what became true, the evidence, and any consequential decision that still belongs to Jacob.
