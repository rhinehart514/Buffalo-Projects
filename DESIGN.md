---
name: Buffalo Projects
description: The work velocity record for college builders in Buffalo.
colors:
  brand-blue: "#2F73F0"
  canvas: "#111111"
  surface: "#171717"
  surface-elevated: "#1f1f1f"
  text-primary: "#F5F5F5"
  text-secondary: "#A3A3A3"
  text-tertiary: "#737373"
  border-default: "#FFFFFF10"
  border-hover: "#FFFFFF18"
  status-success: "#2F73F0"
  status-warning: "#D99126"
  status-error: "#C76060"
---

> **⚠ PARTIALLY STALE — verify against tokens + `CLAUDE.md` (2026-05-29) before trusting.**
> This doc drifted from the code. Known-stale items (the rest still holds — neutral ink is still the primary/brand accent per `apps/web/src/tokens/brand.ts`):
> 1. **Status accent is now brand blue `#2F73F0`**, not field-green `#5CA368` (retired, kept only as a dead primitive). The §2 success color, "The Restrained Status Rule," and "info is never blue / blue would import a tone the system doesn't carry" are wrong — blue is now in the system as the live/active/success/done **status** accent (not a brand fill). "The One Ink Rule" needs amending to: one neutral *brand* accent + one blue *status* accent.
> 2. **The product noun is "work," not "proof page"** (proof page retired 2026-05-28). Prose using "proof page" is stale; the `Proof*` component names are still real.
> 3. Landing/movement framing shifted (Buffalo-ecosystem movement, recruiter framing deferred) — but that's still placeholder in `CLAUDE.md`, so not yet documentable.
> Refresh the stale parts; preserve the structure and named rules.

# DESIGN.md

Design rules for Buffalo Projects. This file describes product-specific
visual judgment. Implementation still comes from `@/components/ui-next`,
`@/tokens`, and the current rendered app.

## North Star

Buffalo Projects is an inspectable work velocity record, not a social
profile and not a SaaS landing template. The interface should make
shipped work, progression, sources, and validation easy to scan, trust,
and send onward.

The product should feel like a quiet evidence workspace:

- dark by default
- editorial and dense
- artifact-first
- Buffalo-specific
- machine-readable without looking mechanical
- restrained enough that the builder's work carries the energy

The product noun is **work**. Do not use retired "proof page" language
in new UI copy.

## Current Direction

The launch surface pulls Buffalo Projects energy forward: builders will
show work velocity, connect sources, and help choose the next public
push. Marketing copy should feel future-tense and continuously shipping:
Buffalo Projects will keep launching small public GTM pushes, and the
landing should make that cadence visible.
Recruiter/search language is deferred. Hiring-agent and
machine-readable capability still exists, but it is not the primary
landing pitch.

Brand color is brand blue `#2F73F0`. The old sage/field-green success
direction is retired for product UI. The semantic `success` channel is
currently brand blue for live, connected, active, and done states.
Green primitives still exist for compatibility; do not choose them for
new product direction.

## Surfaces

### Landing `/`

- The first viewport must show product truth, not a generic marketing
  promise.
- Use the live work demo to show velocity: project, source, change over
  time, and validation.
- If a countdown appears, make it a next-push chooser with selectable
  options, not a fixed teaser.
- The countdown should communicate shipping cadence: what ships next,
  when the next public push lands, and how the visitor can influence it.
- Avoid recruiter-first framing.
- Avoid making "public work page" the hero promise.
- Avoid oversized card grids and abstract feature blocks.
- Do not lead with "free."

### Join `/join`

Join is the activation surface. It must feel intelligent while the
builder types.

- Accept GitHub repos, live URLs, LinkedIn links, docs, resumes/PDFs,
  and plain descriptions.
- Reflect the detected source with an appropriate marker and preview
  treatment. Text markers are preferred for passive previews.
- Do not show fake generation activity or pulsing status dots.
- Keep the layout calm and spacious. The account step should not feel
  like a squeezed form inside a preview card.
- GitHub is a source, not a gate.

### Work Page `/b/[handle]`

- Lead with the strongest inspectable artifact.
- Identity supports the work; it does not replace the work.
- Vouches are trust evidence, not the headline.
- Project drill-down pages are for deeper inspection.
- The JSON twin and agent-readable structure are product strengths, but
  do not turn the visual page into a developer docs page. A separate
  developer/agent docs page is the right surface for those details.

### App `/app`

- App screens are work surfaces. Prefer dense, organized information
  over decorative hero layouts.
