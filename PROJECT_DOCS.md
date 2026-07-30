# Buffalo Projects Documentation Map

Keep each decision in the smallest authoritative document. Do not create
a second strategy in a feature brief or copy the full doctrine into
agent context.

Do not preload every document. Start with the task and current implementation,
then read only the authority needed to resolve consequential ambiguity.

## Read by task

- `MISSION.md` and `POSITIONING.md`: product head and market claim.
- `STRATEGY.md`: current product choices, offerings, gates, and
  non-goals.
- `structure.md`: product and GTM model, including current-schema drift.
- `FORWARD.md`: current decisions, evidence, and next-choice queue.
- `GTM-ENGINE.md`: durable product-market doctrine and the relationship
  between systems, motions, campaigns, bets, releases, and outcomes.
- `gtm-context.md`: live Buffalo Projects GTM configuration, audiences,
  competitors, campaigns, and proof state.
- `docs/internal/2026-gtm-playbook.md`: operating cadence and campaign
  brief.
- `docs/internal/cohort-led-gtm-system.md`: cohort-led and Project Drop
  interaction.
- `COMPANY-THESIS.md`: long-term company ambition and boundaries.
- `ECOSYSTEM-MODEL.md`: actors and exchanges around the product center.
- `WORK-SPEC.md`: record vocabulary and Work Entry contract.
- `DOMAIN.md`: current entities, privacy, serialization, lifecycle, and
  naming rules.
- `DESIGN.md` and `PRIMITIVES.md`: visual and interaction direction.
- `docs/internal/work-ingestion-contribution-attribution.md`: raw work
  events, attribution, and contribution requests.
- `README.md`: setup, current route inventory, and monorepo overview.

Research briefs and dated audits are evidence, not authority. A question
or rejected claim in those files does not override the documents above.

## Source of implementation truth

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
| What is the product head? | `MISSION.md`, `POSITIONING.md` |
| What company can the first product earn? | `COMPANY-THESIS.md` |
| What are we building and testing now? | `STRATEGY.md` |
| How do the product and GTM concepts relate? | `structure.md` |
| What do we do next? | `FORWARD.md` |
| How does product development become GTM? | `GTM-ENGINE.md` |
| What is the live Buffalo GTM configuration? | `gtm-context.md` |
| How do ecosystem actors and exchanges fit? | `ECOSYSTEM-MODEL.md` |
| What vocabulary describes the record? | `WORK-SPEC.md` |
| What are the current data and privacy rules? | `DOMAIN.md` |
| What should the UI feel like? | `DESIGN.md`, `PRIMITIVES.md` |
| How should work in the repository proceed? | `AGENTS.md` |

## Precedence and drift

1. Code, tests, and rendered behavior own current implementation truth.
2. `MISSION.md` and `POSITIONING.md` own the product head.
3. `STRATEGY.md` and `structure.md` own current choices and model.
4. `FORWARD.md` owns current decisions and order.
5. `DOMAIN.md` and `WORK-SPEC.md` own data/privacy and record vocabulary.
6. `GTM-ENGINE.md` owns durable operating doctrine; `gtm-context.md`
   owns its live Buffalo configuration.
7. Focused documents own only their named implementation or research
   question.

When code and doctrine disagree, record the disagreement before changing
behavior. Current implementation language is evidence, not an automatic
strategy veto. Strategy is direction, not permission to claim an
unshipped capability as live.
