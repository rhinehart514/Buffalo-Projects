# PROJECT_DOCS.md

## Buffalo Projects Documentation Map

Keep root docs short and current.

Implementation truth belongs in code, tests, and focused docs under
`docs/`.

Company/product truth belongs in the smallest document that owns the
decision.

## Always Read

- `AGENTS.md`: repo operating rules for agents and contributors.
- `COMPANY-THESIS.md`: long-term company vision, ecosystem-company
  thesis, software-as-wedge posture.
- `STRATEGY.md`: current product strategy, launch focus, audience, what
  to build now, what to defer.
- `WORK-SPEC.md`: work velocity vocabulary, IA contract, work
  log/product noun.

## Read By Task

- `GTM-ENGINE.md`: daily public shipping, push categories, GTM loops,
  participation tests.
- `ECOSYSTEM-MODEL.md`: event-builder-project-work-validation-opportunity
  system model.
- `DESIGN.md`: visual system, interaction rules, product taste.
- `DOMAIN.md`: entities, privacy rules, public serialization, naming
  debt.
- `docs/internal/work-ingestion-contribution-attribution.md`: raw work
  events, attribution, contribution request flow.
- `docs/internal/*.md`: focused GTM, event-output, bounty, mentor ask,
  copy, launch scope, roadmap, and competitive playbooks.
- `README.md`: setup, routes, monorepo overview.
- `CLAUDE.md`: Claude-specific note pointing to canonical docs.

## Source Of Truth

- Current route tree: `apps/web/app`
- Web services: `apps/web/src/services`
- Domain types: `apps/web/src/types/domain.ts`
- Shared schema: `packages/schema/src/index.ts`
- UI primitives: `apps/web/src/components/ui-next`
- Tokens: `apps/web/src/tokens`
- Firebase rules: `firestore.rules`, `storage.rules`, and integration
  tests under `apps/web/src/test/integration`

## Ownership

| Question | Owner |
| --- | --- |
| What company are we building? | `COMPANY-THESIS.md` |
| How do we grow in 2026? | `GTM-ENGINE.md` |
| How does Buffalo ecosystem activity flow? | `ECOSYSTEM-MODEL.md` |
| What are we building now? | `STRATEGY.md` |
| What is the product noun and IA? | `WORK-SPEC.md` |
| What are the data rules? | `DOMAIN.md` |
| What should the UI feel like? | `DESIGN.md` |
| How should agents/contributors work in repo? | `AGENTS.md` |
| How does work ingestion/contribution attribution function? | `docs/internal/work-ingestion-contribution-attribution.md` |

## Drift Protocol

When docs and code disagree:

1. Verify current behavior in code/tests/browser.
2. Identify which doc owns the stale claim.
3. Update the smallest doc that owns the decision.
4. Avoid copying the same long instruction into multiple root files.
5. If behavior is split across code paths, document it as known drift
   before changing product direction.

## Precedence

Use this order when deciding product direction:

1. Code/tests/browser behavior for current truth.
2. `COMPANY-THESIS.md` for long-term company direction.
3. `STRATEGY.md` for current product strategy.
4. `WORK-SPEC.md` for product noun, work IA, and velocity framing.
5. `DOMAIN.md` for data/entity/privacy rules.
6. `DESIGN.md` for UI judgment.
7. Focused docs under `docs/` for implementation-specific rules.

`COMPANY-THESIS.md` should not be used to justify unfocused product
sprawl.

`STRATEGY.md` and `WORK-SPEC.md` should not be used to cap long-term
company ambition.
