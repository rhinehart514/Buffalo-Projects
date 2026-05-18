# A-Grade Design, Routing, And Launch Surface Task List

Last updated: 2026-05-16

This list replaces the stale dashboard-era audit. The canonical authenticated IA is `/app`, `/app/projects`, `/app/sources`, `/app/use`, `/app/signals`, and `/app/settings`.

## Done In Current Cleanup

- [x] Add permanent redirects from legacy `/dashboard/...` routes to canonical `/app` routes.
- [x] Add permanent redirects from removed `/app/log`, `/app/profile`, `/app/project`, `/app/integrations`, `/app/opportunities`, `/app/analytics`, and `/app/cohort` routes.
- [x] Remove active product copy that says features are "coming soon" or "not implemented" where the product already has a canonical fallback.
- [x] Update score-decay email links from `/dashboard/log` and `/dashboard/settings` to `/app` and `/app/settings`.
- [x] Extend launch-surface verification so stale route references fail the build check.

## Priority 1: Canonical Route Surface

- [ ] Keep public navigation focused on `/`, `/example`, `/how-it-works`, `/opportunities`, `/cohorts`, `/join`, `/signin`.
- [ ] Keep authenticated navigation focused on `/app`, `/app/projects`, `/app/sources`, `/app/use`, `/app/signals`, `/app/settings`.
- [ ] Do not recreate standalone dashboard, log, profile, integration, analytics, opportunity, or cohort app pages.
- [ ] Audit transactional emails and notification payloads for route names before launch.
- [ ] Add E2E coverage for `/dashboard/*` and removed `/app/*` redirects.

## Priority 2: Design-System Alignment

- [ ] Treat the evidence-workspace system as the canonical product theme; reserve glass and blur for explicit supporting material.
- [ ] Retire light editorial tokens in docs unless explicitly scoped to isolated marketing experiments.
- [ ] Replace hardcoded glass colors in `ScoreCard`, `ProfileViewsWidget`, and `CoachDraftsPanel` with semantic classes.
- [ ] Keep `Surface`, `Button`, `Input`, `Composer`, and `PageShell` as the default primitives for new product UI.
- [ ] Avoid generic repeated card grids when a product artifact, evidence layer, path, or timeline would explain the workflow better.

## Priority 3: Key Surface Polish

- [ ] `/`: keep the artifact mockup first-viewport and make the project path feel like a live product demo, not a marketing section.
- [ ] `/example`: show concrete profile/project anatomy and use real example data where possible.
- [ ] `/opportunities`: preserve the "downstream of project proof" framing and avoid letting the board become the product's first impression.
- [ ] `/b/[handle]` and `/b/[handle]/[project]`: prioritize evidence hierarchy, provenance, privacy state, and clear next action.
- [ ] `/app`: make the capture -> compile -> repair -> send path visually dominant.

## Priority 4: Verification

- [ ] `npm run verify:launch-surface`
- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run build:skip-verify`
- [ ] Browser smoke: `/`, mobile `/`, `/example`, `/opportunities`, `/signin`, `/dashboard/log`, `/app/profile`
