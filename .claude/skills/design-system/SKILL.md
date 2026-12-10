---
name: design-system
description: How Buffalo Projects' web design system is structured, its conventions and its rules. Read before building or changing any UI in apps/web.
---

# Design system

Paths are relative to `apps/web`. The look: a near-white canvas, white cards raised on a layered shadow ring (lines only divide), Cal Sans for names and numbers, Geist for everything else, one blue for actions and what is live. Controls are 32px high with an 8px radius, tags 6px, wells 10px, cards 16px. The pen.dev file `output/design-system/buffalo-design-system.pen` is where the system is designed (read it only through the pencil MCP): its Library band (Foundations, Atoms, Molecules, Organisms, Pages) is where components and layouts are designed, and the code implements them. Values are the exception: they live only in `src/styles/foundations.css`, drawn in the Library's `Foundations A` and `Foundations B` boards. The product is light only. For a component or layout, the Library is the intent: close the gap in code and mark the atom's Coverage row, never by editing the Library to match old code.

## Layers

| Layer       | Library frame                                   | Code                         | Kept in step by                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------- | ----------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Foundations | `Foundations A` and `Foundations B`             | `src/styles/foundations.css` | `foundations.test.ts` keeps the TS mirror equal; the drift audit allows literal values only in `foundations.css` and `src/tokens/foundations.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Atoms       | Atoms (`JvSRb`)                                 | `src/components/ui`          | `INDEX.md` (`index-in-sync`), outtrue, `cosmos:coverage` (every file in a fixture)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Molecules   | Molecules (`kpzJX`)                             | `src/components/patterns`    | the same three                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Organisms   | Organisms (`XPYoH`)                             | the owning domain folder     | none yet: an organism a second domain needs moves to `patterns`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Pages       | Pages (`piyFe`): Index, Detail, Workspace, Form | `app/**/page.tsx`            | `routes:layouts` (in `verify:design-system`): which of the four each route renders; `scripts/route-layouts-baseline.json` lists the routes on none and may only shrink, `scripts/route-layouts-intended.json` names the layout every route is meant to become, and `EXEMPT` lists the art-directed routes. Index, Detail and Form have their components in `src/components/patterns` (`IndexPage`, `DetailPage`, `FormPage`); Workspace has none yet, so register it in `LIBRARY_LAYOUTS` in the change that builds it. A Read route counts only when its `DetailPage` has no `side` |
| What ships  | –                                               | the live site                | `ui:measure` then `ui:ratchet`: distinct text styles, sizes, weights, colours, radii, shadows and spacing on 15 routes at 390 and 1440; `scripts/ui-distinct-baseline.json` (Nov 27, production: 124 text styles, 37 sizes, 8 weights at 1440) may only go down                                                                                                                                                                                                                                                                                                                      |

Work goes bottom-up: a layer is not redesigned while a value its parts use is still undecided. Order: type, colour, space and radius, atoms, molecules, the four layouts, routes.

## Layouts

Four layouts, one page frame. Index, Detail (and Read, Detail without its rail) and Form are in `src/components/patterns`; Workspace has no component yet.

| Layout    | Component                   | Use                                                                                                                                                      |
| --------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Index     | `IndexPage`                 | A list: `IndexGroup` or `IndexRows` of `IndexRow`s, `aside` in the rail, `more` (answers, links, notes) after                                            |
| Detail    | `DetailPage` with `side`    | One record: its column and its properties in a sticky rail. `sideFirst` puts the rail after the head on a phone, for a page whose first job is an action |
| Read      | `DetailPage` without `side` | A report, guide or doc: one column on the gutter                                                                                                         |
| Form      | `FormPage`                  | One task in one centred column, no box. `width` `narrow` 480, `default` 680, `wide` 1000; `align="top"` for a long form                                  |
| Workspace | none yet                    | Signed in, master-detail: the list left, the item right                                                                                                  |

The frame, from `foundations.css`; no layout writes its own:

| Token                             | Value                         | What it sets                                 |
| --------------------------------- | ----------------------------- | -------------------------------------------- |
| `--page-gutter`                   | 16 on a phone to 48 from 1200 | Left and right edge of every page            |
| `--page-top` / `--page-bottom`    | 24–48 / 120                   | Above the crumbs / below the last section    |
| `--page-section`                  | 48                            | Between one section of a page and the next   |
| `--page-rail` / `--page-rail-gap` | 320 / 48                      | The rail from 1024px, and the room before it |
| `--page-measure`                  | 70ch                          | The longest line of running text             |
| `--page-max`                      | 1440                          | Where the frame stops growing                |

The rules every layout follows (decided 2026-12-03):

- Crumbs, title and content start on the `--page-gutter` left edge. Nothing is centred in its pane; Form is the only centred column.
- The ground is `canvas` on every layout. The rail is a plain column on it, no fill and no line, and starts on the head's top line.
- Crumbs are one line of links above the title (the page itself is not a crumb) that sticks under the shell at `top: var(--layout-nav-offset)`. Anything else that sticks goes under them: `calc(var(--layout-nav-offset) + var(--size-touch))`.
- The page title is `text-page` Cal Sans at 400, `leading-tight`, `tracking-display`. A section heading is `text-title` Cal Sans at 400, with no band behind it and no inset.
- Running text stops at `--page-measure`.

The shared parts, which the layouts already render; reach for them only to build a layout:

- `PageCrumbs` (crumbs, `actions` at the far end), a direct child of the page so it can stick the whole way down.
- `PageHead` (title, `summary`, `actions`, children such as a photo). `DetailHead` and `FormPage`'s `title` render it.
- `SectionHead` (title, `count`, `aside`). `IndexGroup`, `IndexLinks`, `IndexAnswers`, `DetailSection` and `Properties` render it.
- `Properties` and `Property`, label and value pairs. `IndexFacts`, `DetailProperties` and `DetailProperty` render them.

An Index page, whole:

```tsx
<IndexPage
  crumbs={[{ label: "Jobs", href: "/jobs" }]}
  title="Entry-level tech jobs in Buffalo"
  summary="31 open roles from 18 employers, checked this morning"
  actions={<Link href="/jobs.ics">Subscribe</Link>}
  aside={
    <IndexFacts
      title="This list"
      facts={[
        ["Open roles", "31"],
        ["Employers", "18"],
      ]}
    />
  }
  more={
    <>
      <IndexLinks
        title="Other lists"
        links={[{ href: "/jobs/remote", label: "Remote", count: 12 }]}
      />
      <IndexNote>Every role links to the employer's own posting.</IndexNote>
    </>
  }
