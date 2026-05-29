---
name: Buffalo Projects
description: The proof page college builders send. Inspectable, sendable, agent-readable.
colors:
  ink: "#171717"
  ink-hover: "#262626"
  ink-active: "#0A0A0A"
  surface-canvas: "#111111"
  surface-base: "#171717"
  surface-elevated-translucent: "#1f1f1f66"
  text-primary: "#F5F5F5"
  text-secondary: "#A3A3A3"
  text-tertiary: "#737373"
  text-inverse: "#111111"
  border-default: "#FFFFFF10"
  border-hover: "#FFFFFF14"
  border-strong: "#FFFFFF18"
  status-success: "#5CA368"
  status-warning: "#D99126"
  status-error: "#C76060"
  status-info: "#D4D4D4"
typography:
  display:
    fontFamily: "Geist Sans, Inter, system-ui, sans-serif"
    fontSize: "clamp(64px, 12vw, 152px)"
    fontWeight: 600
    lineHeight: 0.95
    letterSpacing: "normal"
  headline:
    fontFamily: "Geist Sans, Inter, system-ui, sans-serif"
    fontSize: "clamp(28px, 4.5vw, 72px)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "normal"
  title:
    fontFamily: "Geist Sans, Inter, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "normal"
  body:
    fontFamily: "Geist Sans, Inter, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "normal"
  label:
    fontFamily: "Geist Sans, Inter, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.18em"
  mono:
    fontFamily: "Geist Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.14em"
rounded:
  badge: "0.375rem"
  button: "0.375rem"
  input: "0.5rem"
  card: "0.5rem"
  panel: "0.5rem"
  overlay: "0.625rem"
  shell: "0.75rem"
  full: "9999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  section-y: "96px"
components:
  button-primary:
    backgroundColor: "{colors.text-primary}"
    textColor: "{colors.text-inverse}"
    rounded: "{rounded.button}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "#E5E5E5"
    textColor: "{colors.text-inverse}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.button}"
    padding: "10px 16px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.button}"
    padding: "10px 16px"
  card-panel:
    backgroundColor: "{colors.surface-base}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.card}"
    padding: "20px"
  card-interactive:
    backgroundColor: "{colors.surface-base}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.card}"
    padding: "24px"
  surface-raised:
    backgroundColor: "{colors.surface-base}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.card}"
    padding: "20px"
  badge-primary:
    backgroundColor: "{colors.text-primary}"
    textColor: "{colors.text-inverse}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  badge-secondary:
    backgroundColor: "{colors.border-default}"
    textColor: "{colors.text-secondary}"
    rounded: "{rounded.badge}"
    padding: "2px 8px"
  input-default:
    backgroundColor: "{colors.surface-base}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.input}"
    padding: "10px 12px"
  eyebrow:
    textColor: "{colors.text-tertiary}"
    typography: "{typography.label}"
  eyebrow-strong:
    textColor: "{colors.text-secondary}"
    typography: "{typography.label}"
  eyebrow-mono:
    textColor: "{colors.text-primary}"
    typography: "{typography.mono}"
---

> **⚠ PARTIALLY STALE — verify against tokens + `CLAUDE.md` (2026-05-29) before trusting.**
> This doc drifted from the code. Known-stale items (the rest still holds — neutral ink is still the primary/brand accent per `apps/web/src/tokens/brand.ts`):
> 1. **Status accent is now brand blue `#2F73F0`**, not field-green `#5CA368` (retired, kept only as a dead primitive). The §2 success color, "The Restrained Status Rule," and "info is never blue / blue would import a tone the system doesn't carry" are wrong — blue is now in the system as the live/active/success/done **status** accent (not a brand fill). "The One Ink Rule" needs amending to: one neutral *brand* accent + one blue *status* accent.
> 2. **The product noun is "work," not "proof page"** (proof page retired 2026-05-28). Prose using "proof page" is stale; the `Proof*` component names are still real.
> 3. Landing/movement framing shifted (Buffalo-ecosystem movement, recruiter framing deferred) — but that's still placeholder in `CLAUDE.md`, so not yet documentable.
> Refresh the stale parts; preserve the structure and named rules.

# Design System: Buffalo Projects

## 1. Overview

**Creative North Star: "The Inspectable Page"**

Buffalo Projects exists to turn a builder's shipped work into a single page a recruiter, mentor, accelerator, or AI hiring agent can scan, trust, and send onward. The visual system has one job: get out of the artifact's way. Every page should read like editorial production notes pinned to a workshop wall — calm, dense with evidence, machine-parseable, deliberately undecorated. The proof page is the product. The chrome around it should never compete with the work inside it.

