# Signature Components — Workflow

Scoped to the **temporary `/events` GTM asset**. This doc dies with the asset.
It references the canonical docs; it does not duplicate them.

- Product truth: `STRATEGY.md` (repo root)
- Visual identity, tokens, bans: `DESIGN.md` (repo root)
- Repo rules: `AGENTS.md`
- Portable floor + AI-build brief + de-generic moves: `~/.agents/global/DESIGN.md`
  (Anti-Generic Gate) and `~/.agents/global/DESIGN-REFERENCES.md`
- Register + slop test: impeccable `reference/brand.md`

## Register & calculus

- **Brand register.** Design IS the product here; this is a public campaign
  surface, the first impression before the fall launch.
- **Temporary & severed.** Build only in `(gtm)/events/_components/`. Do NOT
  extract into `@/components/ui-next` — it is throwaway. Match effort to lifespan:
  signature where it is the public impression, not gold-plating every utility.
- **Identity-preserving.** Geist, dark canvas, brand blue `#2F73F0` as status
  accent are committed identity (`DESIGN.md`, `brand.md` §identity-preservation).
  Do not relitigate palette or font. Express the signature _within_ the identity.
- **Honest.** Never render community-suggested or unverified data as live/verified.
  Claim and Suggest stay review-queue honest (`STRATEGY.md`, `AGENTS.md`).

## POV (the thesis the components serve)

The header promises _"a seasonal map of the Buffalo rooms."_ Today it renders as a
dark sidebar + one blue accent + a grid of identical cards: the modal category
dashboard. **Deliver the seasonal map.** Every signature component earns its place
by making the page feel like a living map of the Buffalo builder ecosystem over a
season, not a list of events.

Inverse slop test (run before any commit): describe what you built the way a
competitor would describe theirs. If the sentence fits the modal events dashboard,
restart.

## Targets (ranked)

1. **FamilyCard** — currently an _identical card grid_ (impeccable absolute ban).
   Highest-leverage signature.
2. **Page composition** (`screen.tsx`) — deliver the map, not the dashboard.
3. **DeckRail** — colored dots with no decoded meaning → make the rail mean the
   ecosystem.
4. **MonthCalendar / RecurringBand** — the signature seasonal/time visualization.
5. **SubmitEvent form** — the contribution moment (review-then-publish).

## The workflow (per component)

Each phase is gated by a doc. Do not skip the gate.

0. **Anchor** — read `STRATEGY.md` (truth), `DESIGN.md` (identity + bans),
   `brand.md` (register). Write the POV sentence for this component. Name the
   anti-reference: the generic version it must NOT become.
1. **NEED** — where does the current component hit a ban or generic tell? If the
   default serves the content fine, do not signature-ify it.
2. **ONE MOVE** — the single signature idea, bound to real `Room` data (cadence,
   instance count, recency, ecosystem group). Information/interaction over visual
   skin (`DESIGN-REFERENCES.md` Signature Component Brief). One move, not ten.
3. **BUILD** — scoped to `_components/`. Reuse `@/components/ui-next`, `@/data/
buffalo-events` types, tokens, `framer-motion` + `lib/animations` `EASE`. No new
   permanent primitives. No hardcoded color (tokens / `BRAND_BLUE`).
4. **STATES** — empty, sparse (1-3), dense, loading (deterministic, no spinner),
   error, overflow. Test against real worst-case data: longest event name,
   recurring vs dated, zero-instance family, past vs upcoming.
5. **GATE** — screenshot the rendered whole at desktop + mobile. Run:
   - impeccable slop test, first AND second order (category-reflex check)
   - `DESIGN.md` bans (no cards-in-cards, no pulsing dots, no gradient, no
     side-stripe borders, no mono-as-personality)
   - the inverse competitor-sentence test
     Fix material defects, re-screenshot. Judge motion feel by hand (150-250ms,
     `EASE.out`). A screenshot you did not read does not count.

## Build order

Anchor + POV once for the whole asset, then run the per-component workflow in
target order. Stop at each component's GATE before moving on. Commit per component
so each signature move is reviewable in isolation.
