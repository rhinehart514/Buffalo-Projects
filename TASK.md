# TASK.md — Front-end & design system (task by task)

> **Status — 2026-06-14:** the 11-wave foundation build is **complete and
> committed** (Waves 1–11). What remains is the *verification tail*, not new
> build: per-surface browser visual-critique (§6, boxes intentionally
> unchecked) and CI visual-regression baselines (§2). Read checked items as
> shipped history; the unchecked §6 surfaces are the live to-do.

> Build is done (Phases 0–3 + redesign, PR #17 on `main`). This is the
> **front-end / design-system pass**, walked piece by piece so nothing is missed.
> Order is deliberate: **tokens → core primitives → product components →
> patterns → cross-cutting sweeps → per-surface application → debt cleanup.**
> Fix at the lowest layer that owns the problem (a token, not 30 pages).

> ## Foundation modernization — BUILT 2026-06-14 (branch `feat/design-engineering-foundation`, unmerged)
> The stack was pulled to the 2026 edge before the per-item rubric pass, so
> every primitive below now inherits modern rails. Decisions live in
> **`STACK.md`** (roadmap) + **`PRIMITIVES.md`** (the core-primitive contract);
> both wired into `CLAUDE.md`'s root-doc map. Six committed waves, each green on
> typecheck + lint + `pnpm build` + 915 tests:
> - **Wave 1** — authored "Settle" motion language; Style Dictionary → Tailwind
>   v4 `@theme` target; new `Kbd` + `CommandMenu` primitives; visual-regression
>   + showcase-coverage Playwright gates.
> - **Wave 2** — Tailwind v3 → **v4** (`@config` + `@theme` import,
>   `tw-animate-css`, utility renames).
> - **Wave 3** — React 18.3 → **19** (testing-library v16).
> - **Wave 4** — Radix → **Base UI v1** (`@base-ui/react`) for Dialog +
>   DropdownMenu; `radix-slot` kept for `asChild`.
> - **Wave 5a** — Button → CVA (calm, 6 canonical variants); one `TelemetryTone`
>   status system; Badge=static / Chip=interactive; deleted `components.ts`,
>   `DiscoverCard`, `VoiceInput`.
> - **Wave 5b** — one `Row` engine (calm/dense registers + slots, 8 presets
>   preserved); new `RowGroup`; `/design` showcase-coverage gate closed.
>
> **Still pending** (not foundation): visual-regression baselines (CI OS),
> semantic layer consuming the `@theme` ramps, broad motion retro-adoption +
> alias removal, and the per-item rubric audit (visual/a11y/responsive) for each
> primitive below — the migration changed architecture, not yet every pixel.

### The rubric — apply to EVERY token group and component
Render it on `/design` (the showcase) and in a real surface, then check:
- **States:** rest · hover · focus-visible · active · disabled · loading · error · empty
- **Variants + sizes:** every one exists, is intentional, and is documented on `/design`
- **Tokens not hex:** no hardcoded color/spacing/radius/timing — all from `@/tokens` + `@/lib/animations`
- **A11y:** keyboard reachable, visible focus, ARIA role/label, APCA contrast on near-black
- **Responsive:** mobile width holds; touch target ≥44px
- **Motion:** ties to a real state and settles; `prefers-reduced-motion` path
- **Gate:** adversarial screenshot critique vs `DESIGN.md` + `REDESIGN-VISUAL.md` — does it read as Linear/Read.cv-grade, or a dark template?

---

## 1 · Tokens — the source of truth (fix here first; everything inherits)

> **Source of truth established (2026-06-14).** Color tokens now compile from a
> single W3C DTCG source — `apps/web/src/tokens/source/color.tokens.json` —
> via Style Dictionary (`pnpm tokens:build`, script at
> `apps/web/scripts/build-tokens.mjs`). It emits BOTH the TS ramps
> (`src/tokens/generated/colors.ts`, consumed by `primitives/colors.ts`) and
> the HSL-channel CSS vars (`src/styles/tokens.generated.css`, referenced by
> `globals.css`). The old three-way hand-sync (TS objects vs CSS vars vs
> Tailwind) is gone — they were already drifting (TS neutrals were pure gray;
> CSS carried the 220° tint; canvas disagreed by a full step). Neutrals are
> authored in OKLCH so steps are perceptually even. Do NOT hand-edit the
> generated files — edit the JSON source and rebuild.
>
> **Scales folded in (2026-06-14).** `scale.tokens.json` now also sources
> motion (`duration`/`easing`/`delay`), typography (`fontFamily`/`fontSize`/
> `fontWeight`/`lineHeight`/`letterSpacing`), and `radius`/`borderWidth`/`blur`
> → `src/tokens/generated/scales.ts` (`GENERATED_SCALES`), consumed by the
> `motion`/`typography`/`effects` primitives AND `tailwind.config.ts` (the third
> copy of durations/easings is gone). Composites (SPRING / MOTION / TRANSITION /
> KEYFRAMES / FONT_SIZE_PAIRS) stay hand-authored and consume the primitives.
> `spacing` is intentionally NOT in the source — its `0.5/1.5/2.5` decimal keys
> collapse through Style Dictionary's numeric-key handling and the scale was
> never duplicated, so it stays hand-authored in `primitives/spacing.ts`.
> Verified: 915 tests pass, typecheck + lint clean, `/design` renders. Matches
> `STACK.md`'s `color.tokens.json + scale.tokens.json` pipeline. **The v4
> `@theme` emission shipped (2026-06-14, Wave 1):** `pnpm tokens:build` now also
> generates `src/styles/theme.generated.css` (a `@theme` block), imported by
> `globals.css`. Remaining bridge: route the semantic layer to consume those
> `@theme` ramps (it still reads the HSL-channel vars).

### 1.1 Color
- [x] Neutral ramp (`COLOR_PRIMITIVES.neutral` 0–1000) — canvas `#070809`, surface `#0f1212`, ink ladder. Authored in OKLCH (hue 220 cool-paper tint); even L steps; the `400==500` dead step fixed (400 = quaternary/disabled, 500 = tertiary, lifted to clear APCA). Translucent `150` moved to `material.*`; `150` now an opaque elevated step (enforces the glass carve-out). CSS canvas darkened to the doctrine `#070809` (was `#111`).
- [x] Blue ramp (`blue`) — `blue[500] #2F73F0` is the one truth color; `blue[400] #4C86F4` confirmed for legibility on near-black (APCA Lc 39 vs 500's 32). Focus ring / success / glow all single-sourced to `blue[400]`.
- [x] Status (`amber`, `red`) — muted, real-status only; single-sourced (`--warning`→amber-500, `--destructive`→red-500).
- [x] Semantic map: `BACKGROUND` · `TEXT` · `BORDER` · `ICON` intact; live `.dark` semantic vars repointed to the generated `--neutral-*` / `--blue-*` primitives. Verified at runtime on `/design` (`--background` resolves to `--neutral-0`).
- [x] Profile themes — `midnight` (base `--neutral-*`) / `graphite` (hue 0, chroma 0) / `indigo` (hue 264) folded into the DTCG source as OKLCH ramps on the SAME L-curve; the compiler emits `--graphite-*` / `--indigo-*`, and the `[data-profile-theme]` blocks in `globals.css` repoint to them. Blue accent (`--success`/`--ring`) held identical across all three (verified at runtime). Picker swatches single-sourced from `GENERATED_RAMPS`. No gradients.
- [x] Contrast audit — APCA on core pairs (primary Lc 101, secondary 53, tertiary lifted to 34, blue accents 32–39). The three profile themes are **contrast-identical by construction** (shared OKLCH L-curve, hue/chroma-only deltas). Remaining per-component text-on-surface pairs roll into the §5 accessibility sweep.
- [ ] `OPACITY` scale — used consistently for disabled/secondary, not ad-hoc.

### 1.2 Type
- [x] `FONT_FAMILIES` — Geist Sans (UI/content), Geist Mono (machine data only). Single-sourced from `scale.tokens.json`.
- [x] `FONT_SIZES` / `LINE_HEIGHTS` single-sourced (one scale, no viewport-scaling UI sizes). `FONT_SIZE_PAIRS` stays composite/hand-authored.
- [x] `FONT_WEIGHTS` + `LETTER_SPACING` single-sourced (body `-0.011em`, `.label` wide; no new negative tracking).
- [ ] Semantic roles: `DISPLAY` · `HEADING` · `BODY` · `LABEL` · `CODE` · `UTILITY` (eyebrow) — each used for its purpose only.
- [ ] Body measure 65–75ch; eyebrow utility small + uppercase via the global util.

### 1.3 Spacing & layout
- [x] `SPACING_SCALE` / `SPACING_PRIMITIVES` — confirmed ONE clean 4px-base rhythm, single declaration in `primitives/spacing.ts`. Deliberately kept hand-authored (not folded into DTCG: decimal keys collapse through Style Dictionary, and it was never duplicated).
- [ ] Reading column (~1000px) + the wow column (56rem) — codified, not per-page.
- [ ] Optical alignment + baseline rhythm across stacked bands.

### 1.4 Radii & borders
- [x] `BORDER_RADIUS` — named scale single-sourced from `scale.tokens.json`. (The semantic `--radius-*` CSS vars in `globals.css` stay separate until the v4 `@theme` pass.)
- [x] `BORDER_WIDTH` single-sourced. Hairline-vs-shadow audit (ONE hairline weight everywhere) is still a §1.5 sweep.

### 1.5 Elevation & material
- [ ] `BACKGROUND.glass` + `BACKDROP_BLUR` + `BLUR` — the ONE-glass rule: only the owner toolbar + auth nav pill use it.
- [ ] `BOX_SHADOW` — near-zero on content; audit every shadow usage (most should be hairlines).
- [ ] `Z_INDEX` scale — layering for drawers/dialogs/toolbars/toasts is coherent.

### 1.6 Motion
- [x] `DURATION` · `EASING` · `DELAY` single-sourced from `scale.tokens.json` and shared with `tailwind.config.ts` (the duplicated `transitionDuration` / `transitionTimingFunction` now reference the same scale). `SPRING` (framer configs) stays hand-authored. Authored-motion-language v1 (named transitions/variants in `lib/animations.ts`) is the next step per `STACK.md`.
- [x] Authored-motion-language v1 (Wave 1): five intent tokens — `enter` ·
  `exit` · `move` · `settle` · `emphasize` — each with a `prefers-reduced-motion`
  path, in `lib/animations.ts`. The old shape-named transitions/variants
  (`butterTransition`, `fadeIn`, `numberFlip`, …) survive as deprecated
  back-compat aliases; broad consumer retro-adoption is still pending.
- [x] Cleanup ledger applied: `pulse` removed, `shimmer` → single sweep, the
  transform hovers (`scaleHover`/`liftHover`/`magneticHover`/`glowHover`) and
  `bounceIn` removed/neutered, button scale-on-hover gone. `spin` kept for real
  loading; one bouncy spring quarantined for `emphasize`.
- [x] "Settle, never loop" doctrine holds for the five tokens; each has a
  reduced-motion answer. (Per-consumer audit rolls into the §5 motion sweep.)

### 1.7 Icons
- [ ] `ICON` token — Lucide only; one stroke weight, the size set; control/source/nav meaning, never filler.

---

## 2 · Core primitives — audit each against the rubric

- [x] **Button** family — reconciled to a CVA recipe (`buttonVariants`): 6
  canonical variants (primary/secondary/outline/ghost/destructive/link, primary
  = neutral ink) + sm/md/lg + icon/icon-sm; scale-on-hover removed (calm). Legacy
  names kept as aliases. `BadgeButton` folded into `Chip`. *(Rubric audit:
  visual/a11y/responsive pass still pending.)*
- [ ] **Inputs** — `Input` · `Textarea` · `Select` · `Switch`. **Select → Base
  UI is DECIDED (PRIMITIVES.md) but NOT yet built** (Wave 4 swapped only Dialog +
  DropdownMenu); Switch on=blue decided, unverified. Still native `<select>`.
- [~] **Badges** — taxonomy reconciled: `InlineBadge` + `BadgeDot` deleted;
  `Badge` = static label/count. Full rubric audit pending.
- [~] **Chips** — Badge=static / **Chip=interactive** boundary set; `BadgeButton`
  → `Chip`. `SkillChip`/`TagChip`/`AvatarChip`/`ChoiceCard` presets pending audit.
- [ ] **Card** — boundary codified in PRIMITIVES.md (flat object, no glass; glass
  → `Material` chrome only); `CARD.glass`/`glassAccent` removed with
  `components.ts`. Component rubric audit pending.
- [ ] **Surface / material** — `Surface` · `Material` · `MaterialLayer` · `MaterialAction`.
- [~] **Dialog** — `Dialog` · `ConfirmDialog` migrated to **Base UI v1** (public
  API preserved). Rubric audit pending.
- [ ] **Drawer** (vaul).
- [~] **DropdownMenu** (+ all parts) migrated to **Base UI v1 Menu** (public API
  preserved; data-attr styling rewired). Rubric audit pending.
- [ ] **AnchoredPopover**.
- [ ] **Toaster / Toast** (sonner) — success/error/info; not a pulsing affordance.
- [ ] **Skeleton** (+ `shimmer` — now single-sweep).
- [ ] **EmptyState** — one honest next step, never filler.
- [x] **Status indicators** — collapsed to one `TelemetryTone` system: `StatusTag`
  + `StatusDot` (re-typed); `StatusPill` + `InlineBadge` deleted. Blue = live/done;
  static dots only.
- [ ] **Rail** — `Rail` · `RailItem` · `RailSection`.
- [x] **Row** engine — one base `Row` (calm/dense registers + slots) with all 8
  presets (`ActivityRow`…`SourceHealthRow`) preserved as thin wrappers; new
  **`RowGroup`** (collapsible list group). *(Rubric audit pending.)*
- [ ] **Section** (kept distinct from `RowGroup`).
- [ ] **Filter** · `FilterGroup`.
- [ ] **PageShell** · **PageHeader** — canonical composing shell DECIDED
  (PRIMITIVES.md), not yet built.
- [ ] **MobileActionDock** (mobile primary actions).
- [x] **`Kbd`** *(new)* — mono keyboard-hint chip (hairline, static).
- [x] **`CommandMenu`** *(new)* — ⌘K palette on `cmdk`, jump/act items, Kbd
  hints, calm motion. *(`TODO(motion)`: switch its fade to the `enter`/`exit`
  tokens; current calm fade is on-doctrine.)*

---

## 3 · Product components — domain compositions (rubric + "is it still used?")

- [~] **MatchCard** (+ `MatchFit` / `MatchOpportunity`) — now rendered on
  `/design` (closed the coverage gap); full rubric audit pending.
- [ ] **VelocityGraph** (+ `VelocityDay`) — gated on ≥5 active days; honest empty.
- [ ] **SendKit** (+ `DefaultSendKitActions`) — the share/send surface.
- [~] **Readiness** — `ReadinessGate` · `ReadinessCheck` · `ProvenanceReadiness`
  (warm recognition, NO meter). `ProvenanceReadiness` now on `/design`; audit pending.
- [ ] **Trust** — `TrustPrimitives` · `TrustGapCard`.
- [~] **Vouch** — `VouchBlock` · `OwnerVouchPanel` · `OwnerVouchItem`.
  `OwnerVouchPanel` now on `/design`; audit pending.
- [ ] **Public proof surfaces** — `PublicProjectHero` · `PublicProofSurfaces` · `PublicProofTimeline` · `PublicProofVisibility` · `FeaturedProjectProof`.
- [ ] **Source dock** — `SourceStatusDock` · `SourceDockItem` (+ states).
- [ ] **MetricTile** · `StatBadge`.
- [x] **VoiceInput** — PRUNED (was showcase-only/dead; deleted Wave 5a).
- [x] **CoreObjectFrame** — confirmed KEPT: real consumers (`ProjectProofWorkspace`,
  `PublicProofSurfaces`). Not dead; do not prune.

---

## 4 · Patterns — recurring multi-component compositions

- [x] **Navigation** — `AdaptiveNav` + mobile dock; Opportunities reveal-when-unlocked confirmed (Wave 9/10).
- [x] **Forms** — `/join` field-group rhythm + inline validation + paste-box honesty audited (Wave 10).
- [x] **Empty / loading / error triad** — unified to one system (shared rhythm/tokens/entrance) across `EmptyState`/`Skeleton`/`ErrorState`/`FullPageLoader` (Wave 10).
- [x] **Owner toolbar** — rebuilt on `MaterialLayer` (the one sanctioned glass chrome), ≥44px targets (Wave 10).
- [x] **Work-log list / timeline** — actor + source per entry; agent rows carry the Bot glyph (Wave 10).
- [x] **The reveal band + share card** — fixed to spec: stats blur-settle to TRUE values first, through-line lands last, one blue underline drawn once; share card mirrors it (Wave 10).
- [x] **Recognition line + ambient presence flash** — warm, real-write-only, settles (no loop/pulse); owner-facing (Wave 10).
- [x] **Expand-in-place morph** — card → detail shared view-transition confirmed wired + degrades to snap (Wave 10).

---

## 5 · Cross-cutting sweeps — one pass each, across the whole app

- [x] **Responsive / mobile** — ≥44px coarse-pointer targets, safe-area insets, primary-action-first dock, overflow guards (Wave 9).
- [x] **Accessibility** — aria-hidden decorative glyphs, forced-colors focus survival, button aria-busy, reduced-motion paths; axe sweep passes on the 4 public surfaces (Wave 9). *(Emulator-gated record/hub axe runs still to do.)*
- [x] **Dark-only correctness** — no light leaks found (every color a semantic token); theme variants intact (Wave 9).
- [x] **Perceived performance** — font-loading/CLS, LCP, image sizing, Suspense pass (Wave 10, code-level).
- [x] **Chrome & meta** — favicon set, OG routes wired, title template, `app/manifest.ts`, dark `theme-color`, robots/sitemap (Wave 8).
- [x] **Cross-browser / device** — `-webkit-` prefixes, view-transition snap fallback, backdrop-blur solid fallback, scrollbar treatment (Wave 10, in globals.css).

---

## 6 · Per-surface application — the composition pass (fast once 1–5 are done)

> **Code-level pass done (Wave 10).** All ~24 routes got a layout / hierarchy /
> rhythm + sparse-vs-steady code audit (small safe fixes applied across legal,
> events, targets, settings, ProjectFooter, ProofPageJourney). The boxes below
> stay UNCHECKED on purpose: the rubric's real gate for §6 is **adversarial
> screenshot critique in a browser**, which the headless pass cannot do. They
> are code-clean and await the browser visual gate (see "Not-design follow-ups").

Each surface: does its unique layout / hierarchy / rhythm read right at desktop +
mobile, steady + sparse? Reference anchor noted.

- [ ] **Wow `/join`** (anchor: Rox/Sana) — Beats 1 paste · 2 slider+intent · 3 watch-it-work · 4 reveal · 4b share card · 5 curation · 6 claim.
- [ ] **`/app`** (anchor: Read.cv+Linear) — steady · sparse · owner toolbar · ambient presence.
- [ ] **`/app/[projectId]`** — expanded detail.
- [ ] **`/app/opportunities`** — locked · unlocked · empty (BETA).
- [ ] **`/app/projects/new`** · **`/app/settings`** (connections + self-fill cards).
- [ ] **`/b/[handle]`** (anchor: Read.cv) — steady · sparse.
- [ ] **`/b/[handle]/[project]`** — public expanded detail.
- [ ] **`/`** landing — record-starter hero → flows into the session.
- [ ] **`/agents`** · **`/developers`** · **`/design`** (showcase reflects the system).
- [ ] **`/mentors`** · **`/vouch/[token]`** · **`/invite/[token]`**.
- [ ] **`/events`** · **`/targets`** (reconcile vs `/app/opportunities`).
- [ ] **`/legal/privacy`** · **`/legal/terms`**.
- [ ] **`/signin`** · **`/signup`** · **`/linkedin-complete`** (anchor: Sana restraint).
- [ ] **`/admin`** · **`/offline`** · **`/unlock`** · **`/cli/login`**.

---

## 7 · Design-system debt — retire / reconcile (found in the audit)

- [x] **`GlassCard`** — already out of the barrel; dangling refs cleared (kept
  only in the `RETIRED_PATTERNS` doctrine list, intentionally).
- [x] **`pulse`** — removed from `lib/animations.ts` (Wave 1 cleanup).
- [x] **`DiscoverCard`** — PRUNED (Wave 5a; was showcase-only, discovery deferred).
- [x] **Unused-primitive sweep** — pruned/folded this session: `components.ts`,
  `DiscoverCard`, `VoiceInput`, `StatusPill`, `InlineBadge`, `BadgeDot`, `Dot`,
  `BadgeButton`. (Ongoing as new dead code appears.)
- [x] **Showcase coverage** — enforced: a Playwright `showcase-coverage` test
  asserts every `ui-next` export renders on `/design`; gate currently PASSES.
  (Per-state visual baselines still to be generated on CI.)

---

## Reference anchors (open beside each register; match the craft, beat the genre)

- **Calm record →** [Read.cv](https://mobbin.com/screens/64278f5d-28c6-45bc-bc9a-93d9480a316d) (dated left-margin entries, no cards, restraint). Avoid [Peerlist's completion rail](https://mobbin.com/screens/10472e09-e4b6-4819-990c-1e8ad41f2340).
- **Dense work →** [Linear](https://mobbin.com/screens/6c3db6e0-7d6a-4d93-bd22-4fbaf0a539e3) (grouped lists, leading glyph, mono IDs). Avoid [ClickUp](https://mobbin.com/screens/4a1e7597-03a3-473c-8cd8-011e6b5de0e6) color density.
- **The reveal →** [Amplitude Year-in-Review](https://mobbin.com/screens/e29b3284-4b22-43f9-9bdc-6bbc8b197db7) + [Duolingo card](https://mobbin.com/screens/2e882fba-e682-4e5d-a1af-12f6f8583aaf); deviate into our calm register (neutral ink, one blue underline, true values).
- **Onboarding split →** [Rox](https://mobbin.com/flows/f5ca3268-08d1-4f64-a9b5-64efdfb79759) + [Sana AI](https://mobbin.com/flows/cedb49db-4048-4800-91ff-8c6a61492868). Avoid [Polywork's 18 screens](https://mobbin.com/flows/a2c8ab21-a49d-4f75-ad79-f33ed93f931d).

## Open taste calls — RESOLVED 2026-06-14 (doctrine-aligned, reversible)
- [x] Blue `Live` marker on the public project page — **KEPT.** Already quiet
  (small uppercase `text-success` text, no dot); it's the rationed blue doing its
  sanctioned live/done job.
- [x] `FocusShell` auth card's standing blue ring — **RETIRED** to a neutral
  hairline (`ring-success/10` → `ring-border/60`). A standing blue tint is
  decoration; blue marks real state (focus), then settles.
- [x] "free forever" in `/legal/terms` — **SOFTENED** to "free to use today" (no
  perpetuity absolute in legal copy; doesn't lead on "free").

## Not-design follow-ups
- [ ] Founder: **publish builder #1** (dogfood gate — the page is already
  live and server-renders at `/b/jacobrhinehart`; real projects exist but
  are **private**, so this is **one visibility toggle**, not a 30-min build).
- [ ] Env: `GOOGLE_CLIENT_*`, `LINEAR_CLIENT_*`, `CHANGEDETECTION_WEBHOOK_SECRET`.
- [ ] Browse the production deploy — still nothing browser-verified pre-merge.
  The foundation branch passed typecheck/lint/build/915 tests, but the
  visual-regression baselines aren't generated and no surface was rendered in a
  real browser. Generate baselines + screenshot-critique `/design` before merge.

## Seed data (to test sparse + steady)
`pnpm emulators` → `pnpm seed:emulator` → `pnpm dev:emulator`; sign in
`dev@buffaloprojects.test` / `BuffaloDev1`. Check published/empty via the JSON
twin `/b/[handle]/json`, not the page status (dynamic pages stay HTTP 200).
