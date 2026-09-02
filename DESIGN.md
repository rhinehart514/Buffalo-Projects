---
version: alpha
name: Buffalo Projects
description: The shared interface contract for Buffalo Projects product surfaces.
colors:
  primary: "#2196f3"
  field: "#f5f4ef"
  field-secondary: "#dcecf2"
  surface: "#fbfaf6"
  surface-raised: "#ffffff"
  text: "#102a36"
  text-muted: "#536872"
  blue: "#2196f3"
  signal-selected: "#42a5f5"
  signal-ink: "#0d47a1"
  signal-surface: "#dcecf2"
  focus: "#2196f3"
  success: "#187255"
  warning: "#9b5d13"
  destructive: "#a33737"
  on-signal: "#102a36"
  map-event: "#d9553d"
typography:
  display:
    fontFamily: General Sans, sans-serif
    lineHeight: 0.98
  interface:
    fontFamily: General Sans, sans-serif
  data:
    fontFamily: General Sans, sans-serif
  title:
    fontFamily: General Sans, sans-serif
    fontSize: 1.0625rem
  body:
    fontFamily: General Sans, sans-serif
    fontSize: 0.875rem
    lineHeight: 1.55
  label:
    fontFamily: General Sans, sans-serif
    fontSize: 0.75rem
  caption:
    fontFamily: General Sans, sans-serif
    fontSize: 0.6875rem
rounded:
  control: 0.625rem
  selection: 999px
  frame: 0.75rem
  overlay: 0.875rem
spacing:
  "1": 0.25rem
  "2": 0.5rem
  "3": 0.75rem
  "4": 1rem
  "5": 1.5rem
  "6": 2rem
  "7": 3rem
omitted:
  - section: components
    reason: Shared component behavior is normative, but the current DESIGN.md component-token schema cannot represent its state and accessibility contracts without inventing a second token system.
---

## Overview

Buffalo Projects should feel like unusually capable technology getting out of the way of real work. Its interfaces are open, exact, and grounded in Buffalo. Content feels almost undesigned; interaction feels exceptionally designed.

Make the useful object, decision, or action the center of gravity. Reveal supporting controls and explanation where they become relevant. A person should leave with something real understood, decided, prepared, or completed.

## Colors

Use the warm field as the default public canvas and deep ink for hierarchy. Raised paper belongs to temporary or meaningfully elevated surfaces; winter sky provides spatial orientation and quiet secondary fields.

Clear Buffalo blue identifies action, focus, selection, connection, and live activity. Lake Ice is the light-blue material for active and selected control surfaces, with deep blue retained as their ink, edge, or indicator. Do not use either as a generic brand wash. Keep selection legible through structure, position, expansion, or written state rather than color alone. Preserve distinct warning, destructive, success, and source-owned meanings.

Event coral distinguishes verified external Events. It is not a second general-purpose accent.

## Themes

The public light material is the default represented in frontmatter. The authenticated workspace retains a dark operational field while sharing the clear-blue signal, focus behavior, geometry, and motion language.

| Role            | Workspace value |
| --------------- | --------------- |
| field           | `#0e1929`       |
| field-secondary | `#15283c`       |
| surface         | `#111f31`       |
| surface-raised  | `#18283a`       |
| text            | `#f1f5f6`       |
| text-muted      | `#aab8c5`       |
| blue            | `#2196f3`       |
| signal-selected | `#64b5f6`       |
| signal-ink      | `#64b5f6`       |
| signal-surface  | `#15283c`       |
| focus           | `#2196f3`       |
| success         | `#7bd3b1`       |
| warning         | `#efbd73`       |
| destructive     | `#f19b9b`       |
| on-signal       | `#ffffff`       |

## Typography

General Sans is the sole family for display emphasis, interface and reading text, and data/code roles while the system completes migration. Keep the named data role so a genuinely fixed-width face can be introduced later without changing component contracts. General Sans is served through Fontshare's official API under the ITF Free Font License; do not self-host or redistribute its files without written consent.

Establish hierarchy with typography before color or containment. Headings state the useful idea rather than announcing a section template. Keep metadata exact, readable, and close to the fact it qualifies. Do not use monospace, uppercase labels, or technical annotation as atmosphere. Do not let display type push the work below the fold.

## Layout

Design the whole surface before its components. Establish the person's immediate purpose, the dominant useful object, the attention path, and the evidence or controls needed at each moment. Decide the narrow-screen composition before adding visual finish.

Use open fields, alignment, spacing, and type hierarchy before containers. Add a boundary only for an independent object, interaction, selection, or change of context.

