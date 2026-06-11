# The product's own record: /b/buffalo-projects + landing velocity strip

Picked 2026-06-10. Founder's reason: chose this as the landing's proof layer —
the honest trust block available at zero users is the product's own shipping
record, kept by the product itself.

## What it is

Buffalo Projects keeps a Buffalo Projects record of itself. A real builder
page (`/b/buffalo-projects` or equivalent handle) where every public product
push is logged as a milestone with sources attached — commit ranges, deploy
URLs, the shipped surface. Fed through the same write paths users get
(`buffalo-projects-mcp` / owner-authenticated API), not a bespoke CMS.

The landing page then shows a slim, live **velocity strip**: the last ~5
pushes, dated, each linking to its evidence — replacing today's
single-entry `PushCountdown`.

- Feature type: proof (the agent's/product's word isn't trusted; receipts are
  the feature). Secondary: travel — each weekly push auto-becomes postable
  landing content.
- Interaction shape: machine-facing record + a read-only strip on the human
  surface. No new interactive surface.
- Asset it stands on: the product's own real shipping history (verifiable in
  git/deploys — non-fabricable), plus the existing record/milestone substrate.

## Why it survives the agent test

A visitor's own AI can't generate this: the proof is the accumulated, dated,
source-linked history of THIS product shipping, written through the product's
own pipe. It simultaneously proves two claims the landing currently only
asserts: (1) the record auto-populates from tools, (2) the team ships weekly.
Recursive dogfood — the demo is the company using the feature being sold.

## Current state (observed 2026-06-10)

- `PushCountdown` (landing, pinned bottom-right) reads a hardcoded `PUSHES`
  array in the component; currently one real entry ("The Buffalo events map",
  shipped 2026-05-31, links `/events`). Renders countdown only for a real
  future push; honest, but a stale single entry advertises slow cadence.
- DESIGN.md already requires push surfaces to feel participatory and the
  countdown to be a real surface, not decoration.
- GTM doctrine (GTM-ENGINE.md, gtm-context.md) mandates regular public pushes;
  this feature makes the landing consume that cadence automatically, so the
  push contract and the landing stop being separate obligations.

## Build notes

- Create the product's builder record with real history backfilled from actual
  shipped pushes (git history / release notes are the source of truth — never
  invent entries or dates).
- Landing strip reads from the record (server-rendered or streamed; Next.js
  PPR makes a live hole in a static page cheap). Hardcoded `PUSHES` array is
  deleted; the record becomes the single source.
- Empty/early state: if the record has few entries, show the few — never
  filler (repo rule: missing content renders as nothing, not system copy).
- Each strip entry: date, one-line push name, link to the shipped surface
  and/or the milestone's sources. Neutral facts only — no self-scoring.
- Future pushes with a real date may keep the countdown treatment; the
  "choose what ships next" participatory option (DESIGN.md) is compatible but
  is NOT in this spec's scope.

## Proof plan (done = proven)

- `/b/buffalo-projects` is live in production, public, non-empty, and its
  JSON twin returns 200 with the push milestones (status checks must use the
  JSON twin — dynamic pages stream 200 even for not-found).
- At least one new push is logged through the real MCP/API write path (not
  hand-edited data) and appears on the landing strip without a code deploy.
- Screenshot of the landing strip rendering live record data; the hardcoded
  array is gone from the codebase.

## Research this stands on (2026-06-10 sweep)

- Trust block immediately after hero is the category convention (Evil
  Martians, 100 dev-tool pages, 2025-07); at zero users, real usage stats and
  logos are unavailable — the product's own record is the only non-fabricated
  fill.
- Heroes/proof in mid-2026 show the system working: Vercel puts real customer
  build metrics in the hero; Val Town's hero is an agent using the product;
  Linear shows an agent working issues. Adjectives are out; receipts are in.
- The claims-based profile category died 2025–26 (Read.cv, Polywork, Bento);
  survivors sell records that update themselves. A landing that demonstrably
  updates itself from the product's own pipe states the thesis without copy.
