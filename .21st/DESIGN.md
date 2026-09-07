<!-- Generated from .21st/design.json. Edit constraints and decisions there first. -->

# Buffalo Projects design context

Buffalo Projects uses a warm public register and a distinct dark workspace. The system is built from generated primitive tokens, semantic roles, owned behavior primitives, reusable spatial composition, and product-owned surfaces.

## Sources

- Tokens: `apps/web/src/tokens/source`, `apps/web/src/styles/buffalo-foundation.css`
- Behavior: `apps/web/src/components/ui`
- Composition: `apps/web/src/components/composition`
- Workshop: `apps/web/src/cosmos`
- Identity: `apps/web/public/brand/buffalo-projects-rocket.svg`
- Guidance: `DESIGN.md`, `context/TASTE.md`, `docs/design/README.md`

## Visual system

- Field: warm eggshell `#f5f4ef`
- Surface: `#fbfaf6`
- Ink: `#102a36`
- Buffalo action signal: `#2196f3`
- Lake Erie orientation: `#dcecf2`
- Event distinction: `#d9553d`
- Typography: General Sans across display, interface, reading, and data roles
- Geometry: precise controls, lightly rounded frames, capsule selections, circular icon actions
- Motion: 150–420ms Settle grammar with a complete reduced-motion path
- Density: compact controls around open content

## Component system

Base UI supplies behavior through Buffalo-owned wrappers. Motion supplies purposeful state and presence transitions. Phosphor Icons is the sole general icon family. `Field`, `Rail`, `Frame`, `Viewport`, `Inspector`, and `Inset` own reusable spatial relationships.

## Constraints

### Must

- Use generated primitives and Buffalo semantic roles.
- Keep behavior primitives in `apps/web/src/components/ui`.
- Preserve keyboard interaction, visible focus, responsive composition, and reduced motion.
- Keep Buffalo blue for action, focus, selection, connection, and live activity.
- Keep source authority and provenance attached to external records.

### Avoid

- Direct behavior-vendor or icon-vendor imports outside owned boundaries.
- Glass without meaningful content beneath it.
- Chips or independent cards for ordinary metadata.
- Looping pulse or shimmer as a loading affordance.
- One universal shell across Map, reading, authentication, and workspace surfaces.

## Decisions

- Use the borderless Buffalo-blue Continuation capsule for the clearest prepare, confirm, and move-forward actions; keep utility actions visually subordinate.
- Use controlled animated icons when a real action changes state—pending to success, copy to copied, or collapsed to expanded—and keep static informational icons still.
- Use one sliding selection plane with native radio-group semantics for compact exclusive choices such as the Map lens switcher.
- Use the Continuation action consistently for sign-in, invite acceptance, publication, and settings submissions; retries and utility actions remain visually subordinate.
- Keep Map Explore compact with only Spaces and Orgs as two direct-link tiles, adapted from 21st.dev shadcnui-blocks/navigation-menu-06. Use small standard Phosphor icons beside the labels, with no illustration or image area. No working-room feature or promotional header.
- Introduce the unfiltered Map through a dismissible desktop panel and mobile bottom sheet with real discoveries, direct filter actions, Explore replay, and contextual first-save feedback. Direct links bypass the introduction.
