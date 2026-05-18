# Buffalo Component System

Future Buffalo components should adapt to the composer-centered interaction language and the evidence-workspace design approach.

The anchor pattern is the `Composer`: a command surface with compact controls, optional model or tool context, attachment affordances, and a clear submit action. New components should feel like they can sit next to that surface without changing visual dialect, but they should not default to decorative glass or card-heavy layouts.

## Core Primitives

- `Composer`: signature AI command input for coaching, logging, importing, search, and drafting.
- `ActionButton`: expressive call to action for public, onboarding, and high-intent workspace moments.
- `IconGrid`: capability, template, tool, model, or integration selection.
- `Button`: ordinary commands and icon controls.
- `Surface`: soft shell for panels, menus, composer containers, and compact workspace groups.
- `Card` and `Row`: repeated content at different densities.
- `Badge` and `StatusPill`: state, verification, model, and project labels.

## Component Rules

- Prefer controlled APIs: `value`, `onValueChange`, `selectedId`, `onSelect`, `disabled`, and `isLoading`.
- Prefer slots over hardcoded layout: `leadingControls`, `trailingControls`, `actions`, `icon`, `footer`, and `description`.
- Small actions should be icon-first with accessible labels.
- Motion should be quick, interruptible, and meaningful: hover, press, enter, selection, submit.
- Press feedback uses `scale: 0.96` unless the component is static.
- Use semantic surfaces, subtle rings, and low-opacity shadows before heavy borders.
- Keep radii concentric: outer shells are larger than inner controls by the visible padding amount.
- New surfaces should be token-driven and theme-compatible. Do not assume either light mode or dark mode is the product strategy.

## Redesign Showcase

Use `/design-system` as the working showcase for the full Apple/ChatGPT-inspired Buffalo interface direction. The page should stay ahead of route migration and include:

- foundations: color roles, type posture, rhythm, borders, radius, and motion intent
- atoms: buttons, icon controls, fields, labels, badges, and state indicators
- components: composer-adjacent panels, evidence objects, project cards, coach notes, and rows
- states: empty, loading, warning, private, disabled, selected, error, permission, and long-content examples
- surfaces: representative authenticated workspace, public profile, public project, and operator review previews

The showcase is not a marketing page. It is the command center for refining the system before route-specific styles are replaced.

## Drift To Avoid

- Do not add one-off button systems when `Button` or `ActionButton` can express the need.
- Do not add route-local composer variants; extend `Composer` with slots or props first.
- Do not hardcode model names in generic components.
- Do not add decorative motion that cannot map to interaction state.
- Do not introduce a new card/surface style without naming which primitive it replaces.
- Do not use blur, glow, or glass as the main proof of polish.
