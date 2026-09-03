# Buffalo Projects design kit

This is the implementation contract for the interface. The rendered kit lives
at `/design`; the component API lives in `src/components/ui`; authored tokens
live in `src/tokens/source`.

## Product expression

The public Buffalo Projects landing page is the entrance to a planned local
incubator. It uses the **workshop door notice** composition from the
repository-root `DESIGN.md`: one invitation, exact planned-room facts, and
low-ceremony interest registration. It does not inherit the information
architecture or product story of the earlier work-record software.

Inherited authenticated and public-record surfaces remain focused tools: true
black, dense, direct, and quiet enough that the builder's work is the strongest
object on screen. The same component system serves both expressions without
making them the same product.

- Canvas is true black (`neutral.0`). Raised surfaces use cool neutrals.
- Primary text is white. Secondary text is reserved for useful metadata.
- Brand blue means active, selected, connected, complete, or focused.
- Amber means warning. Red means destructive or failed.
- Docks, overlays, controls, and content all use opaque semantic surfaces.
- Content surfaces gain hierarchy through spacing and hairline borders.
- Geist Sans carries interface and editorial type. Mono is for machine data.
- Motion explains a state change and settles. Nothing idles for decoration.

## Public landing composition

- The first viewport names **Buffalo Projects Incubator**, leads with turning
  an idea, project, or practical problem into real progress, and states the
  cost, place, cadence, time, capacity, planning status, and **Register
  interest** action.
- It explicitly says beginners are welcome and there is no startup
  requirement, equity, pitch day, or paid funnel.
- Registration saves email consent before any planning questions appear.
- Planning questions are optional follow-up state, not a gate or application.
- Landing-specific components may represent durable page concepts such as the
  planned-room fact list. Buttons, fields, typography, and page bands remain
  shared primitives from `src/components/ui`.
- Public landing copy follows `POSITIONING.md` and the root `DESIGN.md`; the
  inherited work-record surfaces do not supply its nouns or navigation.

## Events and hosting

- The calendar names Buffalo Projects work nights as planned programming and
  keeps independent Western New York events labeled by their actual host.
- Calendar distribution offers a live subscription and a downloadable `.ics`
  snapshot generated only from verified dated events. Undated directories,
  placeholders, and general support organizations never enter the feed.
- Event imagery is limited to artwork published by the event host for that
  specific event or recurring event series. Host-selected artwork attached to
  the exact event page is valid even when it uses stock photography; a generic
  organization logo or social-share image is not. The image stays inside a
  link to the host's event page, its original asset URL remains in the source
  directory and generated data, and no generated substitute is used.
- Other people may ask to host practical workshops, project nights, or small
  gatherings at 469 Franklin. An inquiry is not a confirmed event.
- Never present an independent event as Buffalo Projects programming or imply
  that a proposed event is scheduled before it is confirmed.

## Source of truth

| Concern                            | Source                                                    |
| ---------------------------------- | --------------------------------------------------------- |
| Authored color and scale tokens    | `src/tokens/source/*.tokens.json`                         |
| Generated CSS and TypeScript       | `src/styles/tokens.generated.css`, `src/tokens/generated` |
| Semantic roles and global behavior | `src/styles/globals.css`, `src/tokens/semantic`           |
| Public component API               | `src/components/ui/index.ts`                              |
| Live component and state coverage  | `/design`                                                 |
| Focused primitive examples         | `src/components/ui/*.stories.tsx`                         |

Generated token files are never hand-edited. Run `pnpm tokens:build` after
changing token sources.

## Color roles

- `background`: true-black app canvas.
- `surface`, `card`, `popover`: progressive raised neutrals.
- `foreground`: primary white ink.
- `foreground-secondary`, `text-tertiary`: supporting information only.
- `success`: brand blue for live, active, selected, connected, and done.
- `warning`: amber for real warnings.
- `destructive`: red for destructive actions and errors.
- `ring`: brand blue focus indication.

