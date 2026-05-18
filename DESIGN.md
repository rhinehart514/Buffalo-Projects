# Buffalo Projects Design Context

Status: active
Register: product
Last updated: 2026-05-18
Canonical implementation: `apps/web/src/styles/globals.css`, `apps/web/tailwind.config.ts`, `apps/web/src/tokens`, `apps/web/src/components/ui-next`

## Design Approach

Buffalo Projects should feel like an evidence workspace: calm, inspectable, and outcome-oriented. The interface exists to make student work easier to trust.

The prior "dark glassmorphism with blue accent" system is no longer the design strategy. Glass, blur, and glow are allowed only as supporting material treatments. The system should lead with project artifacts, evidence hierarchy, provenance, density gaps, and next actions.

## Scene

A student is reviewing work in the evening before sending it to a mentor, recruiter, professor, or program operator. They are anxious about whether the work will be believed. The UI should lower that anxiety by making the next trustworthy action obvious.

## Visual Principles

- Evidence first: screenshots, repos, URLs, milestones, outcomes, and vouches carry the visual weight.
- One screen, one job: every surface should make the next project action obvious.
- Restrained color: tinted neutrals, semantic state colors, and Buffalo blue for focus, selection, and primary action.
- Low decoration: avoid decorative gradients, blobs, glass effects, and generic card grids.
- Density with hierarchy: use compact panels when users are working, but keep the project object legible.
- Trust over theater: show provenance, privacy, approval state, and missing evidence before promotional language.

## Core Components

- `Composer`: primary project intake and command surface.
- `Surface`: panels, rails, menus, and raised proof objects.
- `Button`: ordinary actions and icon controls.
- `ActionButton`: public, onboarding, and high-intent moments.
- `Input` and `Textarea`: structured project editing.
- `EmptyState`, `Skeleton`, and route-level error/loading states.
- `Badge` and `StatusPill`: state, verification, source, and privacy labels.

## UI Quality Bar

A screen is ready only when it has:

- a clear first meaningful action
- a visible project or evidence object when available
- loading, empty, error, disabled, and permission states
- keyboard-visible focus states
- mobile layout without horizontal overflow
- copy that names the user outcome, not internal implementation
- no fake density, fake operator attention, or placeholder feature promises

## Current Priorities

1. Make `/app` own the capture -> compile -> repair -> send loop.
2. Make `/b/[handle]` and `/b/[handle]/[project]` the strictest trust surfaces.
3. Reduce hardcoded route styles in favor of semantic tokens and reusable primitives.
4. Replace decorative glass/gradient moments with artifact-led composition.
5. Keep public, authenticated, and invite-only IA aligned with the canonical route map.

## Implementation Handoff

The next redesign surfaces and acceptance criteria live in `docs/product/UI_UX_REDESIGN_BRIEF.md`.

Intentional drift-check exceptions live in `docs/DESIGN_SYSTEM_DRIFT.md`.