>
  <IndexGroup
    id="this-week"
    title="This week"
    count={rows.length}
    rows={rows.map((row) => (
      <IndexRow
        key={row.id}
        href={row.href}
        title={row.title}
        meta={row.employer}
        side={row.posted}
      />
    ))}
  />
</IndexPage>
```

A Form page, whole:

```tsx
<FormPage
  width="narrow"
  title="Claim this organization"
  summary="We check that you work there before anything changes."
  fineprint={
    <p className="text-meta text-ink-2">Buffalo Projects · Free. Always.</p>
  }
>
  <form className="grid gap-4" onSubmit={submit}>
    <Field.Root>
      <Field.Label>Work email</Field.Label>
      <Input type="email" />
    </Field.Root>
    <Button type="submit">Send the claim</Button>
  </form>
</FormPage>
```

A list on an Index page is `IndexRows` of `IndexRow`s, each opening the record's own Detail page; a list that needs columns puts a `Grid` inside an `IndexGroup`, and its row opens the record in a `Peek` beside it.

Not: a page title, crumbs or section heading styled at the call site. Use: the layout's own head (`IndexPage` props, `DetailHead`, `FormPage` `title`).

Not: a `maxWidth`, padding or gutter on a layout. Use: the frame tokens above; a Form's width is one of its three `width` values.

## How a design decision gets made

The Library is the only place a decision lives. Everything else is a question still open or one already closed.

1. **One question per Explore frame.** Name the frame `Explore · <topic>` and put the question in its header as a sentence ("What voice do record names speak in?"), with the token or atom it decides. Show two or three variants and today's version as the control, all on the same real content from the live site, all built from Library tokens and atoms. Change one variable; hold the rest fixed.
2. **Decide at the lowest layer.** A pick lands in the lowest band it changes: a typeface or colour is a Foundations token, a row shape is an Atom or Molecule. Bands above inherit it. A Molecule, Organism or Page never introduces a value, face or shape its Atoms don't already have.
3. **Jacob picks, and the pick is written down.** Add a line to the Decisions plate at the top of Foundations: date, question, answer, why, and what went to Archive. A decision that isn't on that plate hasn't been made.
4. **Close the loop the same day.** Move the winner into the Library, move every variant (the control included) to Archive, and delete the Explore frame. An Explore frame whose question is already answered is debt, and so is a second look on the Library's variables: the Library renders in one look.
5. **Then code.** `foundations.css` (and its mirror in `src/tokens/foundations.ts` if the value is a color), then the primitive and its Cosmos fixture, then the atom's Coverage row, through the build loop below. Measure the routes before and after (`ui:measure`, `ui:ratchet`) and record any count that fell.
6. **Every Foundations plate says what is ours.** Next to `Borrowed:` (the convention we took from another product), an `Ours:` line names the trait that comes from this product: the record, its sources, the region. A plate with nothing under `Ours:` is the next thing to explore.

Not: a new look, theme value or one-off style added to the Library to try something. Use: an Explore frame with one question.

Not: a value written anywhere but `foundations.css`. Use: a token from it; if none fits, the decision comes first and the token follows.

Not: a weight such as 520, 560, 620 or 650 in an Explore frame. Use: whole hundreds; pen.dev draws other weights as 400, so the variant shows something that won't ship.

Not: abstract nouns in a question, a variant note or a summary of variants ("provenance", "identity", "signature", "imagery", "voice", "ownable"). Use: what is on the screen and how each variant differs from today, with the exact words and marks (e.g. "each job row gets a grey chip per fact; a chip with ≈ means our model guessed it").

## Structure

- Primitives: `src/components/ui`, one file per component, named for what it is (`Plate`, `Tag`). They know nothing about the product.
- Patterns: `src/components/patterns`, one way the product reads or behaves, built from primitives (`Detail`, `Sheet`, `Panel`, `Empty`, `Say`).
- Composites: the owning domain folder (`src/profile`, `src/organizations`, `src/waitlist` …) or the route under `app/`.
- Imports go one way: `ui` → `patterns` → domain and `app`. `ui` and `patterns` never import a domain folder.
- A composite moves down to `patterns` or `ui` once a second domain needs it, and gets its line in `src/components/INDEX.md` in the same change.

## Conventions

- Variants are typed props with a closed set, written with `cva` in the component file: `Tag tone="warning"`, `Plate variant="raised" padding="sm"`. A new look is a new variant there, never classes at the call site.
- `className` on a primitive places it: margin, width and height, position, flex or grid placement. Colour, padding, radius, type and shadow are props.
- A primitive's own material lives in `src/styles/component-foundation.css`, keyed on its `data-slot`, never in a CSS module of its own.
- Tokens: read them through Tailwind classes (`bg-card`, `text-ink-2`, `rounded-control`, `text-body`) or `var()` in CSS modules (`var(--color-line)`, `var(--text-meta)`, `var(--duration-micro)`). The full list and what each is for is in the root `DESIGN.md`.
- Composable components are used with their parts:

```tsx
<Field.Root>
  <Field.Label>Review reason</Field.Label>
  <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
  <Field.Description>What you checked and why</Field.Description>
  <Field.Error />
