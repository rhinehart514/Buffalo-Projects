---
name: design-system
description: How Buffalo Projects' web design system is structured, its conventions and its rules. Read before building or changing any UI in apps/web.
---

# Design system

Paths are relative to `apps/web`. Values, the look and the layout frame are in the root `DESIGN.md`; this file is how the code is built. The canvas is the pen.dev document `buffalo-projects.pen`: find its uri with the pencil MCP's `get_app_state` and read it only through that MCP. `output/design-system/buffalo-design-system.pen` is retired (last edited Dec 4); never read it. Start at the canvas's "Index · How this canvas is organized" frame: sections 1 to 4 are the spec, 5 is the brief, and 6 (Reference) and 7 (Archive) are not; "Status · What's done and not done" says which routes are drawn. The canvas exists only on Jacob's machine; an agent without it works from `DESIGN.md`, `src/components/INDEX.md` and the Cosmos fixtures. Its Library boards (Foundations, Atoms, Molecules, States, Coverage) is the intent for components and layouts: close the gap in code and mark the atom's Coverage row, never by editing the Library to match old code.

## Layers

| Layer       | Library frame                                   | Code                         | Kept in step by                                                                                                                                                                                                                                                                                                  |
| ----------- | ----------------------------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundations | `Foundations A` and `Foundations B`             | `src/styles/foundations.css` | `foundations.test.ts` (the TS mirror); the drift audit allows literal values only there and in `src/tokens/foundations.ts`                                                                                                                                                                                       |
| Atoms       | Atoms (`JvSRb`)                                 | `src/components/ui`          | `INDEX.md` (`index-in-sync`), the outtrue class lint (`lint:design-system`), `cosmos:coverage` (every file in a fixture)                                                                                                                                                                                         |
| Molecules   | Molecules (`kpzJX`)                             | `src/components/patterns`    | the same three                                                                                                                                                                                                                                                                                                   |
| Organisms   | Organisms (`XPYoH`)                             | the owning domain folder     | none: an organism a second domain needs moves to `patterns`                                                                                                                                                                                                                                                      |
| Pages       | Pages (`piyFe`): Index, Detail, Workspace, Form | `app/**/page.tsx`            | `routes:layouts` (in `verify:design-system`) reads which layout each route renders through `LIBRARY_LAYOUTS` in `scripts/route-layouts.mjs`; `route-layouts-baseline.json` lists the routes on none and may only shrink, `route-layouts-intended.json` names each route's target, `EXEMPT` the art-directed ones |

Work goes bottom-up: a layer is not redesigned while a value its parts use is still undecided. Order: type, colour, space and radius, atoms, molecules, the four layouts, routes.

## Layouts

The frame and the rules every layout follows are in `DESIGN.md` (Layouts). The components:

| Layout    | Component                                   | Use                                                                                                                                                      |
| --------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Index     | `IndexPage`                                 | A list: `IndexGroup` or `IndexRows` of `IndexRow`s, `aside` in the rail, `more` (answers, links, notes) after                                            |
| Detail    | `DetailPage` with `side`                    | One record: its column and its properties in a sticky rail. `sideFirst` puts the rail after the head on a phone, for a page whose first job is an action |
| Read      | `ReadPage` (or `DetailPage` without `side`) | A report, guide or doc: one column on the gutter                                                                                                         |
| Form      | `FormPage`                                  | One task in one centred column, no box. `width` `narrow`, `default` or `wide`; `align="top"` for a long form                                             |
| Workspace | `ProfileShell` (`src/profile`)              | Signed in, master-detail: the list left, the item right                                                                                                  |

A list with columns puts a `Grid` inside an `IndexGroup`, and its row opens the record in a `Peek` beside it. The canvas's board is `IndexPage` with `bar` (a `PageBar`; `head` then holds the `LeadRow` of `Figure`s, `IndexSearch` and a `LeadSentence` with its `LeadLegend`), `IndexFilters look="bar"`, `IndexGroup look="board"` (five rows, then a blue `moreLabel` fold) and `IndexRow`s with an `IndexTile` and `IndexNew`; copy it from `src/cosmos/Board.fixture.tsx`.

The shared parts, which the layouts already render; reach for them only to build a layout:

- `PageCrumbs` (crumbs, `actions` at the far end), a direct child of the page so it can stick the whole way down.
- `PageHead` (title, `summary`, `actions`, children such as a photo). `DetailHead` and `FormPage`'s `title` render it.
- `SectionHead` (title, `count`, `aside`). `IndexGroup`, `IndexLinks`, `IndexAnswers`, `DetailSection` and `Properties` render it.
- `Properties` and `Property`, label and value pairs. `IndexFacts`, `DetailProperties` and `DetailProperty` render them.

