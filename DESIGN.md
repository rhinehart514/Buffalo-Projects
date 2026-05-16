# Buffalo Projects Design System

Status: active  
Last updated: 2026-05-16  
Canonical implementation: `src/styles/globals.css`, `tailwind.config.ts`, `src/tokens`, `src/components/ui-next`

## Product Design Thesis

Buffalo Projects should feel like a project command surface, not a resume builder and not a generic SaaS dashboard.

The visual system exists to make student work inspectable:

```text
Drop a project -> make it dense -> publish -> send -> improve from signals
```

Every screen should help the user understand one of:

- what project changed
- what evidence exists
- what is missing before sending
- where the project can be used
- what signal came back

## Canonical Theme

The canonical product theme is dark glassmorphism with restrained Buffalo blue.

| Role           | Token                                           | Value                            |
| -------------- | ----------------------------------------------- | -------------------------------- |
| App background | `--background`                                  | near-black `#0A0D14` family      |
| Primary text   | `--foreground`                                  | `#EAEDF3` family                 |
| Secondary text | `--foreground-secondary`                        | `#8B8FA5` family                 |
| Glass fill     | `--glass-fill`                                  | translucent white on dark        |
| Raised glass   | `--glass-fill-elevated` / `--glass-fill-strong` | stronger translucent white       |
| Glass border   | `--glass-border`                                | subtle white border              |
| Primary accent | `--primary` / Buffalo blue                      | `#3B82F6` family                 |
| Success        | `--success`                                     | witnessed/ready/healthy states   |
| Warning        | `--warning`                                     | missing or stale evidence states |
| Error          | `--destructive`                                 | destructive or failed states     |

Do not reintroduce the old light editorial system as the default product theme. Light surfaces can exist only as explicit content artifacts, embedded previews, or isolated marketing experiments.

## Type And Layout

- Use Geist Sans for product UI and Geist Mono only for code, URLs, IDs, or technical metadata.
- Use large display type only on true public hero sections.
- Use compact, scannable headings inside app panels and project workspaces.
- Keep letter spacing normal except short uppercase labels.
- Keep authenticated pages constrained by `PageShell`; do not hand-roll page gutters unless the screen needs a special layout.
- Keep mobile layouts single-column first; the sidebar dock must never force horizontal overflow.

## Surface Model

Default reusable surfaces:

- `Surface` for app panels, rails, and raised proof objects.
- `Button` for ordinary actions and icon controls.
- `Composer` for project intake or AI-style command input.
- `Input` / `Textarea` for form controls.
- `EmptyState`, `Skeleton`, and route-level `loading.tsx` / `error.tsx` for state coverage.

Surface rules:

- Use glass fills and glass borders before custom hex colors.
- Use Buffalo blue as an accent, focus, selected state, and low-opacity active background. Avoid large saturated blue fills.
- Avoid nested cards. Repeated cards are fine for repeated objects; page sections should not become cards inside cards.
- Avoid decorative gradients and blobs unless they communicate product state. Product artifacts, evidence previews, timelines, and path diagrams should carry the visual weight.

## Canonical IA

Public:

```text
/
/example
/how-it-works
/cohorts
/opportunities
/opportunities/[id]
/b/[handle]
/b/[handle]/[project]
/vouch/[token]
/invite/[token]
/signin
/signup
/join
/legal/privacy
/legal/terms
```

Authenticated:

```text
/app                       Now command surface
/app/projects              Project objects
/app/projects/new          Add/import project
/app/projects/[projectId]  Project workshop
/app/projects/[projectId]/[section]
/app/sources               Evidence/work sources
/app/use                   Send, vouch, package, route
/app/signals               Views, clicks, vouches, feedback
/app/settings              Account, identity, privacy, notifications
```

Removed authenticated routes such as dashboard, log, profile, integrations, analytics, opportunities, and cohort must redirect into the canonical `/app` spaces. They should not be rebuilt as standalone app pages.

## Design Quality Bar

A screen is ready only when it has:

- a clear first meaningful action
- a visible project/evidence object when available
- loading, empty, error, disabled, and permission states
- keyboard-visible focus states
- mobile layout without horizontal overflow
- copy that names the user outcome, not internal implementation
- no fake network density, fake operator attention, or placeholder feature promises

## Current Design Priorities

1. Make `/app` visually own the capture -> compile -> repair -> send loop.
2. Make `/b/[handle]` and `/b/[handle]/[project]` the strictest trust surfaces: evidence hierarchy, provenance, privacy, and next action.
3. Collapse hardcoded hex colors in active app panels into semantic glass tokens.
4. Keep public pages artifact-led instead of repeating generic value-prop card grids.
5. Keep launch routing and docs aligned so removed stubs do not reappear.