</Field.Root>

<Plate variant="raised" padding="sm">
  <PlateHeader>
    <PlateTitle as="h2">Open roles</PlateTitle>
    <PlateDescription>Posted by the employer this week</PlateDescription>
  </PlateHeader>
  <PlateContent>…</PlateContent>
  <PlateFooter>…</PlateFooter>
</Plate>

<Sheet title="What are you making?" locked={Boolean(working)} initialFocus={first} onClose={onClose}>
  <form className={sheet["composer"]} onSubmit={submit}>
    <div className={sheet["body"]}>…sections…</div>
    <div className={sheet["foot"]}>
      <p className={sheet["promise"]}>…</p>
      <Button type="submit">Save</Button>
    </div>
  </form>
</Sheet>

<DetailPage trail={[{ label: "Builders", href: "/builders" }, { label: name }]} side={
  <DetailProperties>
    <DetailProperty label="Stage"><DetailWord tone="live">Live</DetailWord></DetailProperty>
  </DetailProperties>
}>
  <DetailHead title={name} lede={oneLine} />
  <DetailSection id="work" title="Work" count={rows.length}>
    <DetailRows>
      {rows.map((row) => <DetailRow key={row.id} title={row.title} state="open" />)}
    </DetailRows>
  </DetailSection>
  <DetailFeed>
    <DetailEvent mark="logged" line="Logged work" when={iso} />
  </DetailFeed>