Whole pages and composed parts (`Field.Root`, `Plate`, `Sheet`, `DetailPage`) are in the Cosmos fixtures: `src/cosmos/IndexPage.fixture.tsx`, `FormPage.fixture.tsx`, `Detail.fixture.tsx`, `ReadPage.fixture.tsx`, `Layouts.fixture.tsx`, `Components.fixture.tsx`, `Overlays.fixture.tsx`. Copy from them.

Not: a page title, crumbs or section heading styled at the call site. Use: the layout's own head (`IndexPage` props, `DetailHead`, `FormPage` `title`).

Not: a `maxWidth`, padding or gutter on a layout. Use: the frame tokens; a Form's width is one of its three `width` values.

## How a design decision gets made

The Library is the only place a decision lives. Everything else is a question still open or one already closed.

1. **One question per Explore frame.** Name the frame `Explore · <topic>` and put the question in its header as a sentence ("What voice do record names speak in?"), with the token or atom it decides. Show two or three variants and today's version as the control, all on the same real content from the live site, all built from Library tokens and atoms. Change one variable; hold the rest fixed.
2. **Decide at the lowest layer.** A pick lands in the lowest band it changes: a typeface or colour is a Foundations token, a row shape is an Atom or Molecule. Bands above inherit it. A Molecule, Organism or Page never introduces a value, face or shape its Atoms don't already have.
3. **Jacob picks, and the pick is written down.** Add a line to the Decisions plate at the top of Foundations: date, question, answer, why, and what went to Archive. A decision that isn't on that plate hasn't been made.
4. **Close the loop the same day.** Move the winner into the Library, move every variant (the control included) to Archive, and delete the Explore frame. An Explore frame whose question is already answered is debt, and so is a second look on the Library's variables: the Library renders in one look.
5. **Then code.** `foundations.css` (and its mirror in `src/tokens/foundations.ts` if the value is a color), then the primitive and its Cosmos fixture, then the atom's Coverage row.
6. **Every Foundations plate says what is ours.** Next to `Borrowed:` (the convention we took from another product), an `Ours:` line names the trait that comes from this product: the record, its sources, the region. A plate with nothing under `Ours:` is the next thing to explore.

Not: a new look, theme value or one-off style added to the Library to try something. Use: an Explore frame with one question.

Not: a value written anywhere but `foundations.css`. Use: a token from it; if none fits, the decision comes first and the token follows.

Not: a weight such as 520, 560, 620 or 650 in an Explore frame. Use: whole hundreds; pen.dev draws other weights as 400, so the variant shows something that won't ship.

Not: abstract nouns in a question, a variant note or a summary of variants ("provenance", "identity", "signature", "imagery", "voice", "ownable"). Use: what is on the screen and how each variant differs from today, with the exact words and marks (e.g. "each job row gets a grey chip per fact; a chip with ≈ means our model guessed it").

## Structure

- Primitives: `src/components/ui`, one file per component, named for what it is (`Plate`, `Tag`). They know nothing about the product.
- Patterns: `src/components/patterns`, one way the product reads or behaves, built from primitives (`Detail`, `Sheet`, `Panel`, `Empty`, `Say`).
- Composites: the owning domain folder (`src/profile`, `src/organizations` …) or the route under `app/`.
- Imports go one way: `ui` → `patterns` → domain and `app`.
- A composite moves down to `patterns` or `ui` once a second domain needs it, and gets its line in `src/components/INDEX.md` in the same change.

## Conventions

