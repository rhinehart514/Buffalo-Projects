# Buffalo Projects interface

| Status                | Scope                             | Authority                                                            |
| --------------------- | --------------------------------- | -------------------------------------------------------------------- |
| Descriptive reference | Current repository implementation | None; rendered product behavior and source code remain authoritative |

This document describes the interface currently present in the Buffalo Projects repository. It contains no product or implementation instructions.

## Identity

Buffalo Projects uses the original rocket silhouette as its company mark. The canonical artwork is [`apps/web/public/brand/buffalo-projects-rocket.svg`](apps/web/public/brand/buffalo-projects-rocket.svg), rendered through [`BuffaloProjectsMark.tsx`](apps/web/src/components/public/BuffaloProjectsMark.tsx).

The interface combines a warm public register with a dark authenticated register. Both registers share the rocket, clear blue interaction signals, General Sans typography, focus behavior, and the Settle motion vocabulary.

## Visual registers

### Public

| Role            | Current value |
| --------------- | ------------- |
| Field           | `#f5f4ef`     |
| Secondary field | `#eeeee8`     |
| Surface         | `#fbfaf6`     |
| Raised surface  | `#ffffff`     |
| Hover surface   | `#f2f1eb`     |
| Pressed surface | `#e9e8e1`     |
| Orientation     | `#dcecf2`     |
| Text            | `#102a36`     |
| Muted text      | `#536872`     |
| Active signal   | `#2196f3`     |
| Selected signal | `#42a5f5`     |
| Signal ink      | `#0d47a1`     |

### Authenticated workspace

| Role            | Current value |
| --------------- | ------------- |
| Field           | `#0e1929`     |
| Secondary field | `#15283c`     |
| Surface         | `#111f31`     |
| Raised surface  | `#18283a`     |
| Text            | `#f1f5f6`     |
| Muted text      | `#aab8c5`     |
| Active signal   | `#2196f3`     |
| Selected signal | `#64b5f6`     |

The active CSS roles live in [`buffalo-foundation.css`](apps/web/src/styles/buffalo-foundation.css). Primitive sources live under [`apps/web/src/tokens/source`](apps/web/src/tokens/source), with generated outputs under [`apps/web/src/tokens/generated`](apps/web/src/tokens/generated).

## Typography

General Sans currently fills display, interface, reading, and data roles. The active role variables are:

- `--bp-type-display`
- `--bp-type-interface`
- `--bp-type-data`

Display compositions use tight line height and negative tracking at large sizes. Interface and reading text use calmer proportions. Metadata appears as smaller, quieter text close to the fact it qualifies.

## Geometry

The public foundation exposes four radius roles:

| Role      | Value      | Visible use                                  |
| --------- | ---------- | -------------------------------------------- |
| Control   | `0.625rem` | Buttons, fields, compact interactive objects |
| Selection | `999px`    | Filters, toggles, compact selected states    |
| Frame     | `0.75rem`  | Inspectable objects and working frames       |
| Overlay   | `0.875rem` | Popovers, sheets, and temporary layers       |

The repository also contains older Tailwind radius aliases used by inherited workspace components.

## Material and depth

The implemented material stack contains field, secondary field, surface, raised surface, hover surface, pressed surface, translucent surface, and inverse workspace surfaces. The public register keeps its winter-blue orientation role separate from ordinary neutral component surfaces.

Shared shadows currently include:

| Token                  | Current role in the interface            |
| ---------------------- | ---------------------------------------- |
| `--bp-shadow-control`  | Compact interactive separation           |
| `--bp-shadow-hover`    | Pointer response on lift-capable objects |
| `--bp-shadow-floating` | Inspectors and floating working objects  |
| `--bp-shadow-overlay`  | Popovers, dialogs, and temporary layers  |
| `--bp-shadow-signal`   | Active Buffalo Projects actions          |
| `--bp-shadow-focus`    | Focus reinforcement                      |

Translucent materials appear in navigation, map controls, inspectors, popovers, and other layers positioned over meaningful content. Reduced-transparency media handling replaces those materials with opaque surfaces.

## Motion

The interface calls its motion vocabulary Settle. Its timing roles are:

| Intent | Duration | Current expression                      |
| ------ | -------- | --------------------------------------- |
| Micro  | `150ms`  | Press, focus, hover, compact feedback   |
| Exit   | `200ms`  | Dismissal and removal                   |
| Move   | `300ms`  | Selection, reflow, and repositioning    |
| Enter  | `320ms`  | Content arrival                         |
| Settle | `420ms`  | Deliberate arrival and value resolution |

The TypeScript motion definitions live in [`animations.ts`](apps/web/src/lib/animations.ts). [`MotionProvider.tsx`](apps/web/src/components/motion/MotionProvider.tsx) supplies Motion's reduced-motion policy and lazy feature bundle. CSS media rules set shared motion durations to zero under reduced-motion preferences.

## Component layers

The current component system has four visible layers.

| Layer       | Location                                                            | Contents                                                                                    |
| ----------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Behavior    | [`src/components/ui`](apps/web/src/components/ui)                   | Buttons, fields, selection controls, dialogs, menus, sheets, feedback, and accessible state |
| Composition | [`src/components/composition`](apps/web/src/components/composition) | Stable spatial relationships between regions                                                |
| Product     | Feature modules and route-local components                          | Domain content, complete interactions, and route-specific hierarchy                         |
| Shell       | Route-group layouts                                                 | Navigation, providers, persistent chrome, and viewport behavior                             |