</DetailPage>
```

## Rules

- No raw `<button>`, `<input>`, `<select>`, `<textarea>`: use `Button`, `Input`, `Select`, `Textarea`, `Checkbox`; a radio group is `SegmentedControl` or `ChoiceCard`. Exceptions: `input[type=range|file|hidden]`.
- No hex, rgb, hsl or oklch literal and no raw palette class (`text-gray-900`): use a token (`text-ink-2`, `var(--color-line)`). A tint of a token is `color-mix(in oklab, var(--color-x) 8%, transparent)` or a `/8` class modifier.
- No `w-[200px]`, `text-[13px]` or other arbitrary length: use the scale step or a token (`text-control` is 13, `p-4` is 16).
- No colour, padding or radius classes on a primitive's `className`: use its prop or add a variant in its file.
- No class string built with a template literal: use `cn()`.
- No `!` important modifier and no `[&_svg]:…` reach-in selector on a primitive: add the variant.
- No hand-built `fixed inset-0` layer, `role="dialog"`, `role="menu"` or `<dialog>`: use `Sheet` to make or change something, `Panel` for a non-modal panel in place, `DropdownMenu` for actions. Exception: the three menus and the vision folder dialog in the `hand-rolled overlay` baseline, which only go down.
- No `Dialog.Root` assembled in a feature: use `Sheet`. Exception: the three existing uses (`DeleteAccountDialog`, the spaces register screen, `MapIntroduction`).
- No `toast()` from `sonner`: use `say()` from `@/components/patterns/Say/say` with `undo` or `irreversible: true`.
- No inline `<path d="…">` icon outside `src/components/ui` and `src/icons`: add an entry to `ui/Icon.tsx`. Exception: illustrations listed in `ILLUSTRATION_FILES`, and charts drawn from data.
- No `title=` tooltip: use `Tooltip` beside an `aria-label`.
- No blue gradient, including through a token, and no full blue background: blue is the primary button and the live signal only.
- Not: a card drawn as a white plane on a 1px `line`. Use: `border: 1px solid transparent; box-shadow: var(--shadow-card)` (Tailwind `border border-transparent shadow-card`); `Plate` already does it. A line is for structure only: dividers, rows, table cells, inputs, selected edges. Controls stay flat fills. `shadow-float` is for menus, popovers, drawers, modals and toasts. No glow. The audit's `card on a line` check fails a new one.
- Not: a `:hover` rule loose in a stylesheet. Use: wrap it in `@media (hover: hover)`, so a tap on touch never leaves it stuck. The audit's `hover outside hover media` check fails a new one.
- Not: the same radius on a surface and the surface inset inside it. Use: outer radius = inner radius + inset (+ border), up to a 24px inset; past that they are separate surfaces.
- No `dark:` variant and no dark surface: the product is light only. Exception: `DeadlineTile`, the ink countdown a deadline gets (decided 12/10); nothing else is drawn on ink.
- Not: a place photo shown raw on a list, or a picture without its credit. Use: `PlaceBand` from `src/places` (ink on lists, colour on a record's own page); add a photo to `src/places/photos.ts` with its license and run `pnpm photos:ink`.
- No bento grid and no screen that reads empty: one clear hierarchy.
- No global CSS file: styles live in the component's module or a token source.
- No status dot or pill: use `StatusWord`. Exception: `Freshness`, the mark beside a record that says whether its source still lists it; its word is its accessible name and the list's group heading says it too.
- No `var(--x)` that nothing defines, and no fallback standing in for a definition: point at the role that renders the same value.
- No new sign-up or sign-in form: use `EmailDoorField` from `src/emailDoor`, and never say "magic link".
- No import from `src/profile/parts` other than `useReturnFocus` and `AnswerPanel`: the audit names each part's new home.

## Tokens

`src/styles/foundations.css` is the one source. Its `@theme` resets Tailwind's palette, type scale, radii, shadows and easings, so a class names a foundations value or does not compile. `src/tokens/foundations.ts` mirrors the colors and motion for email, Open Graph images, the manifest and Motion; `foundations.test.ts` fails if the two drift. Map tile colors (`CARTOGRAPHY`) live beside them and are not product colors. The `/vision` art palette lives in `src/tokens/buildSeasonSurfaces.css` and `buildSeason.ts`, scoped to that page.

- Cal Sans's tabular figures widen spaces and punctuation, so `h1`, `h2` and `.font-display` reset `font-variant-numeric` to normal; everything else keeps tabular figures.
- A value used in one place that is not a design decision (a map marker's size, a layout offset) is a literal or a local custom property in that module, never a new foundation token.

## Checks

- **Class lint:** outtrue (`oxlint.design.config.ts`) via `pnpm lint:design-system`, in `scripts/check` and pre-commit. Every error names its fix. Debt per file in `scripts/design-system-baseline.json`; after a fix, `pnpm lint:design-system:baseline` records the lower count. CSS modules are outside its reach.
- **CSS, token and architecture audit:** `pnpm --filter @buffalo/web verify:design-system` (`scripts/audit-ui-drift.mjs`, `scripts/audit-ui-drift-tokens.mjs`). Scans `app/` and `src/` for colour literals, unresolved `var()`, blue gradients, literal type and motion in CSS modules, sonner outside `Say/`, inline icons, retired profile parts and retired import paths. Only `src/styles/foundations.css`, `src/tokens/foundations.ts` and `*.generated.*` are excluded.
- Baselines only fall. `--update-baseline` accepts reviewed identities; growth needs a commit trailer like `UI-drift-growth: hardcoded-color +1 -- <reason>`.
- A runtime-set custom property (Base UI, Radix, `--tw-*`) goes in `RUNTIME_CUSTOM_PROPERTIES` with the library that sets it.

## Proving a refactor changes nothing

Run against a local production build before and after; each defaults to 15 public routes at 390 and 1440, writes to `apps/web/tmp/ui/`, and exits 1 on a difference.

| Tool                                          | Proves                                                                                |
| --------------------------------------------- | ------------------------------------------------------------------------------------- |
| `ui:snapshot` (`--diff`)                      | Every visible element's computed style, text and box. This is the proof               |
| `ui:screens` (`--compare --threshold 32`)     | Full-page pixels, with red-marked diffs                                               |
| `ui:measure` (`--compare`), then `ui:ratchet` | Frequency of type, colour, radius, shadow, spacing, control heights, focus and motion |

The server must render the same bytes each run: checked-in snapshots, the Firestore emulator, and a frozen clock. From `apps/web`:

```sh
pnpm exec firebase emulators:start --config ../../firebase.test.json --only firestore,auth --project demo-buffalo
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo pnpm seed:emulator
export UI_FIXED_CLOCK=2026-10-23T18:00:00Z   # generatedAt day of src/data/jobs-snapshot.json
export NODE_OPTIONS="--import $PWD/scripts/ui-fixed-clock.mjs" NEXT_DIST_DIR=.next-parity SNAPSHOT_SOURCE=bundled
export NEXT_PUBLIC_FIREBASE_EMULATOR=1 NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo FIRESTORE_EMULATOR_HOST=localhost:8180 FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
pnpm build && PORT=3917 HOSTNAME=127.0.0.1 pnpm start
pnpm ui:snapshot --base http://127.0.0.1:3917 --clock 2026-10-23T18:00:00Z --out tmp/ui/before.json
```

- Pass `--routes-from tmp/ui/before.json` on every later capture so it lands on the same records.
- Signed-in screens: `--sign-in dev@buffaloprojects.test:BuffaloDev1 --routes /app,/app/team,/app/settings`, with the server started under `PROFILES_BETA_OPEN=1`.
- Limits: map pages screenshot one viewport; `::before`/`::after` aren't recorded; adding a wrapper shifts path keys, so compare screenshots; restore `tsconfig.json` and `next-env.d.ts` after a `NEXT_DIST_DIR` build.

## Where things live

- Index: `src/components/INDEX.md`, kept complete by `index-in-sync`.
- Values mirrored for people and read by `design-gate.json`: the root `DESIGN.md`.
- Tokens: `src/styles/foundations.css`, mirrored in `src/tokens/foundations.ts`.

When corrected on something this file does not cover, add the "not X, use Y" line here in the same change. A rule broken twice becomes a lint rule or an audit check whose message names the fix.
