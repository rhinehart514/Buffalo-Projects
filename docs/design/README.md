# How the Buffalo Projects interface is structured

Buffalo Projects uses one visual foundation across several surface types. Each surface owns the layout needed for its job. The Map, Open Cohort, public reading pages, authentication, and inherited workspace should not collapse into one universal shell.

## Structure at a glance

The interface is built in six layers:

1. **Identity**: the canonical rocket artwork in `apps/web/public/brand/buffalo-projects-rocket.svg` and its reusable rendering component in `apps/web/src/components/public/BuffaloProjectsMark.tsx`
2. **Tokens**: generated primitive scales, semantic application roles, and the Buffalo public foundation
3. **Behavior primitives**: buttons, inputs, dialogs, sheets, toggles, and other accessible controls in `apps/web/src/components/ui`
4. **Composition primitives**: `Field`, `Rail`, `Frame`, `Viewport`, `Inspector`, and `Inset` for stable spatial relationships
5. **Surface shells**: route-group layouts that own navigation, providers, viewport behavior, and persistent chrome
6. **Route compositions**: the Map, Open Cohort, guides, methodology, detail pages, and authenticated Project views

Lower layers should remain stable while route compositions change. A new page should reuse the narrowest layer that already owns its need.

## Surface shells

The route groups deliberately use different shells:

| Surface                 | Routes                                                        | Shell and behavior                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public Map              | `/`, `/jobs`, and `/events`                                   | Three separate pages in the `(map)` route group, each with its own URL, metadata, and default layer state, sharing one full-viewport spatial experience |
| Public reading          | `/about`, `/open-cohort`, guides, reports, methodology, legal | Fixed public navigation, restrained footer, warm reading field, and route-owned editorial composition                                                   |
| Public detail           | `/jobs/[jobId]` and `/events/[eventId]`                       | Separate, indexable routes with utility navigation and focused source-attributed detail without adding a second product identity                        |
| Authentication          | `/signin`, `/signup`, `/join`                                 | Focused account handoff with Buffalo Projects identity and no public-product dashboard chrome                                                           |
| Authenticated workspace | `/app/*`                                                      | Inherited dark workspace register with its own persistent `WorkspaceShell`                                                                              |
| Internal design lab     | `/design/*`                                                   | Non-indexed journey, state, and component proof surface. It can test behavior and directions but cannot establish public product truth                  |

The Map front door and its `/jobs` and `/events` pages live in the dedicated `(map)` route group, so reading-page and utility navigation are never rendered around the spatial shell. Each page keeps its own URL, metadata, and default layer state while opening the same Map model. Focused Job and Event details stay in `(utilities)`.

## Current interaction prototype

The standalone Project Field Start surface was retired after implementation because it created the wrong front door. `/field` redirects to the public Map. Its bounded compiler and Brief contracts remain capability work rather than a promoted destination.

## Token ownership

Token ownership follows this order:

- `apps/web/src/tokens/source/*.tokens.json` contains generated primitive sources
- `apps/web/scripts/build-tokens.mjs` creates generated outputs
- `apps/web/src/tokens/semantic` maps primitives to application meaning
- `apps/web/src/styles/buffalo-foundation.css` defines the active `--bp-*` public roles, responsive map geometry, reduced-transparency behavior, and reduced-motion behavior
- Route and component styles consume semantic roles instead of creating new palette systems

Do not edit generated token outputs by hand. Add a role only when several components share the same meaning. A one-page value does not automatically deserve a global token.

## Component ownership

Accessible controls live in `apps/web/src/components/ui`. They own interaction, state, focus, keyboard behavior, and reusable control geometry.

Spatial composition lives in `apps/web/src/components/composition`. These primitives own relationships between regions, not decoration or product meaning. `Field` is not a generic page wrapper, `Rail` is not a universal sidebar, and `Inspector` is not a general card.

`Frame` and `Viewport` expose named container-query contexts so authored renderers can change topology according to the space they actually receive. `Inset` supplies a deliberate readable measure inside a larger field. The shared fluid layout roles provide opt-in editorial rhythm; route code still owns the grid, attention path, and narrow-screen order. Do not turn those roles into a universal `EditorialFrame` or apply them to the Map's spatial geometry.

Public identity and shared public chrome live in `apps/web/src/components/public`. Route groups decide whether those components appear. Feature modules own their domain-specific composition, data, and state.

## Current design rules

- Warm eggshell is the public field; near-black ink carries hierarchy
- Buffalo cobalt belongs to the rocket, interaction, focus, selection, connection, and live activity
- Coral can distinguish verified external Events without becoming a second brand color
- Pills belong to search, filters, compact selections, status, and primary continuation actions
- Structural regions remain square or lightly rounded
- Glass appears only when a temporary layer crosses meaningful content
- The Map stays useful through its synchronized list when WebGL or AI interpretation is unavailable
- Mobile changes the composition instead of compressing the desktop arrangement
- Generated images and boards can guide crop, tone, and hierarchy, but they cannot prove a real listing, venue, Session, or outcome

Clash Display is the restrained display face; Geist Sans is the interface and reading face; Geist Mono is reserved for machine data and code. The checked-in `apps/web/app/fonts/ClashDisplay-Variable.woff2` is recorded under the Fontshare Free Font License for personal and commercial use. Geist is distributed under the SIL Open Font License 1.1.

## What remains transitional

The public foundation is active across shared navigation, the utility shell, public detail pages, and Open Cohort. Route-local layout utilities remain appropriate; raw shared palette values should not return where a semantic `--bp-*` role already owns the meaning.

The authenticated workspace keeps its dark evidence register, but now inherits the same rocket identity, Buffalo cobalt signal, focus behavior, and precise Settle hover motion as the public product. It does not copy the public Map's warm field or spatial composition. The internal design lab leads with the Find, Inspect, Return, and Recover journeys and keeps the full component inventory as a secondary reference. It also contains rejected and exploratory directions; keep their status explicit.

## Sources of truth

Use these sources in order:

1. Rendered behavior in the real journey
2. Authored tokens, components, and route layouts
3. `context/TASTE.md` for project-specific judgment that implementation cannot establish
4. This document for structural ownership
5. Dated studies and generated boards for bounded reference

If a study conflicts with the product, archive the study's claim. Do not change production to preserve an old board.