The system is dark by default because the typical session is a reviewer inspecting work after the demo day, after the launch, after the moment passed. That session happens at desks, late, with one tab focused. Ink-on-near-black with a single neutral accent is the right register for that mood — not "tools look cool dark," but "this is meant to be read carefully." Light mode exists for share contexts (a press article, a Notion embed, a printed PDF), not as the default canvas.

The system rejects the saturated, identifiable lanes its category drifts toward: glassmorphism-as-default, gradient text, hero-metric SaaS templates, side-stripe accent borders, identical card grids, purple gradients, the Read.cv-Linear-Vercel "anti-SaaS portfolio" aesthetic family. The Buffalo, NY anchor — colleges, place, builders who actually shipped — is the structural difference. The visual register reinforces it: editorial restraint, not founder-aesthetic flex.

**Key Characteristics:**
- Dark canvas, restrained neutral ink accent, no saturated brand color.
- Typography-led hierarchy; cards are not the default container.
- Geist Sans for everything, Geist Mono for structural keys and code-shaped data.
- Section eyebrows are uppercase, tracked, tertiary text — one canonical size.
- Material depth (glass, blur) is supporting treatment only, never a default surface.
- Page rhythm comes from generous section spacing and dividers, not boxes inside boxes.

## 2. Colors

A near-monochrome system with one accent role: ink. The neutral scale carries the entire interface; saturated hues exist only for status semantics (success, warning, error) and never as primary fill.