- Variants are typed props with a closed set, written with `cva` in the component file: `Tag tone="warning"`, `Plate variant="raised" padding="sm"`. A new look is a new variant there, never classes at the call site.
- `className` on a primitive places it: margin, width and height, position, flex or grid placement. Colour, padding, radius, type and shadow are props.
- Tokens are read through Tailwind classes (`bg-card`, `text-ink-2`, `rounded-control`) or `var()` in CSS modules. `src/styles/foundations.css` is the list; its `@theme` resets Tailwind's, so a class names a foundations value or does not compile.
- Type sizes and faces are `DESIGN.md` rule 7. In code: `ReadPage` (or `DetailPage` without `side`) sets its column at `text-read` and keeps rows at `text-body`; a display title reads its size's `--text-*--letter-spacing` and `--text-*--line-height`, not `--tracking-display`; `h1`, `h2`, `.font-display` and any rule that sets `var(--font-display)` also set `font-variant-numeric: normal` and `word-spacing: var(--word-spacing-display)`. The drift audit checks both, `scripts/display-face.test.mjs` checks Cal Sans is never set below 15px in the stylesheets, and `tests/type-faces.next.spec.ts` checks the rendered pages.
- A value used in one place that is not a design decision (a map marker's size, a layout offset) is a literal or a local custom property in that module, never a new foundation token.

## Rules

The class lint and the drift audit enforce the mechanical rules (raw controls, colour literals and palette classes, arbitrary lengths, classes on a primitive, template-literal classes, `!`, reach-in selectors, hand-built overlays, `sonner`, inline icons, blue gradients, cards on a line, loose `:hover`, undefined `var()`, `dark:`, live and status text colours, a primitive's CSS module, one-way imports, `title=` tooltips, "magic link"). Each error names its fix. Run `pnpm lint:design-system` and, from the repo root, `node apps/web/scripts/audit-ui-drift.mjs --check` (the root lint:workspace script runs it). Baselines only fall: after a fix, `pnpm lint:design-system:baseline` records the lower lint count; drift-audit growth needs a commit trailer like `UI-drift-growth: hardcoded-color +1 -- <reason>`. A runtime-set custom property (Base UI, Radix, `--tw-*`) goes in `RUNTIME_CUSTOM_PROPERTIES` in `scripts/audit-ui-drift-tokens.mjs`.

Not: a px or rem gap, padding or margin, a px radius, a `@media` width of your own or a literal duration in a CSS module. Use: `calc(var(--spacing) * n)` (0, a 1px hairline and em pass), `var(--radius-*)` (50% for a circle), `(min-width: 640px | 1024px | 1280px)` or `(max-width: 639px | 1023px | 1279px)`, and `var(--duration-*)`; the drift audit's literal spacing, literal radius, off-scale breakpoint and literal motion duration checks fail on the rest.

What no check catches:

- No `Dialog.Root` assembled in a feature: use `Sheet`; `ConfirmDialog` only when the consequence needs a paragraph.
- Not: a place photo shown raw on a list, or a picture without its credit. Use: `PlaceBand` from `src/places` (ink on lists, colour on a record's own page); add a photo to `src/places/photos.ts` with its license and run `pnpm photos:ink`.
- No bento grid and no screen that reads empty: one clear hierarchy.
- No new global CSS file: `src/styles/globals.css` is the one; styles live in the component's module, `component-foundation.css` or a token source.
- No status dot or pill: use `StatusWord`. Exception: `Freshness`, the mark beside a record that says whether its source still lists it; its word is its accessible name and the list's group heading says it too.
- No new sign-up or sign-in form: use `EmailDoorField` from `src/emailDoor`.

## Proving a refactor changes nothing

`ui:snapshot --diff` (every visible element's computed style, text and box) is the proof; `ui:screens --compare --threshold 32` adds pixels. Each writes to `apps/web/tmp/ui/` and exits 1 on a difference. The server must render the same bytes each run. From `apps/web`:

```sh
pnpm exec firebase emulators:start --config ../../firebase.test.json --only firestore,auth --project demo-buffalo
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo pnpm seed:emulator
export UI_FIXED_CLOCK=2026-10-23T18:00:00Z   # generatedAt day of src/data/jobs-snapshot.json
export NODE_OPTIONS="--import $PWD/scripts/ui-fixed-clock.mjs" NEXT_DIST_DIR=.next-parity SNAPSHOT_SOURCE=bundled
export NEXT_PUBLIC_FIREBASE_EMULATOR=1 NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo FIRESTORE_EMULATOR_HOST=localhost:8180 FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
pnpm build && PORT=3917 HOSTNAME=127.0.0.1 pnpm start
pnpm ui:snapshot --base http://127.0.0.1:3917 --clock 2026-10-23T18:00:00Z --out tmp/ui/before.json
# later captures: add --routes-from tmp/ui/before.json; signed in: --sign-in dev@buffaloprojects.test:BuffaloDev1 with the server under PROFILES_BETA_OPEN=1
```

Restore `tsconfig.json` and `next-env.d.ts` after a `NEXT_DIST_DIR` build.

## Where things live

- Index: `src/components/INDEX.md`, kept complete by `index-in-sync`.
- Values for people, read by `design-gate.json`: the root `DESIGN.md`.
- Tokens: `src/styles/foundations.css`, mirrored in `src/tokens/foundations.ts`.

When corrected on something this file does not cover, add the "not X, use Y" line here in the same change. A rule broken twice becomes a lint rule or an audit check whose message names the fix.
