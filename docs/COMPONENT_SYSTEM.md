# Buffalo Credibility Workflow System

Future Buffalo primitives should start from credibility workflow behavior, not visual component inventory.

The anchor pattern is the proof workspace: one bounded project object, evidence-aware capture, dense operational rows, a persistent readiness rail, and inspection drawers that do not break workflow continuity. New components should feel like they can sit inside that shell without changing visual dialect, but they should not default to decorative glass or card-heavy layouts.

## Primitive Hierarchy

Buffalo should build primitives in this order:

1. Trust primitives: readiness, visibility, verification, freshness, sendability.
2. Workflow primitives: capture, review, repair, approve, publish, send, learn.
3. Object primitives: project, evidence, source, signal, reviewer question, vouch.
4. Structural primitives: shell, region, rail, row, drawer, queue.
5. Interaction primitives: button, input, menu, switch, segmented control.
6. Visual primitives: badge, divider, surface, radius, shadow.

Visual primitives are the bottom of the system. They support the credibility workflow; they do not define it.

## Core Primitives

- `WorkspaceShell`: the operating frame for capture, rows, rails, and inspection.
- `WorkspaceRegion`: central focus area for one project, queue, source set, or send path.
- `InspectionDrawer`: OpenAI-style inspect-without-navigation-loss behavior for evidence, sources, trust gaps, and reviewer notes.
- `Rail`: persistent context for readiness, privacy, trust gaps, and next actions.
- `Composer`: evidence-aware capture for notes, repos, screenshots, voice logs, metrics, reviewer questions, and send drafting.
- `Row`: dense operational units for evidence, sources, signals, review queues, and project lists.
- `Card`: one bounded object only: project, evidence object, warning, note, voice log, send goal, reviewer question, operator review item.
- `Badge` and `StatusPill`: verification, visibility, freshness, readiness, sendability, and permission labels.
- `Button`, `Input`, `Textarea`, `Switch`, and menus: standard controls for explicit commands and settings.

## Component Rules

- Prefer controlled APIs: `value`, `onValueChange`, `selectedId`, `onSelect`, `disabled`, and `isLoading`.
- Prefer slots over hardcoded layout: `leadingControls`, `trailingControls`, `actions`, `icon`, `footer`, and `description`.
- Small actions should be icon-first with accessible labels.
- Dense lists should use rows before cards.
- Inspection should use drawers before route jumps or dialogs.
- Rails should appear only when they change readiness, trust, privacy, or the next action.
- Modals are reserved for destructive, blocking, or permission-sensitive actions.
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
- Do not treat proof, evidence, readiness, reviewer, or sendability patterns as ordinary dashboard widgets.
