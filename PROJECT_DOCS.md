# PROJECT_DOCS.md

Root documentation map for Buffalo Projects.

Keep root docs short and current. Deep implementation truth belongs in
code, tests, and focused docs under `docs/` if needed.

## Always Read

- `AGENTS.md`: repo instructions, architecture, routes, commands,
  refusal rules, current drift.
- `WORK-SPEC.md`: work velocity vocabulary and IA contract.

## Read By Task

- `STRATEGY.md`: product bet, copy posture, launch focus, what not to
  build.
- `DESIGN.md`: visual system, interaction rules, join/work-page UI
  behavior.
- `DOMAIN.md`: entities, privacy rules, public serialization, naming
  debt.
- `docs/internal/work-ingestion-contribution-attribution.md`: private
  raw work event, heat map, contributed-project, and contribution
  request spec.
- `README.md`: human setup and repo overview.

## Source Of Truth

- Current route tree: `apps/web/app`.
- Web services: `apps/web/src/services`.
- Domain types: `apps/web/src/types/domain.ts`.
- Shared schema: `packages/schema/src/index.ts`.
- UI primitives: `apps/web/src/components/ui-next`.
- Tokens: `apps/web/src/tokens`.
- Firebase rules: `firestore.rules`, `storage.rules`, and integration
  tests under `apps/web/src/test/integration`.

## Drift Protocol

When docs and code disagree:

1. Verify current behavior in code/tests/browser.
2. Update the smallest doc that owns the stale claim.
3. Avoid copying the same long instruction into multiple root files.
4. If behavior is split across code paths, document it as known drift
   before changing product direction.
