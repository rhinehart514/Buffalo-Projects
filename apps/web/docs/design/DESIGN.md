# DESIGN.md — Buffalo Projects design system (living record)

This is the **single, easily-changeable source** for the Buffalo Projects
interface. It is _extracted from the live code_, not aspirational — every claim
below cites the real `file:line` it comes from. When the code and this doc
disagree, the code is right and this doc is stale: refresh it, don't rewrite it.

The contract for anyone building a surface: **consume the primitives, the glass
utilities, and the semantic tokens. Never re-implement them, never hardcode a
color.** The system is the source; editing the system propagates to every
surface. See [§9 The changeability contract](#9-the-changeability-contract).

Paths are relative to `apps/web/`.

---

## 0. North-star POV — "applied AI lab, in glass — kept DARK"

Locked 2026-06-25/26. The feeling: a near-black, cool-tinted lab canvas with
**frosted glass** as the one signature material, **blue as light** (never a
flat fill), restrained near-white ink, and calm telemetry-grade motion.

The hard rules that fall out of the POV (each enforced in code, cited below):

- **Dark by default.** `html` forces `color-scheme` and the app runs the
  `.dark` token scope (`src/styles/globals.css:173`, `:324`). Light scopes are
  _opt-in subtrees_ only (the landing, `:1484`; profile themes, `:1323`).
- **Glass is the material, and it needs a rich dark backdrop to read.** A lens
  over flat black is just a dark card. The `.glass-surface` utility is the one
  frosted register (`src/styles/globals.css:517`).
- **Blue is light, not fill.** The single chromatic accent (brand `#2F73F0`)
  appears as a glow, a hairline brighten, a sparkline stroke — never a solid
  button slab. See the primary Button (`src/components/ui-next/Button.tsx:39`)
  and the selected Chip (`src/components/ui-next/Chip.tsx:55`).
- **No status dots as the signal, no heavy grids, no monospace for chrome.**
  Status is a drawn _glyph_ whose shape encodes state
  (`src/components/ui-next/StatusBadge.tsx:94`); mono is quarantined to code /
  paths / API keys (`.eyebrow-mono`, `src/styles/globals.css:564`).
- **Soft glass focus, never a hard blue ring.** One focus law, one token
  (`--ring`), a hairline inset + soft outer glow, no detached offset box
  (`src/styles/globals.css:462`–`496`).
- **Motion settles.** The authored "Settle" language decelerates to rest, never
  loops, never bounces except on true success (`src/lib/animations.ts:1`–`31`).

---

## 1. Color — roles and the single source

### Token source of truth

Color is authored once in DTCG JSON and compiled — **never hand-edit the
generated files**.

- Source: `src/tokens/source/color.tokens.json`.
- Compiled to TS (`src/tokens/generated/colors.ts`) and CSS HSL-channel vars
  (`src/styles/tokens.generated.css`) by `scripts/build-tokens.mjs`
  (`pnpm tokens:build`). Header note: `color.tokens.json:2`.

### The ramps (what actually exists)

- **`neutral`** — cool-paper ramp, **OKLCH hue 220, low chroma**. Even
  lightness steps; a bimodal dark(0–300)/light(400–1000) split is intentional
  for a dark UI (`color.tokens.json:3`–`56`). Canvas is `neutral-0`
  = `oklch(0.134 0.003 220)`.
- **`blue`** — the **single chromatic accent**, fixed brand constants (not a
  generated ramp). `500` = `#2f73f0` (brand), `400` = `#4c86f4` lifted for
  legibility on near-black (`color.tokens.json:57`–`77`). Roles:
  **live / active / done / focus.**
- **`amber`** — **warning only**, real status never decoration
  (`color.tokens.json:78`).
- **`red`** — **error only** (`color.tokens.json:93`).
- **`green`** — **RETIRED** as an accent (2026-05-29); kept defined only so a
  stray reference doesn't crash. Use blue for live/active/done
  (`color.tokens.json:123`).
- **`orange`** — legacy warning alt; prefer amber (`color.tokens.json:108`).
- **`graphite` / `indigo`** — profile-theme ramps on the _same_ OKLCH L-curve as
  neutral, consumed only by `[data-profile-theme=…]` (`color.tokens.json:138`,
  `:156`).

### Semantic roles (consume these, not the ramps)

Defined as HSL-channel CSS vars on `.dark` (`src/styles/globals.css:173`–`294`)
and `:root` light defaults (`:44`–`171`). Use as `hsl(var(--token))` or the
matching Tailwind class. The important mappings:

| Role                     | Token                    | Resolves to (dark)               | Notes                                   |
| ------------------------ | ------------------------ | -------------------------------- | --------------------------------------- |
| Canvas                   | `--background`           | `--neutral-0` (#070809 doctrine) | `globals.css:181`                       |
| Primary ink              | `--foreground`           | `--neutral-900`                  | `:182`                                  |
| Card / surface           | `--card`, `--surface*`   | neutral steps                    | `:183`, `:211`                          |
| Secondary ink            | `--foreground-secondary` | `--neutral-600`                  | `:206`                                  |
| Tertiary ink             | `--text-tertiary`        | `--neutral-500`                  | `:208`                                  |
| **Live / active / done** | `--success`              | **`--blue-400`**                 | brand blue, _not_ green (`:236`, `:69`) |
| Focus                    | `--ring`                 | `--blue-400`                     | the one focus token (`:221`)            |
| Warning                  | `--warning`              | `--amber-500`                    | `:240`                                  |
| Error                    | `--destructive`          | `--red-500`                      | `:244`                                  |
| Primary accent surface   | `--primary`              | `--neutral-900` (near-white ink) | **never blue** (`:189`)                 |

`--success` and `--ring` both resolve to brand blue, but the **focus law names
only `--ring`** so no surface diverges onto the success channel for focus
(`globals.css:462`–`469`).

### Glass tokens

Translucent material vars, kept at hue 0 so overlays inherit tint from the
surface beneath (`globals.css:225`–`231`): `--glass-fill` / `-elevated` /
`-strong`, `--glass-border` / `-hover` / `-strong`, `--glass-accent-border`.
These re-resolve to **opaque** surface steps under reduced-transparency
(`:1377`), no-`backdrop-filter` support (`:1404`), and forced-colors (`:1422`)
— so opting into glass once inherits every accessibility fallback for free.

### Radius scale

Bubbly Apple-leaning register (2026-06-16): cards/panels/shells carry the big
bump, controls/badges stay gentler (`globals.css:116`–`138`, mirrored on
`.dark` `:271`–`279`). Named tokens: `--radius-button` (.75rem),
`--radius-card` (1.125rem), `--radius-input` (.75rem), `--radius-badge`
(.5rem), `--radius-panel` (1rem), `--radius-shell` (1.25rem). Use the Tailwind
aliases `rounded-button/-card/-input/-badge/-panel/-shell`.

---

## 2. Type — Geist only, no mono for chrome

- **One face: Geist Sans** for everything; Geist Mono _only_ for code, paths,
  API keys. `body` is `font-sans` (`globals.css:328`); the only mono in chrome
  is the rare `.eyebrow-mono` for file/path/API keys (`:564`) and `code`/`pre`
  (`:419`–`429`). **No Clash, no decorative mono.**
- **Headings** are `font-sans font-semibold`, tight leading 1.1, balanced wrap,
  `letter-spacing: 0` — never negative tracking (`globals.css:335`–`371`). `h1`
  = `clamp(2.5rem, 6vw, 4.5rem)`, weight 600, with `ss01`/`cv01` features.
- **The display scale is a primitive.** `Display` (`Display.tsx:21`–`40`) owns
  hero/section type at three fixed responsive steps (`xl`/`lg`/`md`). Do not
  hand-roll new viewport-scaling sizes for headlines; reach for `Display`.
- **Body / secondary / tertiary** map to the ink roles above. Paragraphs default
  to `--foreground-secondary` with `text-wrap: pretty` (`globals.css:373`).
- **Eyebrows** are the small-caps label system: `.eyebrow` (tertiary, section
  labels), `.eyebrow-strong` (secondary, in-card labels), `.eyebrow-mono`
  (`globals.css:542`–`574`). `CardMeta` _is_ `.eyebrow-strong`
  (`Card.tsx:344`).
- **Numbers** use `tabular-nums` everywhere they land (StatCard `Card.tsx:795`,
  MetricTile `Surface.tsx:230`).

---

## 3. The glass material + the utilities

### `.glass-surface` — the one frosted register

`src/styles/globals.css:517`–`525`. The single frosted-glass surface every
primitive consumes: `backdrop-filter: blur(14px) saturate(140%)`, a faint white
fill (`--glass-fill`), a hairline white border (`--glass-border`), the
neumorphic inset top-highlight sheen, and a soft outer float-shadow. Built **on
the glass tokens**, so a primitive opts into glass once and inherits every scope
override (reduced-transparency, no-blur, forced-colors) for free.

POV note in code (`globals.css:514`): glass now goes on _everything with
judgment_ — this overrides the old "glass only on Material chrome" rule.

> **THE GLASS LAW.** Glass reads only over a rich, dark, painterly backdrop. A
> `.glass-surface` over flat black is just a dark card. Surfaces that lean on
> glass must sit over the app's dark canvas with real depth beneath (ambient
> gradient, layered content), or the material disappears.

### `.glass-focus` / `.focus-blue` — the soft focus

`globals.css:462`–`537`. **The one focus law, one token (`--ring`).** Three
tiers, all blue-as-light, **no hard offset ring**:

- `.focus-blue` / `.glass-focus` — soft glass focus for controls: hairline
  border brightens toward blue + low-opacity outer blue glow (`:485`–`496`).
- `.focus-ring` — `--ring/45` for larger lift objects / anchors / tiles
  (`:458`, `:760` Bento).
- `.focus-ring-within` — `--ring/35` focus-_within_ for container/field objects
  whose real focus target is a child (Card, Input) (`:500`).

Founder call (2026-06-25): the old hard 2px ring + offset read as "the ugly blue
outline" — it is gone. Forced-colors falls back to a real system outline
(`:1422`).

### Other utilities you may consume

`.eyebrow` family (§2), `.skeleton` (sheen sweep loader, `:836`),
`.mask-gradient-bottom` / `.scrollbar-hide` (`:29`–`40`), `.truncate-2/-3`
(`:701`), `.text-trim-cap` (`:719`), `.scroll-reveal` (zero-JS scroll-timeline
reveal, `:765`), the sanctioned ambient landing loops (`.buffalo-*`,
`.bp-underglow` `:1231`) — **landing/decorative only, never on record/workspace
content.**

---

## 4. Cards = layout × material

The system's central card idea: **a card design is an arrangement (layout)
crossed with a surface (material)** — genuinely different shapes, not styles.
Encoded literally on `StatCard` (`Card.tsx:699`–`888`):

- **layout** (the arrangement of the value): `stacked` · `split` · `meter`
  (number + horizontal progress bar) · `ring` (radial dial with number inside)
  (`Card.tsx:721`).
- **surface** (the material, orthogonal): `flat` (top-rule only, editorial) ·
  `glass` (the frosted AI-lab panel) · `lit` (blue-tinted glass + soft blue
  glow, for live/accent) · `solid` (opaque neutral fill) (`Card.tsx:729`,
  `:869`–`874`).
- **The default "glass panel" = `split` × `glass`** (founder, 2026-06-26;
  `Card.tsx:787`–`790`).

The base `Card` carries the same idea through `variant` (border weight / fill) ×
`padding` × `radius` (`Card.tsx:19`–`98`). All variants sit on `.glass-surface`;
variants only re-tint the hairline or drop the fill to transparent for quiet
registers — **they never re-roll the glass** (`Card.tsx:39`–`69`).

---

## 5. Primitive inventory (the real ui-next API)

All exported from `@/components/ui-next` (`src/components/ui-next/index.ts`).
Import primitives from that barrel. Variants/props below are extracted from the
component source.

### Actions & inputs

- **`Button`** (`Button.tsx:122`) — `variant`: `primary` (blue-as-light:
  blue-tinted near-black + soft blue glow, glow grows on hover) · `secondary`
  (glass-surface) · `outline` (glass-surface) · `ghost` · `destructive` · `link`
  (+ back-compat `default`/`danger`). `size`: `sm` · `md` · `lg` · `icon` ·
  `icon-sm` (+ `default`/`xs`/`xl`/`icon-lg`). Props: `isLoading`, `leftIcon`,
  `rightIcon`, `block`, `asChild`. Calm motion — color/opacity only, no scale
  (`Button.tsx:5`). Carries `glass-focus` (`:27`).
- **`ActionButton`** — expressive hero/onboarding CTA (the spring-press
  variant). Use Button for ordinary chrome, ActionButton for the rare focal CTA.
- **`CatchButton`** (`CatchButtonProps`) — the signature "catch" gesture action.
- **`Input` / `Textarea` / `Select`** (`Input.tsx`) — shared `fieldBase`: glass
  shell + soft `glass-focus`, `h-9` control height (`Input.tsx:25`–`34`,
  `:129`). Props: `label`, `helperText`, `error`, `invalid`,
  `containerClassName`, `leftIcon`/`rightIcon` (Input). `Select` is a Base UI
  Select styled like Input with a dark hairline popup; drop-in for native
  `<select>` (`Input.tsx:290`).
- **`DropField`**, **`Switch`**, **`Kbd`**, **`AnchoredPopover`**.

### Surfaces & layout

- **`Surface`** (`Surface.tsx:68`) — the **flat** base panel. Elevation is a
  _border step_, never a shadow, never glass (`Surface.tsx:24`–`32`). `variant`:
  `glass`/`panel`/`raised`/`solid`/`accent`/`ghost` (note: `glass` here is flat
  — true glass lives on Material chrome / `.glass-surface`). `radius`,
  `padding`, `interactive`, polymorphic `as`.
- **`PageShell` / `PageHeader` / `MetricTile`** (`Surface.tsx:114`, `:179`,
  `:216`) — page scaffold with optional `nav` rail, `ambient` proof gradient,
  `mobileDock`; header with `eyebrow`/`title`/`description`/`actions`.
- **`Section`** (`Section.tsx:35`) — page-level band: reading-width wrapper +
  vertical rhythm. `maxWidth` (`sm`–`2xl`), `padding` (`none`–`lg`). Bands
  separate by whitespace, no borders.
- **`Bento` / `BentoTile`** (`Bento.tsx:31`, `:136`) — the 2-D tile layout
  (the **expressive** register; depth from layered shadow + inset highlight, not
  a hairline). `Bento` is a dense responsive grid. `BentoTile` variants: `span`
  (1/2/3/4) · `tall` · `tone` (`panel`/`raised`/`dark`/`media`/`bare`) ·
  `padding` · `interactive` (lift on hover, `.focus-ring` tier). `asChild` to
  make the whole tile a link.
- **`Display`** (`Display.tsx:50`) — editorial display type, `size` `xl`/`lg`/
  `md`.

### Card family (layout × material — see §4)

From `Card.tsx`, exported via index `:17`–`43`:

- **`Card`** + parts: `CardHeader`, `CardTitle`, `CardDescription`,
  `CardContent`, `CardFooter`, `CardMeta`, and the click targets `CardButton` /
  `CardLink`, plus `ChoiceCard`. `Card` variants (`:37`): `default`/`panel`/
  `raised`/`evidence`/`note`/`warning`/`success`/`interactive`/`proof` (+
  compat `elevated`/`minimal`/`ghost`/`outline`/`feature`/`light`); `padding`
  `none`–`xl`; `radius` `sm`–`xl`; `selected`; `disabled`; `animated`.
- **`CardChip`** (`Card.tsx:443`) — one frosted-glass pill, `tone`
  `primary`/`secondary`, **no status dot**.
- **`RecordCard`** (`Card.tsx:497`) — the keystone: avatar identity header +
  chip row + hairline-underline tab strip (Work/Vouches/About) over a panel.
  Blue only as the active-tab underline glow. Props: `avatar`, `name`, `role`,
  `meta[]`, `chips`, `tabs`, `activeTab`, `onTabChange`, `footer`. _(Note: the
  richer keystone `RecordCard` is also exported from `./RecordCard`; this is the
  Card-family layout variant.)_
- **`ProofCard`** (`Card.tsx:623`) — leading source-icon column + owner/title
  path + description + fact-row footer; `verified` renders one quiet check glyph
  (never a bordered chip). Props: `sourceIcon`, `owner`, `title`, `verified`,
  `description`, `facts`, `timestamp`, `trend`.
- **`StatCard`** (`Card.tsx:779`) — the monumental-number focal; `layout` ×
  `surface` (§4), `label`/`value`/`suffix`/`delta`/`deltaTone`/`progress`/
  `action`.
- **`ProofLedgerCard`** (`Card.tsx:921`) — sectioned proof/vouch ledger;
  glyph-led hairline-divided rows, verified = tiny check glyph + state word, no
  colored dot. Props: `groups[]` of `ProofLedgerGroup` → `ProofLedgerRow`
  (`glyph`, `primary`, `secondary`, `verified`, `trailing`).

### Status, chips, rows

- **`Badge`** (`Badge.tsx:218`) — `variant`: `primary`/`secondary`/`success`/
  `warning`/`info`/`destructive`/`outline`; `appearance`:
  `default`/`light`(glass)/`outline`(glass)/`ghost`; `size`
  `xs`/`sm`/`md`/`lg`; `shape` `default`/`circle`. **Logo mode**: `logo` prop
  renders a monochrome brand mark (`github`/`npm`/`linkedin`/`devpost`/`mcp`/
  `terminal`) in `currentColor` — an engraved mark on glass, _not_ brand-hex
  (`Badge.tsx:20`–`58`, `:208`).
- **`Chip`** + `SkillChip` / `TagChip` / `AvatarChip` (`Chip.tsx:103`) — the
  _interactive_ token (selects/filters/dismisses). `variant`
  `default`/`skill`/`avatar`/`status`; `size` `sm`/`md`/`lg`; `selected` (blue
  as light: faint wash + brightened hairline + soft glow, `Chip.tsx:55`);
  `interactive`; `dismissible`/`onDismiss`. Glass register, calm motion.
- **`Filter` / `FilterGroup`**.
- **`StatusDot` / `StatusGlyph` / `StatBadge` / `StatusTag`**
  (`StatusBadge.tsx`) — one status vocabulary, **`TelemetryTone`**: `live`/`done`
  = blue · `building` = amber · `failed` = red · `queued`/`idle` = neutral
  (`:21`–`27`). **Prefer `StatusGlyph`** (shape encodes state; reads in
  grayscale / for colorblind viewers, `:94`) over `StatusDot`. `StatusTag` has
  `emphasis` `calm` (dot-led, neutral label) / `pill` (louder), `mono`, `dot`.
  **No pulse** (`:18`).
- **`Row`** family: `Row`, `OpportunityRow`, `ActivityRow`, `ActionItemRow`,
  `MilestoneRow`, `ProjectRow`, `EvidenceRow`, `SourceHealthRow`,
  `SignalNextAction`; **`RowGroup`** (collapsible list group).
- **`VelocityGraph`**, **`RecordHero`** (+ `RecordHeroStat`), **`Rail`** /
  `RailItem` / `RailSection`, **`AddNextSlot`**.

### Record / proof / routing / machine surfaces

- **`RecordCard`** (`./RecordCard`) — the canonical keystone record object
  (composes on the Bento expressive register, per index `:58`–`70`).
- **`MaterialLayer` / `MobileActionDock` / `SourceStatusDock`** (`Material.tsx`)
  — the floating frosted chrome.
- **`FeaturedProjectProof` / `PublicProjectHero` / `PublicProofTimeline` /
  `VouchBlock`** (`PublicProofSurfaces.tsx`) — the public `/b/[handle]` surfaces.
- **`MatchCard`**, **`ProvenanceSummary`**, **`OwnerVouchPanel`**,
  **`TrustPrimitives`** (`ReadinessGate`, `SendKit`, `TrustGapCard`,
  `DefaultSendKitActions`), **`JsonTwin`** (the agent-readable twin as branded
  design).

### Overlays, command, feedback

- **`Drawer`**, **`ConfirmDialog`**, the **`DropdownMenu`** suite, **`CommandMenu`
  / `CommandRoot`** (⌘K spine), **`EmptyState`**, **`Skeleton`**, **`Toaster`**.

---

## 6. Motion — the authored "Settle" language

Source: `src/lib/animations.ts`. Identity: **motion decelerates and arrives —
zero overshoot, calm precision, like telemetry resolving into place. No bounce,
no breathing, no looping** (`:1`–`31`). Reach for these; do not hand-roll
springs.

- **Five intent tokens** (`:121`–`257`), named by meaning not shape:
  `enter` · `exit` · `move` · `settle` · `emphasize`. Each exposes
  `.transition`, `.variants`, `.reduced`, and `.resolve(prefersReduced)`.
  `emphasize` is the **one quarantined bouncy spring — true success only, rare**
  (`:237`).
- **Easing** (`EASE`, `:42`): `out` (decelerate, the default) · `in` (leave) ·
  `inOut` (reflow) · `gentle` (longer reveals). `spring` is **deprecated** —
  overshoot is quarantined to `emphasize`/`SPRING.bouncy` (`:55`–`57`).
- **Durations** (`DURATION`, `:106`): `micro` .15 · `enter` .32 · `exit` .2 ·
  `move` .3 · `settle` .42. Travel is small (12/10px, `:115`).
- **Four sanctioned product gestures** (`GESTURES`, `:406`), composed from the
  intent tokens: `catch` (work lands + settles, trust marker confirms blue then
  settles neutral — the signature) · `reveal` (a stat settles straight to its
  TRUE value, **never counts up**; one blue underline draws once) ·
  `presenceFlash` (a single honest blue settle on a real write — no pulse, no
  loop) · plus continuity (view-transition convention, `lib/continuity.ts`).
- **Loop carve-outs are explicit** (`:19`–`30`): `spin` (genuine blocking work
  only) · skeleton sweep (loads in flight, stops when content lands) · ambient
  landing/`AmbientField` surfaces (decorative, reduced-motion guarded, never on
  record/workspace content). Everything else settles once.
- **Reduced motion is built in**: every token ships an opacity-only/instant
  `.reduced` path; the global guard neutralizes the rest (`globals.css:681`,
  `:751`).
- **View transitions**: the product navigates as one surface — root crossfade +
  shared-element morphs tuned to the same curves (`globals.css:725`–`757`).

---

## 7. Theming — three layers

1. **Forced dark app.** `html.dark` + the `.dark` token scope is the default
   (`globals.css:173`, `:324`).
2. **Opt-in light subtrees.** The landing runs a warm-light scope by
   re-declaring tokens on `.landing-light` (`globals.css:1484`); brand blue
   stays rationed. Light `:root` defaults exist for promotion later (`:44`).
3. **Profile themes.** A builder's public record can shift _surface/background/
   border only_ via `[data-profile-theme="graphite"|"indigo"]`
   (`globals.css:1323`, `:1348`) — foreground hierarchy, brand blue, and
   semantic colors stay identical and inside the POV. `midnight` is the default
   (inherits `.dark`).

Because every primitive consumes semantic tokens, theme-aware surfaces must use
**semantic tokens, never raw `text-white`** — or the scope override can't reach
them.

---

## 8. Accessibility (built into the tokens)

- **Reduced transparency** → glass-fill repoints to opaque surface steps, blur
  killed globally (`globals.css:1377`).
- **No `backdrop-filter` support** → same opaque repoint (`:1404`).
- **Forced colors (Windows High Contrast)** → real system outlines on every
  focusable element, hairlines redrawn with `CanvasText`, blur off (`:1422`).
- **Reduced motion** → opacity-only token paths + global animation guard
  (`:681`, `:751`).
- **Touch targets** → coarse-pointer floors lift 32px controls to 44px (Button
  `Button.tsx:61`, Chip `Chip.tsx:160`).
- **Status never relies on color alone** — the glyph shape encodes state
  (`StatusBadge.tsx:94`).

---

## 9. The changeability contract

This is the point of the system. Build so that editing the design system later
**propagates to every surface automatically.**

### DO (checkable)

- **Consume primitives.** Import every surface from `@/components/ui-next` —
  `Button`, `Card` + parts, `StatCard`, `ProofCard`, `ProofLedgerCard`, `Badge`,
  `Chip`, `Input`/`Textarea`/`Select`, `Surface`, `Bento`, `Section`,
  `RecordCard`, `Display`, the Row family, `StatusGlyph`/`StatusTag`, etc.
- **Use the glass utilities** (`.glass-surface`, `.glass-focus`/`.focus-blue`,
  `.focus-ring`, `.focus-ring-within`) instead of re-rolling frosted bg / blur /
  shadow / focus.
- **Use semantic tokens** — `hsl(var(--token))` or the Tailwind token class
  (`bg-card`, `text-foreground-secondary`, `border-border`, `text-success`,
  `rounded-card`…). Spacing/radius from the named scales.
- **Compose layouts** from primitives + spacing/radius tokens, so a later token
  edit reaches this surface.
- **Reach for `Display`** for hero/section type, the five Settle intent tokens /
  four gestures for motion, and `StatusGlyph` for state.

### DON'T (checkable, each trips review)

- **No hardcoded hex/rgb in JS.** A literal color assigned in JS trips
  `no-restricted-syntax`. (Arbitrary values in `className` are lint-tolerated
  but still prefer tokens/utilities.)
- **No hand-rolled button/card/badge/input from raw `<div>`s** — and no bespoke
  styling of what a primitive already does (don't re-roll glass, focus, or a
  card surface).
- **No status dots as the signal** — use `StatusGlyph` (shape-encoded).
- **No monospace** in chrome — Geist only; mono is quarantined to code / paths /
  API keys.
- **No hard blue focus ring / offset box** — soft glass focus via the one
  `--ring` law only.
- **No `text-white` / raw neutral hex** on theme-aware surfaces — semantic
  tokens only, or theme scopes can't reach them.
- **No looping/pulsing affordances** outside the three sanctioned carve-outs;
  no `emphasize`/bounce except on true success; numbers never count up.
- **Glass needs a rich dark backdrop** — don't drop `.glass-surface` onto flat
  black expecting depth.

### If the system is missing something

If a surface genuinely needs a primitive / variant / layout the system does not
have, **flag it as a "needs" item — do not hand-roll it.** We add it to the
system, not to the surface. The design system stays the single source.

---

_Refresh, don't rewrite. When code changes, update the cited `file:line` and the
extracted facts here — never let this doc drift into aspiration._
