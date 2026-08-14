# Design Directions Lab

## Decision to answer

Which interface model can make Buffalo Projects feel like a creative local
institution and dependable public utility while supporting the same real work?
The lab preserves competing possibilities so a reviewer can choose a direction,
combine explicit parts, or reject them without the implementation averaging
them into one safe dashboard.

## Scope

`/design` is a local, noindex, full-viewport judgment lab. `/design/components`
is the stable component inventory. Production `/` and the current public offer
are unchanged.

The lab exercises the same three journeys in every direction:

1. Jobs: inspect a source-attributed Opportunity, reveal facts, inference,
   unknowns, and originating source, then save it privately.
2. Open Cohort: register interest with email and consent without creating an
   account or implying an application or confirmed seat.
3. Builder Workspace: tend a private Project by changing status, recording an
   Update, and naming a next step.

Fixture content is visibly labeled as prototype information and never presented
as a real Buffalo person, job, project, activity, demand signal, or outcome.

## Directions

- **Civic Ledger** uses type, dated source rows, rules, and whitespace with
  almost no containing cards.
- **Workshop Canvas** is a spatial work surface with contextual tools at the
  edges and deliberate asymmetry, not a widget dashboard.
- **Cobalt Ribbon** concentrates cobalt in one functional structure carrying
  orientation and movement instead of scattering blue decoration everywhere.

Each direction owns an independent renderer. Shared journey state and actions
make comparison fair; visual composition is not implemented as variants inside
one universal component.

## Component boundary

Base UI supplies maintained interaction behavior. Inspected shadcn Registry
recipes supply adaptable structure for Item, Field, Input Group, Button Group,
Drawer, and long-form typesetting. Buffalo owns the resulting components,
tokens, copy, state language, and composition. Mobbin references may inform a
specific interaction but are not production dependencies.

Product-specific composition stays explicit:

- Source Thread separates confirmed facts, inference, unknowns, and source.
- Interest Signal completes an accountless interest save and returns a receipt.
- Project Work Surface keeps status, Updates, and next step together.

## Observable proof

- `direction`, `journey`, and `state` are URL-addressable and reproducible.
- The lab covers ready, loading, empty, active, selected, disabled, error,
  success, unavailable, and source-unknown judgment states where applicable.
- Jobs, Open Cohort, and Builder Workspace can be completed by keyboard.
- The lab remains usable at desktop and narrow widths, at 200% browser zoom,
  and with reduced motion requested.
- Automated accessibility checks find no serious or critical violations on the
  principal journey states.