Base UI supplies headless interaction behavior. Motion supplies presence, layout, and feedback transitions. Phosphor supplies the general icon set. Shared wrappers expose Buffalo-owned component contracts and stable `data-slot` attributes.

### Behavior primitives

The current shared export surface includes:

- actions: `Button`, `ButtonLink`
- fields: `Field`, `Input`, `Select`, `Textarea`, `Checkbox`, `Switch`
- selection: `ToggleChip`, `FilterToggle`, `RadioChoiceCard`, `CheckboxChoiceCard`
- surfaces: `Surface`, `Card`, `MaterialLayer`, `Display`
- context: `Popover`, `Dialog`, `DropdownMenu`
- status: `Alert`, `Badge`, `StatusGlyph`, `EmptyState`, `Skeleton`, `Toaster`

### Composition primitives

[`SystemComposition.tsx`](apps/web/src/components/composition/SystemComposition.tsx) contains:

| Primitive   | Implemented relationship                        |
| ----------- | ----------------------------------------------- |
| `Field`     | Primary spatial region                          |
| `Rail`      | Adjacent navigation or result region            |
| `Frame`     | Bounded composition region                      |
| `Viewport`  | Responsive working window and container context |
| `Inspector` | Context associated with a selected object       |
| `Inset`     | Readable measure inside a larger region         |

[`Bento.tsx`](apps/web/src/components/composition/Bento.tsx) contains a responsive tile relationship for inspectable content objects. Its rows remain content-driven and its variants describe span, height, tone, padding, and interaction.

## Surface families

| Family         | Routes                                                        | Current composition                                                                              |
| -------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Map            | `/`, `/jobs`, `/events`                                       | Full viewport with synchronized result rail, geographic canvas, filters, and attached inspection |
| Reading        | `/about`, `/open-cohort`, guides, reports, methodology, legal | Warm editorial field with public navigation and restrained footer                                |
| Detail         | `/jobs/[jobId]`, `/events/[eventId]`                          | Focused source-attributed record                                                                 |
| Authentication | `/signin`, `/signup`, `/join`                                 | Focused identity handoff                                                                         |
| Your work      | `/app/*`                                                      | Dark operational register with persistent workspace navigation                                   |

The Map uses a route-specific spatial topology. Reading pages use editorial grids and measured prose. Authentication uses a narrow focus composition. Your work retains its own dark shell. Mobile styles change region order and disclosure patterns across these families.

Full-document navigation is immediate. App Router and component transitions retain their owned motion; native cross-document transitions are disabled because they can prevent streamed page content from replacing its loading state.

## Pages around the Map

Public directories, detail pages, and reading pages share the 56px public navigation through `PublicShellNav`. Utility pages use its sticky mode; the Map retains its existing full-viewport frame and controls. `PublicReading.module.css` owns the shared heading, introduction, and responsive header layout for About, guides, methodology, and reports.

Organization directory rows attach published Job/Event counts and observed location information to the organization. Identity uncertainty remains visible when contested. Space and Organization pages use related spacing and typography while retaining their distinct information. Job/Event details omit an empty media region when no source image exists, and place the next-action section before the facts on narrow screens.

Management uses the shared navigation in the workspace palette, with links back to discovery. Embedded Organization and Space previews respond to their container width. Private pages retain their existing register. Shared page headings and fields carry the same type and control treatment; settings and operator information sections use open separation rather than nested containers. Authentication uses the same quiet navigation geometry with a focused form.

Personal identity has a dedicated `/app/profile` editor, reusing the existing saved-profile and visibility controls. Public navigation groups personal destinations under “You”; the Map menu and private workspace also link to Your profile. No People directory is included.

## State representation

Shared and product components currently represent default, loading, empty, error, degraded, disabled, permission-limited, selected, success, and recovery states.

Loading specimens preserve the approximate geometry of their resolved content. Selection combines color with edges, position, expansion, or written state. Error and recovery surfaces retain relevant context and expose a next action. Source, freshness, precision, and authority appear beside the records they qualify in the Map and related public surfaces.

## Repository evidence

| Subject                  | Source                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Active public CSS roles  | [`apps/web/src/styles/buffalo-foundation.css`](apps/web/src/styles/buffalo-foundation.css)                               |
| Generated token sources  | [`apps/web/src/tokens/source`](apps/web/src/tokens/source)                                                               |
| Shared control exports   | [`apps/web/src/components/ui/index.ts`](apps/web/src/components/ui/index.ts)                                             |
| Spatial primitives       | [`apps/web/src/components/composition/SystemComposition.tsx`](apps/web/src/components/composition/SystemComposition.tsx) |
| Motion vocabulary        | [`apps/web/src/lib/animations.ts`](apps/web/src/lib/animations.ts)                                                       |
| Structural ownership map | [`docs/design/README.md`](docs/design/README.md)                                                                         |

The repository contains transitional component APIs and route-local styles alongside the shared foundation. The UI drift audit records and checks movement across those boundaries.
