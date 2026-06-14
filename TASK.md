# TASK.md — Front-end & design system (task by task)

> Build is done (Phases 0–3 + redesign, PR #17 on `main`). This is the
> **front-end / design-system pass**, walked piece by piece so nothing is missed.
> Order is deliberate: **tokens → core primitives → product components →
> patterns → cross-cutting sweeps → per-surface application → debt cleanup.**
> Fix at the lowest layer that owns the problem (a token, not 30 pages).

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
> `STACK.md`'s `color.tokens.json + scale.tokens.json` pipeline; the v4 `@theme`
> emission is the next bridge.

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
- [ ] Named transitions: `butterTransition` · `microTransition` · `modalEntrance/Exit` · `dropdownEntrance` · `pageEntrance`.
- [ ] Variants: `fadeIn` · `slideUp/Down` · `blurIn` · `pop` · `numberFlip` · `scaleIn` · `shimmer` · `spin` · `stagger*` · hover set.
- [ ] The "settle, never loop" doctrine holds for each; every variant has a `prefers-reduced-motion` answer.

### 1.7 Icons
- [ ] `ICON` token — Lucide only; one stroke weight, the size set; control/source/nav meaning, never filler.

---

## 2 · Core primitives — audit each against the rubric

- [ ] **Button** family — `Button` · `ActionButton` · `CardButton` · `BadgeButton` (all variants/sizes; primary = neutral ink, never blue).
- [ ] **Inputs** — `Input` · `Textarea` · `Select` · `Switch` (incl. validation/error + filled/focus states).
- [ ] **Badges** — `Badge` · `StatusBadge` · `InlineBadge` · `StatBadge` · `BadgeDot`.
- [ ] **Chips** — `Chip` · `SkillChip` · `TagChip` · `AvatarChip` · `ChoiceCard`.
- [ ] **Card** — `Card` + `CardHeader/Title/Description/Content/Footer/Meta/Link` (panel variant; cards only for inspectable objects; no cards-in-cards).
- [ ] **Surface / material** — `Surface` · `Material` · `MaterialLayer` · `MaterialAction`.
- [ ] **Dialog** — `Dialog` · `ConfirmDialog`.
- [ ] **Drawer**.
- [ ] **DropdownMenu** (+ all parts: Content/Item/Checkbox/Radio/Sub/Separator/Trigger).
- [ ] **AnchoredPopover**.
- [ ] **Toaster / Toast** (sonner) — success/error/info; not a pulsing affordance.
- [ ] **Skeleton** (+ `shimmer`).
- [ ] **EmptyState** — one honest next step, never filler.
- [ ] **Status indicators** — `StatusDot` · `Dot` · `StatusPill` · `StatusTag` (blue = live/done only; NO pulsing dots).
- [ ] **Rail** — `Rail` · `RailItem` · `RailSection`.
- [ ] **Row** family — `Row` · `ActivityRow` · `ActionItemRow` · `ProjectRow` · `EvidenceRow` · `MilestoneRow` · `OpportunityRow` · `SourceHealthRow`.
- [ ] **Section**.
- [ ] **Filter** · `FilterGroup`.
- [ ] **PageShell** · **PageHeader** (the page frame).
- [ ] **MobileActionDock** (mobile primary actions).

---

## 3 · Product components — domain compositions (rubric + "is it still used?")

- [ ] **MatchCard** (+ `MatchFit` / `MatchOpportunity`) — apply-with-record hero, BETA, scarce.
- [ ] **VelocityGraph** (+ `VelocityDay`) — gated on ≥5 active days; honest empty.
- [ ] **SendKit** (+ `DefaultSendKitActions`) — the share/send surface.
- [ ] **Readiness** — `ReadinessGate` · `ReadinessCheck` · `ProvenanceReadiness` (warm recognition, NO meter).
- [ ] **Trust** — `TrustPrimitives` · `TrustGapCard`.
- [ ] **Vouch** — `VouchBlock` · `OwnerVouchPanel` · `OwnerVouchItem`.
- [ ] **Public proof surfaces** — `PublicProjectHero` · `PublicProofSurfaces` · `PublicProofTimeline` · `PublicProofVisibility` · `FeaturedProjectProof`.
- [ ] **Source dock** — `SourceStatusDock` · `SourceDockItem` (+ states).
- [ ] **MetricTile** · `StatBadge`.
- [ ] **VoiceInput** — confirm still in use; audit or prune.
- [ ] **CoreObjectFrame** — confirm role; audit or prune.

---

## 4 · Patterns — recurring multi-component compositions

- [ ] **Navigation** — `AdaptiveNav` desktop + the mobile dock; Opportunities reveals only when unlocked.
- [ ] **Forms** — field group rhythm, inline validation, the `/join` paste box intelligence.
- [ ] **Empty / loading / error triad** — consistent across every async surface.
- [ ] **Owner toolbar** — the ONE glass surface; Customize/Edit/Send.
- [ ] **Work-log list / timeline** — actor + source per entry; agent rows carry the Bot glyph (Read.cv/Linear restraint).
- [ ] **The reveal band + share card** — through-line + ≤3 stats; the signature moment.
- [ ] **Recognition line + ambient presence flash** — warm, real-state, settles.
- [ ] **Expand-in-place morph** — card → detail via the shared view-transition.

---

## 5 · Cross-cutting sweeps — one pass each, across the whole app

- [ ] **Responsive / mobile** — every surface; safe areas; no overflow; primary action first.
- [ ] **Accessibility** — APCA contrast, focus order, ARIA, alt text, `prefers-reduced-motion` + `-transparency`, forced-colors.
- [ ] **Dark-only correctness** — no light leaks; theme variants intact.
- [ ] **Perceived performance** — font loading + fallback metrics (kill CLS), LCP on landing + record, image sizing, Suspense boundaries, prefetch.
- [ ] **Chrome & meta** — favicon, OG/social images, titles/meta, PWA manifest + icons, `theme-color`, robots.
- [ ] **Cross-browser / device** — Safari + iOS, view-transition fallback, backdrop-blur, scrollbar.

---

## 6 · Per-surface application — the composition pass (fast once 1–5 are done)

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

- [ ] **`GlassCard`** is still exported but `DESIGN.md` retires it — remove or replace usages with `Surface`.
- [ ] **`pulse`** animation is exported but pulsing affordances are forbidden — audit usages, remove from affordances.
- [ ] **`Discovery` / `DiscoverCard`** — discovery UI is deferred; confirm none render in the live tree, then prune or quarantine.
- [ ] **Unused-primitive sweep** — grep each ui-next export for real usage; prune dead components so the system is only what ships.
- [ ] **`.stories` / showcase coverage** — every shipping primitive appears on `/design` with its states (the showcase IS the system's source of truth).

---

## Reference anchors (open beside each register; match the craft, beat the genre)

- **Calm record →** [Read.cv](https://mobbin.com/screens/64278f5d-28c6-45bc-bc9a-93d9480a316d) (dated left-margin entries, no cards, restraint). Avoid [Peerlist's completion rail](https://mobbin.com/screens/10472e09-e4b6-4819-990c-1e8ad41f2340).
- **Dense work →** [Linear](https://mobbin.com/screens/6c3db6e0-7d6a-4d93-bd22-4fbaf0a539e3) (grouped lists, leading glyph, mono IDs). Avoid [ClickUp](https://mobbin.com/screens/4a1e7597-03a3-473c-8cd8-011e6b5de0e6) color density.
- **The reveal →** [Amplitude Year-in-Review](https://mobbin.com/screens/e29b3284-4b22-43f9-9bdc-6bbc8b197db7) + [Duolingo card](https://mobbin.com/screens/2e882fba-e682-4e5d-a1af-12f6f8583aaf); deviate into our calm register (neutral ink, one blue underline, true values).
- **Onboarding split →** [Rox](https://mobbin.com/flows/f5ca3268-08d1-4f64-a9b5-64efdfb79759) + [Sana AI](https://mobbin.com/flows/cedb49db-4048-4800-91ff-8c6a61492868). Avoid [Polywork's 18 screens](https://mobbin.com/flows/a2c8ab21-a49d-4f75-ad79-f33ed93f931d).

## Open taste calls
- [ ] Blue `● Live` dot on the public project page — keep or match the quieter grid?
- [ ] `FocusShell` auth card's standing blue ring — keep or retire?
- [ ] "free forever" in `/legal/terms` — leave or soften?

## Not-design follow-ups
- [ ] Founder: **publish builder #1** (dogfood gate — 30 min, existing flow).
- [ ] Env: `GOOGLE_CLIENT_*`, `LINEAR_CLIENT_*`, `CHANGEDETECTION_WEBHOOK_SECRET`.
- [ ] Browse the production deploy — nothing browser-verified pre-merge.

## Seed data (to test sparse + steady)
`pnpm emulators` → `pnpm seed:emulator` → `pnpm dev:emulator`; sign in
`dev@buffaloprojects.test` / `BuffaloDev1`. Check published/empty via the JSON
twin `/b/[handle]/json`, not the page status (dynamic pages stay HTTP 200).
