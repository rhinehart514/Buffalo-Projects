---
name: Buffalo Projects
description: Cohort-first — Buffalo / WNY builders learn and build together; the work-velocity record is the proof they leave with.
colors:
  brand-blue: "#2F73F0"
  canvas: "#070809"
  surface: "#171717"
  surface-elevated: "#1f1f1f"
  text-primary: "#F5F5F5"
  text-secondary: "#A3A3A3"
  text-tertiary: "#737373"
  border-default: "#FFFFFF10"
  border-hover: "#FFFFFF18"
  status-success: "#4C86F4"
  status-warning: "#D99126"
  status-error: "#C76060"
---

Last aligned with product direction: 2026-06-24 (re-anchored cohort-first; the
visual judgment below still governs the record substrate, and now also the cohort
surfaces — member-home, intake, operator console — which join the same craft bar).

> These hexes are a human-readable mirror. The **single source of truth is
> `apps/web/src/tokens/source/color.tokens.json`** (DTCG → `pnpm tokens:build`).
> `#2F73F0` is the brand source constant (`blue[500]`); the *rendered* live
> accent is `blue[400] = #4C86F4`, lifted for APCA legibility on near-black.
> Never hand-edit generated colors — edit the DTCG source and rebuild.

# DESIGN.md

Design rules for Buffalo Projects. This file describes product-specific
visual judgment. Implementation still comes from `@/components/ui-next`,
`@/tokens`, and the current rendered app.

## North Star

Buffalo Projects is **cohort-first**: builders learn and build together in a
matched room, and the **inspectable work-velocity record is the proof they leave
with** — not a social profile and not a SaaS landing template. The record
interface should make shipped work, progression, sources, and validation easy to
scan, trust, and send onward. The cohort surfaces (member-home, intake, the
weekly-speaker view) carry the same craft bar — the room should feel as
considered as the record.

The product should feel like a quiet evidence workspace:

- dark by default
- editorial and dense
- artifact-first
- Buffalo-specific
- machine-readable without looking mechanical
- restrained enough that the builder's work carries the energy

The product noun is **work**. Do not use retired "proof page" language
in new UI copy.

## Ecosystem Direction

Buffalo Projects is not only a private workspace.

