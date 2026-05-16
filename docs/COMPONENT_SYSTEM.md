# Buffalo Component System

Future Buffalo components should adapt to the composer-centered interaction language.

The anchor pattern is the `Composer`: a soft command surface with compact controls, optional model or tool context, attachment affordances, and a clear submit action. New components should feel like they can sit next to that surface without changing visual dialect.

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
- Use soft translucent fills, subtle rings, and low-opacity shadows before heavy borders.
- Keep radii concentric: outer shells are larger than inner controls by the visible padding amount.
- New surfaces should work in light mode first and remain compatible with dark mode tokens.

## Drift To Avoid

- Do not add one-off button systems when `Button` or `ActionButton` can express the need.
- Do not add route-local composer variants; extend `Composer` with slots or props first.
- Do not hardcode model names in generic components.
- Do not add decorative motion that cannot map to interaction state.
- Do not introduce a new card/surface style without naming which primitive it replaces.
