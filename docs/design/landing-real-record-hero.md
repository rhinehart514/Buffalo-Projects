# Landing — the real record IS the hero

> **Status — superseded 2026-07-15.** Historical implementation and design
> receipt. The record is no longer the product or landing center;
> `POSITIONING.md`, `STRATEGY.md`, and `DESIGN.md` own the current
> cohort/Project Drop direction.

Decided 2026-06-17 (founder picked via `/design`). Refinement of the public
landing hero (`apps/web/app/(public)/_components/`).

## The problem (why the founder called it generic)

The landing marketed the product with **fakes instead of the product**:

- `BuffaloDuskBackdrop` loaded a literal painting PNG (`/landing/buffalo-dusk.png`)
  — read as an obvious pasted picture, no tie to the product.
- `ProjectRecordPreview` was, per its own header, "presentational only (no real
  data) — an illustration." Skeleton lines, a fake SVG building, a fake "+3".
- `VouchVisual` fabricated a testimonial and attributed it to a **real named
  person** (Alan Soto, MakeOpenSource president) — a guardrail violation.
- The pixel reveal was a generic decorative dissolve.

This is exactly the anti-generic gate's failure mode: each part plausible,
nothing reflecting a real decision or real data.

## The decision

**Stop drawing the product; let the real record be the hero.** On-thesis:
MISSION says craft is the moat and structure says "the record IS the app," and
the `RecordCard` keystone already shipped. Direction picked over two
alternatives (a motion-led "scatter into a record"; a collective "Buffalo made
of its builders" skyline — the latter deferred because MISSION says don't light
the collective at zero builders).

The ONE primary thing on the hero: the real record, glowing on dark film. What
that prominence claims: *this is a real, sendable, agent-readable record — not a
marketing mock.*

## Built (hero — done + verified 2026-06-17, typecheck green, no console errors)

- `DarkFilmBackdrop.tsx` (new) replaces the painting: token-driven dark-film
  atmosphere — a rationed-blue radial (`hsl(var(--success))`, mirroring
  RecordBento's sanctioned light) + film grain (inline feTurbulence) + vignette
  + legibility scrims. No raster asset. Static → reduced-motion-safe.
- Hero right column now renders the **real `RecordCard` `featured` variant** (the
  shipped keystone, the same object `/b/[handle]` uses), fed by
  `buildProductRecordCard()` in `productRecord.ts` — real public pushes when they
  exist, an honest shipped-artifact baseline (MCP / JSON twin / CLI, all on
  POSITIONING's "Proven" list) until then. Never a mock, never a fabricated metric.
- The pixel idiom now MEANS something: the card materializes out of the film via
  `PixelReveal` (fill = `FILM_BASE`) — "the record resolves into being."
- Hero scoped `.dark` so the nav light/dark toggle can't lighten the cinematic band.
- Headline aligned to the committed POSITIONING frame: "Show what you actually shipped."
- `VouchVisual` rewritten honest: vouch *structure* (named witness, scoped, on
  the record) + the real "Request a vouch" affordance. No invented quote, no real person.

## References (Mobbin, by URL — what each proves)

- Resend — https://mobbin.com/sites/sections/3e29d44f-de0b-4b87-8d3e-f913f7651e5b
  — real artifact as hero, dark, lit like an object on a table.
- Read.cv — https://mobbin.com/screens/311e67f5-365c-43b5-8279-25597de6cd22
  — a record can BE beautiful enough to be the whole page.
- GitHub profile — https://mobbin.com/screens/f5ef02fe-b650-47ba-96fe-9df7fd1e1cc3
  — the contribution graph is the canonical "real work over time" object.
- Speakeasy — https://mobbin.com/sites/sections/d3f78b8c-e9a1-4349-975a-949a9eeb51f6
  — dot-field coalescing into a shape (the non-generic evolution of the pixels).
- Webflow JSON — https://mobbin.com/sites/sections/9cf81824-b4be-4007-b2a7-16e02c452c96
  — machine/JSON endpoint treated as hero copy (the agent-readable flex).

## Built (below-fold pass — done + verified 2026-06-18, via /design Refinement + design-critic gate)

Carried the "real product, not a mock" treatment through the below-fold bands:

- `ProjectRecordTall` (THE RECORD band) → **deleted**; the band now renders the real
  `RecordCard` in `standard` variant, `defaultOpen` (expanded evidence timeline), fed
  by the same `buildProductRecordCard()` the hero uses. The hero stays `featured`
  collapsed, so the two are distinct facets of one real record, not duplicates.
- `AgentVisual` (AGENT-READABLE band) → now renders a faithful excerpt of the REAL
  twin via `buildProductTwinPreview(card)` (real `handle`/`tags`/`interfaces`/
  `workLog`, schema-true key names), syntax-colored by a small deterministic
  `JsonLine`/`JsonValue` renderer. The fabricated `"vouches": 2` and fake project are
  **gone**. Blue is rationed: keys are neutral, the one success-blue token is the live
  endpoint path. Header points at the real `/b/buffalo-projects/json`.
- Deleted orphaned dead code (verified zero importers): `ProjectRecordPreview.tsx`,
  `BuffaloDuskBackdrop.tsx`, `PixelRevealOverlay.tsx`.
- Normalized the two remaining mock cards (`SourcesVisual`, `VouchVisual`) off the
  hand-rolled arbitrary drop-shadow onto the `shadow-card`/`rounded-card` tokens, so the
  page stops carrying two elevation languages.

## Remaining (the next pass — NOT done)

- **`SourcesVisual` (SELF-FILLING band) is still a hand-rolled mock** — the only band
  not yet on a real product surface. Ground it in the real connect/source-status UI.
  (The fabricated "12 commits → 1 milestone" number was removed → "commits → milestones".)
- **Harvest:** the inline JSON renderer (`JsonLine` + `JsonValue` + window-chrome) should
  be extracted into a `ui-next` primitive (`JsonTwin` / `CodeBlock`) that the real
  `/b/[handle]/json` agent-view and `/developers` both need, with the color rationing
  baked in, rendered on `/design` as the proof. (PRIMITIVES.md §"Command & machine
  surfaces" already calls for the agent twin as first-class design.)
- **Mobile nav (global, pre-existing):** at 390 the sticky nav has no solid backplate,
  so the logo overprints scrolling content (collides with the RecordCard claim; truncates
  the "AGENT-READABLE" eyebrow). A z-index/scrim fix on the public nav, not a band issue.

## Verify

`apps/web` on a free port (`pnpm exec next dev -p 3005`), then `/`. JSON twin is
the real publish check (dynamic pages never true-404). Judge the render, not lint.