Consequential editorial surfaces may opt into the shared fluid roles `--bp-layout-gutter`, `--bp-layout-section`, `--bp-layout-gap`, `--bp-measure-statement`, and `--bp-size-statement`. Use them to create one large spatial argument, one dominant useful object, and an attached evidence path. They are not a universal page template. Actual grid relationships stay with the route, and spatial surfaces such as the Map retain their own topology.

Shared frames and working viewports establish named container-query contexts. Prefer container queries when a renderer must respond to its allocated region; reserve viewport breakpoints for changes in the route shell. Use subgrid only when repeated facts, evidence, or ledger rows genuinely share alignment.

Route families own the composition their work requires. The Map joins results, geography, filters, and inspection in a spatial surface. Reading pages use calm editorial fields. Authentication is a focused handoff. `Your work` prioritizes what changed and the strongest current move. Shared identity does not require a universal shell.

Treat mobile as a different composition, not compressed desktop geometry. Preserve the useful object and strongest action first. Move secondary regions into sheets, progressive sections, or later reading order. Keep source, permission, and recovery information attached to what it qualifies. Never rely on hover disclosure, and keep the complete list usable when a spatial canvas is unavailable.

## Elevation & Depth

Use the field or a quiet primary surface for resting content. Give inspectable surfaces a hairline and restrained shadow only when that clarifies interaction. Reserve stronger depth for temporary layers, meaningful overlap, or direct manipulation. Use translucency only when a temporary layer crosses meaningful content.

Motion communicates arrival, attachment, selection, expansion, reordering, or recovery, then settles. Begin direct feedback immediately, make exits faster than entrances, and keep reversible transitions interruptible. Reduced-motion and reduced-transparency modes must preserve the same state and capability.

## Shapes

Use circles for one conventional icon action. Use capsules for compact actions, visible selections, removable filters, and small related mode groups. Use soft rectangles for fields, result rows, buttons, and other interactive objects carrying information. Use planes or sheets for temporary contextual environments. Leave ordinary content, headings, metadata, and sequences on an open field.

Nested radii tighten as elements become smaller and more interactive. Do not make every component resemble the rocket; carry the mark into the system through color, precision, direction, and motion.

## Components

Shared behavior primitives own semantics, keyboard behavior, focus, loading, disabled state, reusable geometry, and token consumption. Route and feature code own product meaning and composition. Reuse the narrowest primitive that already owns the required behavior.

An authored product component can be a complete interaction—a focused identity handoff, discovery field with attached inspection, evidence-qualified action, or permission recovery sequence. Develop these compositions from the real journey and its desktop-to-narrow topology, then extract only the behavior or anatomy that proves reusable. Do not promote every authored composition into the shared `ui` boundary.

Use primary actions for the strongest current action, secondary and outline actions for alternatives, ghost actions for low-emphasis local work, destructive styling only for destructive actions, and link styling for navigation that behaves as a link. Loading must preserve the action's context and prevent duplicate submission. A disabled control must not be the only explanation for unavailable work.

Keep labels visible after placeholder text disappears. Associate descriptions and errors programmatically with their controls. Show selection through structure or material as well as color. Icon-only controls require accessible names.

Prefer rows or open sequences when an item does not need independent containment. A card earns its boundary through identity, state, action, or independent movement. Chips represent selections or removable filters, not decorative metadata. Keep provenance, freshness, categories, and ordinary status inline unless interaction requires containment.

Loading, empty, error, degraded, disabled, permission-limited, selected, uncertain, success, and recovery states belong to component anatomy from the start. Errors state the immediate fact, retain useful context, and offer one clear recovery. Permission limits explain what is unavailable and who controls it. Meaning must never depend on color, animation, hover, or a map alone.

## Do's and Don'ts

- Do begin with what someone is trying to move forward and offer one strongest legitimate next action.
- Do keep source, freshness, uncertainty, permission, and outside authority close to what they qualify.
- Do distinguish what Buffalo Projects observed, inferred, recommended, prepared, attempted, and verified.
- Do preserve public discovery and saving without an account wherever identity is unnecessary.
- Do use the canonical rocket to identify Buffalo Projects and as the way back to it; preserve its silhouette and keep source-owned identity separate.
- Do inspect real journeys at desktop and narrow widths, including consequential states, before calling user-facing work complete.
- Don't default to centered SaaS heroes, eyebrow pills, two-CTA openers, dashboards, feature grids, interchangeable cards, or generic bento walls.
- Don't use gradients, purple AI styling, giant blurred shapes, or dark mode as a premium signal.
- Don't use decorative technical annotation, fake metrics, fake organizations, invented local imagery, unrelated pill clusters, or indiscriminate glass and shadow.
- Don't expose chat transcripts, agent personas, or architecture as product chrome.
- Don't present accounts, profiles, or membership as the company pitch.
- Don't imply that registration is attendance, preparation is submission, or availability is an outcome.