The **earned vision** (not today's pitch) is to become the connective /
execution layer for Buffalo's startup ecosystem — what the cohort grows into
once it compounds. Today the cohort is the product; design for the room first.

The interface should make ecosystem momentum visible without becoming a
feed, event calendar, or generic community site.

Design should support:

- builders starting from one project
- events turning into durable project/work output
- work becoming inspectable and source-backed
- validation supporting real progress
- opportunity routing from actual activity
- daily public shipping artifacts

The product should feel Buffalo-native, software-fast, and
ecosystem-aware.

Avoid generic startup-community aesthetics.

Avoid event-site aesthetics.

Avoid portfolio-template aesthetics.

The interface should make Buffalo startup activity feel concrete,
inspectable, and in motion.

## Current Direction

The launch surface pulls Buffalo Projects energy forward: builders will
show work velocity, connect sources, and help choose the next public
push. Marketing copy should feel future-tense and continuously shipping:
Buffalo Projects will keep launching small public GTM pushes, and the
landing should make that cadence visible.
Recruiter/search language is deferred. Hiring-agent and
machine-readable capability still exists, but it is not the primary
landing pitch.

The primary accent is **neutral ink**, not blue. Blue is the single
**rationed** chromatic accent — the brand constant is `#2F73F0`
(`blue[500]`), rendered as `blue[400] = #4C86F4` for legibility on
near-black. Blue means only **live / connected / active / done / focus**;
it is never a default button fill or surface. The semantic `success`
channel maps to this rationed blue. The old sage/field-green success
direction is retired for product UI; green primitives still exist for
compatibility — do not choose them for new product direction.

## Surfaces

### Landing `/`

> **Pending rewrite (2026-06-14):** the landing is being cut to **one
> screen** — the interactive record-starter hero + one line of proof,
> deleting the marketing-scroll sections. The countdown/next-push rules
> below describe the prior multi-section direction and are stale until this
> section is rewritten alongside that cut.

- The first viewport must show product truth, not a generic marketing
  promise.
- Use the live work demo to show velocity: project, source, change over
  time, and validation.
- If a countdown appears, make it a next-push chooser with selectable
  options, not a fixed teaser.
- The countdown should communicate shipping cadence: what ships next,
  when the next public push lands, and how the visitor can influence it.
- The landing should communicate both the product wedge and the company
  ambition: work velocity now, ecosystem execution layer long term.
- Public-push surfaces should feel participatory. A visitor should be
  able to choose, submit, nominate, claim, validate, or route something.
- Do not make the next-push countdown a fake artifact teaser. It should
  be a real choice surface or a real shipped artifact.
- Avoid recruiter-first framing.
- Avoid making "public work page" the hero promise.
- Avoid oversized card grids and abstract feature blocks.
- No hero badge/pill chips that restate the subhead (e.g. a "GitHub
  optional" pill). If it is true and important, the copy or the demo
  carries it.
- No numbered 1-2-3 step lists in the hero. The live work demo shows the
  flow; a step list reads as generic SaaS filler.
- The landing explains the CLI/MCP concept and routes to `/developers`.
  It must not try to be the command reference.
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
- **Artifact-agnostic by default.** The record serves the whole ecosystem
  (founders, operators, designers, researchers, community builders), not
  only coders. Code is one evidence type — GitHub/languages/repos are
  conditional blocks, never the spine. Block labels name *work*, not code
  (`Work timeline`, `Witnessed work`, `Impact`, `Current ask`).
- **Say each fact once.** A count/number lives in exactly one place
  (identity "At a glance"); sections don't restate it. With ≤1 project the
  featured packet *is* the projects section — no echoing grid. The velocity
  graph is gated on a real cadence (≥5 active days) so a sparse page never
  leads with empty squares.
- **Autonomy = arrangement, never a blank canvas.** Owners reorder and
  show/hide blocks and pick a curated theme in-place via the floating
  `OwnerToolbar` "Customize" panel (writes `sectionOrder`/`theme`). The
  block set is fixed and every theme is pre-designed, so the page can't be
  made ugly. New builders get a role-aware default order (see WORK-SPEC §4.3).
- **Curated themes only.** `midnight` (default) · `graphite` · `indigo` —
  all dark-family, brand blue kept identical, no gradients. Applied as
  scoped `[data-profile-theme]` CSS-variable overrides; never a color picker.

### App `/app`

- App screens are work surfaces. Prefer dense, organized information
  over decorative hero layouts.
- **Hub graduates empty → alive.** For a young record (≤5 entries) the hub
  leads with the record-as-object (`RecordHero`) and one clear next step,
  and hides the activity heatmap until a cadence exists (≥5 active days).
  It graduates into the full work console as work accumulates, so the
  post-signup moment goes up, not down.
- Repeat workflows should be fast: add work, improve project, publish,
  request vouch, connect source.
- Settings can expose discovery/privacy complexity, but defaults and
  labels must stay understandable.

### Developers `/developers`

- This is the home for the exhaustive CLI, MCP, and JSON reference. The
  landing and work pages route here; they must not document the command
  surface inline.
- Keep it complete and in sync with what ships: every CLI command, MCP
  tool, prompt, and resource. An out-of-date reference is worse than a
  short one — mirror `apps/cli` usage and `apps/mcp` tools/prompts.
- Use a sticky section rail and grouped reference tables, not marketing
  cards. Mono only for command signatures, tool names, paths, and env
  vars — never for headings.
- Public reads need nothing; owner writes need a token. Make that
  boundary explicit.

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

**The one generative carve-out — `TheField`.** Exactly one surface is
allowed to be generative: `TheField`, the paper-shaders mesh-gradient
behind the hub header. It is sanctioned because it is honest and contained
— it sits behind the header only (`pointer-events-none`, `aria-hidden`),
is edge-masked and low-opacity so content legibility always wins, its
energy is driven by the builder's *real* recent cadence (`intensity`, not
fake motion), and it falls back to a static CSS gradient under
`prefers-reduced-motion` or without WebGL. This is the gradient blocklist's
single exception, parallel to the glass-on-floating-chrome carve-out.
Every other product surface stays flat. Do not add a second generative
surface.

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
- Use ecosystem language carefully: momentum, projects, builders,
  events, validation, opportunity.
- Events are on-ramps. Do not describe Buffalo Projects as an event
  calendar.
- Use "execution layer" in strategic surfaces, not in every product UI
  label.
- Use "work velocity" for the builder-facing product promise.
- Use "startup ecosystem" for company/landing/GTM framing when
  appropriate.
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
