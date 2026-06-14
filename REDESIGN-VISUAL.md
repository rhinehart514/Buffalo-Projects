# REDESIGN-VISUAL.md — the two visual anchors

The visual-design source of truth for the whole-product redesign (every
surface, two registers). Forged 2026-06-13 in parallel, grounded in the real
tokens (`apps/web/src/tokens`), motion (`apps/web/src/lib/animations.ts`), and
components (`@/components/ui-next`). Pairs with `DESIGN.md` (doctrine, wins on
conflict), `structure.md` (the spine), and `SYNTHESIS-SESSION.md` (behavior).

Method: forge two anchors → propagate to all ~24 surfaces → screenshot-critique.
The wow register = the bounded carve-out; the calm register = everything else.

## Shared law (both registers obey)

- **Honesty line:** every motion ties to a REAL state change, then SETTLES.
  Never a loop, never fake intelligence/generation, never a completion/%/streak
  meter (gamification is rejected). Synthesis is computed server-side first,
  THEN choreographed — so every revealed card is a real result.
- **Blue (`#2F73F0`) is rationed to truth:** live / done / selected / agent-
  just-wrote ONLY. Primary buttons are neutral ink, never blue. No gradients.
- **Hairlines not shadows; bands not cards; cards only for inspectable objects;
  no cards-in-cards; glass only on floating chrome.** Geist Sans everywhere;
  Geist Mono ONLY for machine data (repo paths, SHAs, URLs, the handle).
- **Canvas (reconciled):** page `#080808`, reading surface `#111111`. The wow
  theater uses the page black `#080808` so onboarding feels DEEPER than the
  everyday — a deliberate register cue.
- **No filler:** missing content renders as nothing (public) or one honest next
  step (owner). Say each fact once.

## Wow register — the synthesis session (the carve-out)

Deviates from flat SPATIALLY/TEMPORALLY, never chromatically. A darkened
single 56rem column, chrome stripped, persistent low-contrast Skip top-right.

- **Beat 1 (paste):** `DISPLAY.lg` heading, `Textarea` on surface, source `Chip`s.
  Only blue = focus ring. No "Analyzing…" copy.
- **Beat 2 (slider + intent, over live compute):** hairline-track slider, thumb
  + fill blue (live selection); intent `Chip`s. The slider IS the honest
  latency-filler — NOT a progress bar.
- **Beat 3 (watch it work):** split column — raw input left (the only Mono),
  record assembling right. Cards `pop` in one at a time (`SPRING.default`, no
  bounce) off the finished cluster array, `staggerChildren 0.08`. At each card's
  arrival, the matching raw spans flash `blue[400]` 200ms then decay — the one
  legit pulse, marking a real read. Reasoning line `fadeIn` after, plain English,
  no typewriter. Per-project provenance `Badge`s (repo·demo·blog).
- **Beat 4 (THE REVEAL):** a band, not a card. Eyebrow `YOUR THROUGH-LINE` →
  through-line `DISPLAY.2xl` (60px) → exactly 3 hairline-divided stats
  (`UTILITY.number` 36px, label beneath) → 2px blue underline under the noun →
  Share + Keep going. Assembles tied to real data: through-line `blurIn`, stats
  `numberFlip` staggered AT TRUE VALUE (never count up), underline draws once
  after. Holds perfectly still after (~1.6s total). Register scales by REMOVING
  motion for established (drop to `DISPLAY.lg`, plain `fadeIn`, static rule).
  `needsQuestion` → the hero line becomes one sharp question + an Input (no
  fabricated persona). Mobile share = 4:5 server-rendered PNG, first-person.
- **Beat 5 (curation pause):** triage DECK (not a swipe game) — active card on
  `surface.elevated`, explicit `push forward`/`keep quiet` Buttons, static
  position dots (never a meter). Reframe = 2–3 `ChoiceCard`s (build/impact/
  growth). Pushed cards layout-animate into a foreground tray.
