# How the Buffalo Projects interface is structured

The accepted next-release scope and working design standard are in [next-release.md](next-release.md). It distinguishes intended direction from current implementation and keeps release publication separate from local work.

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

The Map front door and its `/jobs` and `/events` pages live in the dedicated `(map)` route group, so reading-page and utility navigation are never rendered around the spatial shell. Each page keeps its own URL, metadata, and default layer state while opening the same Map model. Focused Job and Event details stay in `(utilities)`.

## Current interaction prototype

The standalone Project Field Start surface was retired after implementation because it created the wrong front door. `/field` redirects to the public Map. Its bounded compiler and Brief contracts remain capability work rather than a promoted destination.

The [Organization, Space, and Profile interface study](organization-space-profile-interface-study-2026-09-03.md) compares a public living record, a Map-attached network lens, and a private publishing desk. Its interactive proof lives at `/design/network-launch`. The study remains dated evidence; it does not make the routes, ownership states, or operating claims public truth.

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

Base UI is the single headless behavior foundation for those controls. Shared wrappers adapt its composable `render` API into Buffalo-owned component contracts; route code should not import Base UI directly or introduce a second primitive library. Motion supplies purposeful layout, presence, and feedback transitions through the shared motion providers, with the user's reduced-motion preference enforced globally. Phosphor is the sole general icon family and is exposed through the narrow `apps/web/src/icons` surface. React Aria may be added through `src/components/ui` for a specific complex widget—such as an internationalized calendar or accessible collection—only when Base UI and native semantics do not own that behavior; it is not a parallel component foundation.

Spatial composition lives in `apps/web/src/components/composition`. These primitives own relationships between regions, not decoration or product meaning. `Field` is not a generic page wrapper, `Rail` is not a universal sidebar, and `Inspector` is not a general card.

The spatial `composition/Field` and the form-control `ui/Field` deliberately live in separate modules: the former owns a page region, while the latter owns accessible label, description, validation, and control relationships. Import them directly so their role remains visible at the callsite.

`Frame` and `Viewport` expose named container-query contexts so authored renderers can change topology according to the space they actually receive. `Inset` supplies a deliberate readable measure inside a larger field. The shared fluid layout roles provide opt-in editorial rhythm; route code still owns the grid, attention path, and narrow-screen order. Do not turn those roles into a universal `EditorialFrame` or apply them to the Map's spatial geometry.

Public identity and shared public chrome live in `apps/web/src/components/public`. Route groups decide whether those components appear. Feature modules own their domain-specific composition, data, and state.

## Component workshop

React Cosmos renders the owned design system against the same generated
tokens, global styles, Buffalo foundation, path aliases, and React runtime as
the web product. Run `pnpm design-system` from the repository root for the
interactive workshop, or `pnpm design-system:export` to prove its static build.
Fixtures live in `apps/web/src/cosmos`; they may compose production primitives
for inspection but do not own product behavior or introduce a parallel design
system.

## Enforced layered component system

Buffalo uses shadcn as an owned source workflow, not as the product's visual identity and not as a runtime dependency. The dependency direction is:

1. Base UI supplies behavior.
2. `src/components/ui` owns accessible Buffalo primitives and their stable `data-slot` hooks.
3. `src/components/composition` owns reusable spatial relationships.
4. Feature and route modules own Buffalo product meaning, copy, data, and complete interactions.

Custom code belongs at the highest layer that owns its meaning:

| Location                                   | Owns                                                                                                                 | Must not own                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `src/components/ui`                        | Buttons, fields, dialogs, menus, sheets, selection controls, focus, keyboard behavior, and reusable control geometry | Project, proof, Map, cohort, organization, or route behavior                   |
| `src/components/composition`               | Field, rail, frame, viewport, inspector, inset, and other repeated spatial relationships                             | Headless behavior primitives, business data, route navigation, or product copy |
| Feature modules and route-local components | Complete product interactions, business language, authored states, and route-specific layout                         | Direct behavior-vendor or icon-vendor imports                                  |
| `src/icons`                                | Phosphor adaptation and semantic icon names                                                                          | Product composition                                                            |
| `src/styles` and token sources             | Shared semantic roles and generated token inputs                                                                     | One-off values that have no repeated meaning                                   |

`scripts/audit-ui-drift.mjs --check` enforces this direction as a ratchet. It rejects new vendor escapes, downward imports from `ui`, UI wrappers without a stable slot, React 18 `forwardRef` or `useContext` wrapper patterns, and native product controls outside the owned UI layer. Feature code imports the specific primitive module rather than the `@/components/ui` barrel, keeping ownership and bundle boundaries visible. Reviewed visual debt may decrease without a baseline update; it cannot move or grow.

Native controls outside `src/components/ui` are limited to browser capabilities that a styled primitive should not impersonate: hidden file inputs and marked spam honeypots. The root `global-error.tsx` recovery button is also exempt because that boundary must render without the application component graph. Every visible product button, field, textarea, select, toggle, menu, dialog, and sheet goes through the owned primitive layer.

The shadcn CLI is pinned in `apps/web/package.json`. Use it only as a review source:

```bash
pnpm ui:info
pnpm ui:inspect button
pnpm ui:diff button
```

`ui:inspect` performs a dry run and `ui:diff` prints a comparison. Neither command permits overwrite flags. Merge behavior and accessibility changes deliberately, preserve Buffalo tokens and component contracts, route generated icon imports through `src/icons`, and run `pnpm verify:design-system` after the merge. Changing `components.json` selects the upstream Base UI registry for future comparisons; it does not rewrite existing components.

## Current design rules

- Warm eggshell is the public field; near-black ink carries hierarchy
- Clear Buffalo blue belongs to the rocket, interaction, focus, selection, connection, and live activity
- Coral can distinguish verified external Events without becoming a second brand color
- Pills belong to search, filters, compact selections, status, and primary continuation actions
- Structural regions remain square or lightly rounded
- Glass appears only when a temporary layer crosses meaningful content
- The Map stays useful through its synchronized list when WebGL or AI interpretation is unavailable
- Mobile changes the composition instead of compressing the desktop arrangement
- Generated images and boards can guide crop, tone, and hierarchy, but they cannot prove a real listing, venue, Session, or outcome

General Sans is the sole display, interface, reading, and data face during the current migration. It is served through Fontshare's official API under the ITF Free Font License; see `apps/web/app/fonts/README.md` for the source and the self-hosting restriction. The legacy checked-in `apps/web/app/fonts/ClashDisplay-Variable.woff2` file is retained for historical compatibility only and is not loaded.

## What remains transitional

The public foundation is active across shared navigation, the utility shell, public detail pages, and Open Cohort. Route-local layout utilities remain appropriate; raw shared palette values should not return where a semantic `--bp-*` role already owns the meaning.

The authenticated workspace keeps its dark evidence register, but now inherits the same rocket identity, clear Buffalo blue signal, focus behavior, and precise Settle hover motion as the public product. It does not copy the public Map's warm field or spatial composition.

## Sources of truth

Use these sources in order:

1. Rendered behavior in the real journey
2. Authored tokens, components, and route layouts
3. `context/TASTE.md` for project-specific judgment that implementation cannot establish
4. [`DESIGN.md`](../../DESIGN.md) for a descriptive inventory of the implemented interface
5. This document for structural ownership
6. Dated studies and generated boards for bounded reference

If a study conflicts with the product, archive the study's claim. Do not change production to preserve an old board.
