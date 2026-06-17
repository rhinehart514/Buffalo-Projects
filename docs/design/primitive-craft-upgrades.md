# Primitive craft upgrades — de-genericizing the ui-next atoms

> Audit + plan from `/design` → `design-engineering-emil` (Rauno-primary: state
> completeness + physics-as-fidelity; Emil-secondary: restraint), grounded in
> Mobbin references (Linear, Mercury). 2026-06-16, branch
> `feat/launch-craft-recordcard`. The diagnosis: the atoms are competent but
> **generic by construction** ("shadcn-canonical" by Button's own comment). The
> fix is distinctive *register*, not added polish.

## Per-primitive audit + the move

| Primitive | The generic tell | The move (and its reference) | Status |
|---|---|---|---|
| **StatusBadge / StatusDot** | Status encoded by a **flat colored dot** — the single most generic status pattern in UI, and it fails "color is never the sole signal." | **`StatusGlyph`** — the state drawn as a SHAPE: dashed ring=queued, half-fill=building, ring+check=done, ring+×=failed, lit disc=live, faint ring=idle. Shape carries meaning → reads in dense lists, grayscale, colorblind. *(Linear status glyphs.)* | ✅ **built + render-verified** |
| **Button** | shadcn-canonical 6 variants; over-uses foreground-fill so `secondary`/`outline` read samey; no register. | Make the **action-row** first-class: ONE neutral-ink filled primary among **outline** pills with **leading icons**; tighten the secondary/outline distinction (outline = hairline only, secondary = faint fill). Keep the spring press. *(Mercury action row.)* | ▢ proposed |
| **Surface / Card** | Generic hairline panel; radius/padding undistinguished. | Add a rationed-blue **`live` / "active" tinted variant** (border-success/30 + bg-success/[0.06]) reserved for the ONE "smart/active" card; nudge radius generous. *(Mercury's single tinted "Automate transfers" card — kept on-brand: blue=active, rationed.)* | ▢ proposed |
| **MetricTile / numerals** | `tabular-nums` present but flat. | A **figure+unit** numeral treatment (big tabular figure, small muted unit/cents) for stats, velocity, evidence counts. *(Mercury's $1,992.⁰⁴ cents treatment.)* | ▢ proposed |
| **Row** | Decent, but verify restraint. | label + muted description + right-aligned control on hairline dividers; generous row height. *(Linear settings rows.)* | ▢ verify |
| **Chip** | Already calm + selected=blue + real button semantics. | No change — it's already on-register. | ✓ ok |

## What shipped this pass (✅ StatusGlyph)

- New `StatusGlyph` atom in `StatusBadge.tsx`, exported from `index.ts`. Static SVG,
  tone via `currentColor` (one rationed mapping: success/warning/destructive/neutral),
  no motion (safe under LazyMotion strict), `aria-hidden` (the label carries meaning).
- `StatusTag` now renders the glyph (the calm idiom) instead of the flat dot; `dot`
  prop kept for API stability. `StatusDot` retained for back-compat.
- `RecordCard` status row swapped `StatusDot` → `StatusGlyph` (media-override fixed to
  `text-` since the glyph is `currentColor`, not a `bg`). So the record + hub featured
  cards now show the drawn glyph.
- Engineering: shape-encodes-state satisfies the a11y "color ≠ sole signal" floor;
  static (no animation — status is high-frequency/glanceable, the frequency gate says
  no motion); APCA via the existing tone tokens.

## Bug caught + fixed along the way (not status-related)

`RecordCard`'s `sharedTileProps` had a real **type error in committed code**: object-literal
widening turned `tone`/`padding` into `string` (not assignable to `BentoTile`'s variant
unions), and `data-disabled` isn't a valid typed div prop in React 19. The pre-commit hook
runs prettier+eslint but **not `tsc`**, so it slipped (and `next build` has
`ignoreBuildErrors`-style tolerance). Fixed with `satisfies ComponentProps<typeof BentoTile>`
(eslint-`--fix`-proof — no strippable `as`) + dropped the redundant `data-disabled`
(disabled is already handled by className + `aria-disabled`). **Follow-up worth doing:
add `tsc --noEmit` to the pre-commit hook** so type errors can't land again.

## Constraints honored
Semantic tokens only · blue rationed (live/active/done/focus) · LazyMotion strict (no motion added) · light+dark · APCA · public APIs stable (StatusDot/StatusTag unchanged signatures) · `/design` still renders.