- **Beat 6 (claim):** handle field (`/b/` tertiary + Mono handle); ONE
  `bounceIn` on the share-card thumbnail (the only reserved-success motion in
  the whole flow), then land in `/app`.

## Calm register — the record + workspace (one page, two modes)

Reading mode (`/b/[handle]`) and tend mode (`/app`) are the same page — what
you tend is what you send, no preview gap. One ~1000px column, bands stacked,
gap-12.

- **Public record:** identity frame (avatar + name `text-4xl` + one-liner
  `text-lg` secondary + an "at a glance" line that is the ONLY place counts
  live) → featured packet (strongest project, rendered FLAT) → foreground
  project grid (inspectable `Card variant="panel"`, hairline, optional blue
  `● Live` dot bound to `projectUrlStatus`) → quiet strip (kept-quiet work,
  inline, de-emphasized) → witnessed work (vouches, only if present). Sparse
  degrades honestly: 1 project = the featured packet IS the section; 0 vouches =
  the band renders nothing; velocity graph gated on ≥5 active days.
- **Workspace (tend mode):** land on YOUR PROJECTS (not a work-log stream).
  Same cards, now openable. Floating **owner toolbar** = the ONE glass surface
  (extends live `OwnerToolbar.tsx`, `bg-card/65 backdrop-blur-xl`): OWNER badge,
  privacy badge, Customize (reorder/hide + themes), Edit, Send. "All activity"
  = a quiet text link → Drawer, NOT a top-level tab.
- **Expand-in-place (Apple-style):** wrap the collapse→expand swap in the
  existing `withViewTransition()` + `flushSync`; the packet already sets
  `viewTransitionName: vt-project-${id}`. Morph on `EASE.gentle`
  `cubic-bezier(0.22,1,0.36,1)` at `butterTransition` 0.35s; revealed inner
  content staggers in under the morph (`workspaceStagger`); collapse reverses
  faster (`modalExitTransition` 0.2s). Respects `prefers-reduced-motion`.
- **Ambient agent presence (the moat surface):** on a real agent write (SSE
  pushes the projectId), the card border → `BORDER.success` `#4C86F4` + fill
  `success.subtle` over 120ms (`microTransition`), HOLDS ~1.2s while the new
  entry staggers in, then SETTLES back to neutral over 600ms (`EASE.gentle`).
  One enter, one settle — never a loop/pulse/ping. The new entry keeps a small
  persistent blue `Bot` glyph (provenance persists after the flash fades).
- **"Product notices you":** on a real unlock (routing opens, a vouch lands, an
  agent first connects) one quiet inline line appears (`slideUp`, blue
  `Sparkles` glyph, warm copy, one forward action), then becomes furniture.
  NEVER a %, streak, or "3 of 5." Early reads as chapter one.
- **Expanded project detail (unit of meaning):** one continuous panel, dividers
  not nested cards — title + description (inline-edit), chosen framing,
  evidence links (`evidenceBindings`, Mono), per-project work-log (actor+source,
  agent entries carry the Bot glyph), witnessed work, a BETA `MatchCard` (only
  if a real qualifying match), visibility. `applicationAssets` live here as a
  quiet "use elsewhere" utility, never the headline (inward-synthesis is the
  wedge).

## Propagation (next stage — not yet done)

Apply these two anchors across the remaining ~24 routes: landing → synthesis;
`b/[handle]/[project]` (project page = expanded detail, public mode); `targets`
(Route inbox — apply-with-record `MatchCard`s, BETA); mentors/`vouch`/`invite`
(witness surfaces); settings/import (agent-suggested connect); auth, agents,
developers, design (showcase must reflect the redesign), legal, admin. Likely
consolidated away by the redesign: `b/[handle]/edit` (workspace IS the editable
record) and `app/import` (folds into synthesis + agent-suggested connect).
Gate each surface on screenshot-critique at desktop + mobile, steady + sparse.