- Repeat workflows should be fast: add work, improve project, publish,
  request vouch, connect source.
- Settings can expose discovery/privacy complexity, but defaults and
  labels must stay understandable.

## Color

Use semantic tokens. Do not hardcode color in route files.

- Canvas: near-black workspace, not pure black.
- Surface: one step above canvas, with hairline borders.
- Primary text: near-white, not pure white.
- Secondary/tertiary text: use restraint for metadata and labels.
- Brand blue: live, connected, active, selected, success, source glow.
- Brand blue may also appear as quiet system affordance: focus rings,
  text selection, auth links, and subtle accent borders.
- Warning/error: muted amber/red only for real status.

Rules:

- No purple/blue-purple gradient theme.
- No neon accents.
- Do not turn primary buttons or whole surfaces blue by default.
- No decorative gradient blobs, bokeh, or orbs.
- No gradient text.
- No side-stripe colored borders as decoration.
- Use type, spacing, and hierarchy before adding color.

## Typography

Use Geist Sans for interface and content. Geist Mono is seasoning, not
the product personality. Use it only for code-shaped data, API paths,
file names, keyboard input, and literal machine-readable values.

Rules:

- Do not add new viewport-scaling font sizes for ordinary UI.
- Do not use negative letter spacing.
- Uppercase eyebrow labels should use existing global utilities and
  stay small.
- Do not use mono for headings, marketing eyebrows, badges, large
  numerals, route-trace decoration, or whole layouts.
- Reserve hero-scale type for true hero contexts.
- Keep body line lengths readable, usually 65-75 characters.

## Layout

- Full page sections should be layouts or bands, not cards.
- Cards are for inspectable objects: projects, work entries, vouches,
  source rows, milestones, and modal content.
- Do not put cards inside cards.
- Use stable dimensions for boards, previews, icon buttons, toolbars,
  counters, and fixed-format UI so text/icons do not shift layout.
- Avoid crowded two-column layouts on small screens. Put the primary
  action first, then supporting preview.
- Keep text from overlapping controls at all viewport sizes.

## Components

Use `@/components/ui-next` primitives and export new primitives from
`@/components/ui-next/index.ts`.

Preferred primitives:

- `Surface` for material, not `GlassCard`.
- `Button` / `ActionButton` for commands.
- `Input`, `Textarea`, `Select`, `Switch` for forms.
- `Badge` and `Chip` for compact labels.
- `Rail`, `Row`, `EmptyState`, `Skeleton`, `SendKit`, `ReadinessGate`,
  and trust/work-page primitives when they fit.

Retired patterns:

- `GlassCard`
- `Composer`
- `ProjectComposer`
- `Gravity`
- `IconGrid`
- `SpotlightCard`
- `HexagonPattern`
- `OperatorSurfaces`
- `WorkspaceShell`

## Icons And Motion

Use Lucide icons for clear interface meaning:

- source identity: GitHub, resume/PDF, link, document, LinkedIn
- actions: copy, send, publish, connect, edit
- navigation and settings controls

Do not use icons as empty decoration, background texture, or filler.

Motion should clarify state changes. It should not imply background
intelligence that is not happening.

- No pulsing status dots.
- No pulsing source icons.
- Avoid `animate-ping` and `animate-pulse` for affordances.
- Use deterministic loading states for real blocking work.
- Micro-interactions should be quiet and quick.

## Copy In UI

- Say "work", "work velocity", "show your work", and "log work".
- For landing/marketing copy, use future-tense shipping language:
  "will ship", "next push", "shipping continuously", and "choose what
  ships next."
- Avoid "proof page" in new UI.
- Avoid abstract SaaS language.
- Do not lead with "free."
- Be concrete: repo, live link, resume, screenshot, vouch, shipped,
  changed, built, sent.
- Student-facing copy should sound useful, not institutional.

## Do

- Lead with Buffalo Projects, Buffalo identity, and real shipped work.
- Make the first session obvious without a tutorial block.
- Let source types change the preview intelligently.
- Keep public pages inspectable by humans and agents.
- Verify UI changes in the browser at desktop and mobile widths.
- Prefer calm, useful density over decorative whitespace.

## Do Not

- Do not GitHub-gate onboarding.
- Do not resurrect public browse, directory, discover, or programs UI.
- Do not create social surfaces.
- Do not add decorative cards, nested cards, or card-heavy sections.
- Do not use pulsing blue dots as "intelligence."
- Do not make mono typography the visual personality of a page.
- Do not use generic dark portfolio aesthetics that could belong to
  any student-building tool.