Text inputs and selects use a brighter neutral border with a one-pixel neutral
focus halo. This keeps field focus visible without turning ordinary typing into
a saturated blue outline. Other keyboard focus may continue to use `ring`.

Routes consume semantic classes and variables. Raw ramp values belong in the
token and kit layers, not product screens.

## Typography and density

- `Display` owns large editorial headings.
- Page titles use Geist Sans, semibold, with compact leading.
- Body copy is short and uses the smallest size that remains comfortable.
- Eyebrows label structure; they do not restate the following heading.
- Mono is limited to paths, commands, API keys, code, and machine values.
- Controls share the compact `h-9` line unless touch requirements need more.
- Pointer-coarse targets remain at least 44px without making desktop controls
  visually oversized.

## Geometry and material

- Buttons and inputs use the control radius.
- Cards and panels use the panel or card radius.
- Decorative pills are not part of the system. Rounded-full is reserved for
  avatars, circular icon controls, and values whose shape carries meaning.
- Content surfaces are flat. Elevation is a border or neutral step.
- Blur, translucent glass, and decorative glow are not part of product chrome.
  Floating elements use an opaque surface step and border.
- Avoid nested cards. Use spacing, rows, dividers, and disclosure first.

## Component anatomy

All shared primitives are imported from `@/components/ui`. Feature code may
compose them directly. Add a shared primitive only when at least two real
consumers need the same behavior.

Core groups:

- Actions: `Button`.
- Inputs: `Input`, `Textarea`, `Select`, `Checkbox`, `Switch`, `DropField`.
- Feedback: `Alert`, `EmptyState`, `Skeleton`, `Toaster`.
- Layout: `Surface`, `Section`, `PageShell`, `Card`, `Bento`, `Rail`.
- Status and metadata: badge and status primitives.
- Overlays: `Dialog`, `Drawer`, `DropdownMenu`, `AnchoredPopover`.
- Product objects: `RecordCard`, `RecordHero`, proof and trust primitives.

Compound components own their subparts. Product screens should not re-create
button, input, card, focus, loading, empty, or overlay anatomy with route-local
styles.

Shared files follow ownership boundaries: keep the anatomy of one primitive
together, but give distinct controls and product compositions their own files.
Do not rebuild catch-all modules that bundle input, card, or material families.

## Required states

Every interactive primitive and product composition covers the states that
materially apply:

- default, hover, pressed, focus-visible, and disabled;
- loading without continuously repainting animation;
- empty, error, cancellation, and recovery;
- narrow screen, touch, keyboard, and reduced motion;
- long labels, dense content, overflow, and no-content cases.

Skeleton movement is a single settling pass. Do not add pulse, shimmer loops,
blur loops, idle spinners, or decorative background animation.

## Focus and accessibility

- Focus is always visible and uses the semantic `ring` role.
- Menus, dialogs, drawers, popovers, selects, and command surfaces keep logical
  keyboard order and restore focus when closed.
- Icon-only controls require an accessible name.
- Color never carries status alone.
- Reduced motion and reduced transparency are first-class states.
- Forced-colors mode receives a system outline and opaque surfaces.

## Retired patterns

Do not reintroduce:

- `ui-next` or a second component directory;
- `/design/system` or a second showcase;
- route-local component libraries;
- translucent glass, blur, decorative glow, or card-in-card layouts;
- status dots that pulse;
- generic metric dashboards, decorative gradients, or ambient AI theater;
- invented filler when a builder has no content;
- mono headings, decorative badges, or blue-filled surfaces by default.

## Change workflow

1. Change authored tokens or the primitive itself.
2. Export public primitives from `src/components/ui/index.ts`.
3. Add the real component and meaningful states to `/design`.
4. Update focused tests for behavior, not snapshots of incidental markup.
5. Run `pnpm tokens:build` when token sources changed.
6. Run typecheck, lint, relevant tests, and the showcase coverage test.
7. Inspect `/design` and affected product screens at desktop and narrow widths.

The showcase coverage test enforces that every public value export appears in
the rendered kit. A primitive is not finished until its states are visible
there and at least one product surface uses it.