### Primary
- **Ink** (#171717): The system's only accent. Used for primary action backgrounds (in light mode), button surfaces against text-inverse, focus rings, selection, and links. In dark mode the role inverts — `text-primary` (#F5F5F5) becomes the button background, ink becomes the text on it.
- **Ink Hover** (#262626): One step lighter on hover; the action stays neutral, never colored.
- **Ink Active** (#0A0A0A): One step darker on press. The action *deepens* under finger; it never flashes.

### Neutral
- **Surface Canvas** (#111111): The dark workspace background. Default page canvas.
- **Surface Base** (#171717): Cards, panels, raised surfaces. One step above canvas.
- **Surface Elevated (translucent)** (#1f1f1f66): Modal/overlay material. Rare. Only when material depth supports inspection, never as default.
- **Text Primary** (#F5F5F5): Body copy at full strength. Headlines.
- **Text Secondary** (#A3A3A3): Descriptions, support copy, metadata.
- **Text Tertiary** (#737373): Eyebrows, captions, low-priority labels.
- **Border Default** (#FFFFFF10): Hairlines on cards, dividers between sections. ~6% white on dark surfaces.
- **Border Hover** (#FFFFFF14): Same hairline, one step brighter on hover.

### Status (semantic, narrow use)
- **Success** (#5CA368): "Field green" — a desaturated working green, not Bootstrap green. Completed states, ready-to-send signals.
- **Warning** (#D99126): "Repair amber" — a muted, workshop-orange register. Page-strength gaps, "needs proof repair" flags.
- **Error** (#C76060): "Brick red" — desaturated red that reads as warning, not alarm. Form errors, dangerous actions.
- **Info** (#D4D4D4): Quiet neutral info — never blue. The "info" slot in this system is *bright gray*, on purpose. Blue would import a tone the system doesn't carry.

### Named Rules

**The One Ink Rule.** The system has one accent and it is neutral. No saturated hue is used as primary fill, ever. If a screen needs a saturated color, it is communicating *status*, not *brand*. Designers reaching for "let's add some color here" are reaching for the wrong tool — reach for type size, weight, or spacing first.

**The No Pure Black or White Rule.** `#000` and `#fff` are not used. Canvas is `#111111`, brightest text is `#F5F5F5`. The system has a defined neutral, not the absence of one.

**The Cool-Paper Tint Rule.** Dark-mode neutrals carry a subtle directional tint (HSL `hue=220` at `2%` saturation) so the surface reads like cold paper, not flat greyscale. The shift is small enough that nobody calls the system "blue" — large enough that two systems side-by-side reveal the deliberate bias. Implementation lives in `globals.css`'s `.dark` block; brand.ts hex values are kept for marketing/screenshot fidelity but the live workspace renders the tinted HSL.

**The Glass Is Supporting Material Rule.** Glass tokens exist (`glass-fill`, `backdrop-blur 56px`) but are reserved for genuine material-depth use cases: modal scrims, sidebar docks where layering above content matters. Decorative blur on cards or banners is forbidden — that's glassmorphism-as-default and it dilutes the workspace register.

**The Restrained Status Rule.** Status colors are desaturated toward evidence-workspace tones — field-green (#5CA368), repair-amber (#D99126), brick-red (#C76060), not the off-the-shelf Bootstrap/Tailwind defaults. Saturation pulled in 15-25% so success doesn't shout and error doesn't alarm.

## 3. Typography

**Display Font:** Geist Sans (with Inter, system-ui fallback).
**Body Font:** Geist Sans (same family, different weights).
**Mono Font:** Geist Mono (with ui-monospace, SFMono-Regular fallback).

**Character:** A single family carries the entire interface. Geist's neutrality is the point — it adds no editorial flavor and lets the *work* be the voice. Geist Mono is reserved for structural keys (`<dt>` labels, code-shaped data, API path references, file names) — not for decorative tech-aesthetic flex.

### Hierarchy
- **Display** (Geist Sans, 600 weight, `clamp(64px, 12vw, 152px)`, line-height 0.95): Landing hero. One per page maximum. The hero declares the product, not the section.
- **Headline** (Geist Sans, 600, `clamp(28px, 4.5vw, 72px)`, line-height 1.05): Top of major sections on marketing and proof pages.
- **Title** (Geist Sans, 600, 22px, line-height 1.2): Card titles, panel headings inside the app.
- **Body** (Geist Sans, 400, 15px, line-height 1.55): Default copy. Max line length 65–75ch.
- **Section Eyebrow** (Geist Sans, 600, 11px, letter-spacing 0.18em, uppercase, **tertiary** text color): Section eyebrows above headings on marketing and proof surfaces. Deferred — sits below the heading it precedes. Exposed as the `.eyebrow` class in globals.css.
- **Component Label** (Geist Sans, 600, 11px, letter-spacing 0.18em, uppercase, **secondary** text color): In-card labels used by CardMeta, PageHeader, Rail headings, Row eyebrows, ProofStat labels. Same size and tracking as `.eyebrow` but a step brighter so it has presence inside dense content. Exposed as `.eyebrow-strong`.
- **Mono Label** (Geist Mono, 600, 12px, letter-spacing 0.14em, uppercase): Definition-list keys (`<dt>`), API paths, file names, JSON twin references. Exposed as `.eyebrow-mono`.

### Named Rules

**The Two Eyebrows Rule.** The system has exactly two eyebrow variants:
1. `.eyebrow` for section markers on marketing/proof pages (tertiary text — defers to the heading).
2. `.eyebrow-strong` for component labels inside cards, rails, page headers (secondary text — announces).

Both share 11px / 0.18em / uppercase / weight 600. The mono variant `.eyebrow-mono` exists for structural keys only (`<dt>` labels, API paths). If a screen needs a different eyebrow weight or size, the answer is to elevate that line to a headline, not to invent a third eyebrow. The pre-cleanup proliferation (10px, 10.5px, 11px, 12px sizes; 0.08em → 0.30em trackings; tertiary, secondary, foreground colors) is what this rule exists to prevent.

**The No Gradient Text Rule.** `background-clip: text` with a gradient fill is prohibited. If a piece of text needs emphasis, change its weight or size. Gradient text is decorative, never meaningful, and reads as 2022 product page.

**The Hero Earns Its Size Rule.** The landing display headline is allowed to be massive (up to 152px). Any other use of display-scale type is suspect — section headlines top out at 72px, and most live around 28–36px.

## 4. Elevation

The system is **flat by default with hairline material**. Surfaces sit at one of two physical levels: canvas (#111111) and base (#171717). Anything claiming a third level needs a justification beyond aesthetics. Depth is communicated through tonal contrast and 1px hairline borders (`border-default` at ~6% white), not through shadows or blur.

Shadows exist for two roles: a soft ambient `shadow-sm` on raised cards (barely perceptible — it whispers "this is inspectable, hover me"), and a stronger drop on overlays/modals so their boundary is unambiguous. Translucent glass surfaces exist but only on infrastructure chrome (sidebar dock, modal scrim) — never decorative.

### Shadow Vocabulary
- **Hairline border** (`1px solid hsl(var(--border))`): The system's default depth signal. Used on cards, panels, dividers between sections. Hover state escalates one step to `border-hover`.
- **Ambient soft** (`shadow-sm`): On `Surface variant="raised"` for the proof page's strongest cards. Visible but not assertive.
- **Overlay shadow** (`0 30px 90px hsl(var(--background) / 0.44)`): Reserved for modals, popovers, the landing composer shell. Strong, intentional.

### Named Rules

**The Flat-by-Default Rule.** Surfaces are flat at rest. Shadows appear as a response to state (hover, focus) or to assert layering above content (overlays). A card that has a shadow without a reason is wrong.

**The No Nested Materials Rule.** A `Surface` inside another `Surface` is the nested-card antipattern. Flatten the inner layer to a styled `<div>` with a `border-t` or `bg-muted/45` treatment. The fix that landed in `NowPanels.tsx` is the canonical pattern.

## 5. Components

### Buttons
- **Shape:** Subtle rounding (`rounded-button` = 0.375rem / 6px). Buttons are recognizably rectangular, not pill-shaped.
- **Primary:** Background = `text-primary` (#F5F5F5 in dark mode), text = `text-inverse` (#111111). The action is the bright thing on a dark canvas. Padding 10px / 16px at default size; 12px / 20px at `size="lg"`.
- **Hover / Focus:** Hover lightens to `#E5E5E5`. Focus-visible adds a 2px neutral ring (`ring-ring/45`) with 2px offset against background — not a colored accent ring. No translateY bounce on standard buttons.
- **Secondary:** Transparent background, `text-primary` color, `border-default` 1px border. Used for "See an example" or "View GitHub" — quiet inverse of primary.
- **Ghost:** Transparent background, `text-secondary` color, no border. Used inline for tertiary actions.
- **`asChild` is the common pattern.** Wrap Next `Link` components inside `<Button asChild>` rather than building styled `<a>` tags from scratch.

### Cards
- **Corner Style:** `rounded-card` = 0.5rem / 8px. Cards are not pill-rounded; they're documents.
- **Background:** `surface-base` (#171717) on dark mode. `card-foreground` text color.
- **Variants:** `default` (flat, hairline border), `panel` (same, shadow-none), `interactive` (hover lightens border + background). Use `interactive` only when the card itself is the click target — never when there's a button inside it.
- **Shadow Strategy:** Flat at rest. `Surface variant="raised"` adds the ambient soft shadow for the proof page's hero-level cards (e.g., `ProofSummary` quote container). See Elevation.
- **Border:** Always present on cards. Hairline (`border-default`) at rest, `border-hover` on interactive hover.
- **Internal Padding:** `padding="md"` (16px) for tight lists, `lg` (20px) for default content, `xl` (24px) for landing-grid feature cards. Pick by content density, not by visual preference.
- **The Card Sparingly Rule.** Cards are the lazy answer to "how do I group these." Most things don't need one. Use bare type with section dividers first; reach for a card only when the content genuinely is an inspectable object (a project, a vouch, a milestone).

### Inputs
- **Style:** `rounded-input` (8px), `surface-base` background, hairline border.
- **Focus:** Neutral ring `ring-ring/45` 2px with 2px offset. No glow, no colored border shift.
- **Disabled:** 60% opacity, no cursor.
- **Auto-resize textareas** are common (see `JoinProjectInputStep`) — set `rows` minimum and grow with content.

### Badges
- **Primary:** Bright fill (`text-primary`), dark text (`text-inverse`). Used for active counts, "Reviewer ready" status.
- **Secondary:** Hairline border + `border-default` background tint, `text-secondary`. The neutral default — used 90% of the time.
- **Status variants:** `success` / `warning` / `error` use status colors at low opacity (~10% fill, 15% border).
- **The `appearance="light"` modifier** is the default — solid-fill badges are reserved for primary CTAs and active selection states.

### Eyebrow
- **`.eyebrow`** — 11px, weight 600, `letter-spacing: 0.18em`, uppercase, `text-tertiary` color. Section eyebrows on marketing and proof pages.
- **`.eyebrow-strong`** — same size/tracking/weight/case as `.eyebrow` but `text-foreground-secondary` color. Used by CardMeta, PageHeader, Rail headings, Row eyebrows, ProofStat labels — anywhere a label needs more presence inside dense content.
- **`.eyebrow-mono`** — 12px Geist Mono, `letter-spacing: 0.14em`, weight 600, uppercase, `text-foreground` color. For `<dt>` labels, API paths, file names, structural keys.
- **No freelancing.** If a label needs to read differently, escalate to a headline or de-emphasize to body — don't invent a new eyebrow size.

### Surface / PageShell
- **Surface variants:** `panel` (default — flat with border), `raised` (ambient soft shadow), `accent` (`bg-muted/45` tint), `glass` (translucent — supporting only), `solid` (no shadow), `ghost` (no border, no fill).
- **PageShell** wraps `/app/*` workspace routes — applies the ambient proof-page gradient and centered max-width container. Public routes use bare `<div>` with custom max-widths.

### Signature: The Proof Page Hero
- **Order is normative.** `FeaturedProofPacket` (strongest project, full bleed) → `ProofPageIdentity` (avatar, name, one-liner, counts) → `ProofActionBar` (send / copy / contact) → `FollowButton` → `ProofSummary` (single editorial pull-quote — vouch text preferred, falls back to project's `currentAsk` or strongest claim).
- The proof page leads with the *artifact*, not the person. Identity decorates evidence; never the inverse.
- Stat grids ("4 projects · 3 vouches · 12 work entries") belong in `ProofPageIdentity` as inline counts, not as a separate hero-metric tile array. The `ProofSummary` section is for one voice, not for numbers.

## 6. Do's and Don'ts

### Do:
- **Do** lead the proof page with the strongest project artifact, then identity. Inspectable work outranks the author photo.
- **Do** use the `.eyebrow` and `.eyebrow-mono` utility classes for all uppercase section labels. One size, one tracking, one color role each.
- **Do** import primitives from `@/components/ui-next` and tokens from `@/tokens`. The `index.ts` re-export is the canonical surface.
- **Do** vary spacing for rhythm — generous between sections (96–128px on landing), tight inside cards.
- **Do** keep body line length to 65–75ch.
- **Do** use ink (`text-primary` in dark mode) as the only primary accent. Saturated colors exist only for status semantics.
- **Do** reach for type weight and size for emphasis before reaching for color.
- **Do** preserve the Day-one session order documented in CLAUDE.md (`/` → `/join` → `/app` → publish → send → vouch). Never break those six steps in pursuit of visual polish.
- **Do** keep public surfaces tinted toward "evidence workspace" — calm, dense, agent-readable. Geist Sans, ink, hairline borders.

### Don't:
- **Don't** use pure `#000` or `#fff`. The system has defined neutrals (#111111 canvas, #F5F5F5 brightest text).
- **Don't** apply gradient text (`background-clip: text` with a gradient). Use solid color; emphasis via weight or size.
- **Don't** apply glassmorphism as a default surface treatment. Translucent material is reserved for sidebar docks and overlays.
- **Don't** add side-stripe borders (`border-left` greater than 1px as a colored accent). Use a full hairline border or no border.
- **Don't** use the hero-metric SaaS template (big number + small label + supporting stat, repeated in a grid). It was already removed from `ProofSummary` — don't reintroduce it.
- **Don't** ship identical card grids — three same-shaped cards with eyebrow + title + body + arrow. Differentiate by treatment (type-led, quote-led, query-led). The landing three-doors section is the canonical pattern.
- **Don't** nest `Surface` inside `Surface`. Flatten the inner layer to a styled `<div>`. Two material containers in a row is the nested-card antipattern.
- **Don't** GitHub-gate the join flow. `/join` must accept a pasted repo, live URL, doc, workflow, *or plain description*. This is a product rule, but it shows up in design — never put a GitHub button as the primary CTA on `/join`.
- **Don't** add cohort, coach, operator, verifier, or matcher chrome as a new product surface. Those scopes were retired. The `agent.coach.draft` queue topic stays for backwards compatibility but no new agent product surfaces ship.
- **Don't** introduce a third "current user" API namespace. Owner reads/writes live under `/api/builder/*`; public reads under `/api/builders/*`. No `/api/me/*`, no design that implies one.
- **Don't** reach for purple gradients, neon accents on dark, or the saturated "shipped-work portfolio" aesthetic (Read.cv / Linear / Vercel side-project lane). If your design could be guessed from "anti-SaaS dark portfolio," it's the second-order category reflex — rework until the Buffalo-NY anchor is the load-bearing differentiator.
- **Don't** decorate the proof page. If a flourish does not strengthen the reviewer's confidence in the work, it's chrome that competes with the artifact.
- **Don't** add a card just because content needs to be grouped. Section eyebrows + dividers + bare type cover most cases. Cards are for inspectable objects (projects, vouches, milestones), not for decoration.
