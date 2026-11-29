---
name: design-system
description: How Buffalo Projects' web design system is structured, its conventions and its rules. Read before building or changing any UI in apps/web.
---

# Design system

Paths are relative to `apps/web`. The look is the lake foundation: a cool grey-blue field, white raised planes, one blue. Controls are 40px high with a 12px radius, tags 6px, frames 24px. The pen.dev file `output/design-system/buffalo-design-system.pen` is where the system is designed (read it only through the pencil MCP): its Library band (Foundations, Atoms, Molecules, Organisms, Pages) is where components and layouts are designed, and the code implements them. Values are the exception: they live only in `src/tokens/source/*.tokens.json`, and the Library's variables are written from them (`pnpm --filter @buffalo/web tokens:pen`, then run `output/design-system/pen-variables.apply.js` through the pencil `execute` tool). The Library has one set of values, light and dark; there is no `look` axis. For a component or layout, the Library is the intent: close the gap in code and mark the atom's Coverage row, never by editing the Library to match old code.

## Layers

| Layer       | Library frame                                              | Code                              | Kept in step by                                                                                                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foundations | Foundations (`hAVtD`), its Decisions plate first           | `src/tokens/source/*.tokens.json` | `tokens:pen` writes the Library variables; `scripts/tokens-to-pen.mjs` maps each one (`PEN_FROM_TOKEN`); a Library variable not in that map is still undecided                                                                                                                    |
| Atoms       | Atoms (`JvSRb`)                                            | `src/components/ui`               | `INDEX.md` (`index-in-sync`), outtrue, `cosmos:coverage` (every file in a fixture)                                                                                                                                                                                                |
| Molecules   | Molecules (`kpzJX`)                                        | `src/components/patterns`         | the same three                                                                                                                                                                                                                                                                    |
| Organisms   | Organisms (`XPYoH`)                                        | the owning domain folder          | none yet: an organism a second domain needs moves to `patterns`                                                                                                                                                                                                                   |
| Pages       | Pages (`piyFe`): Index, Workspace, Report, Settings, Focus | `app/**/page.tsx`                 | `routes:layouts` (in `verify:design-system`): which of the five each route renders; `scripts/route-layouts-baseline.json` lists the routes on none and may only shrink. None of the five has a code component yet; register one in `LIBRARY_LAYOUTS` in the change that builds it |
| What ships  | –                                                          | the live site                     | `ui:measure` then `ui:ratchet`: distinct text styles, sizes, weights, colours, radii, shadows and spacing on 15 routes at 390 and 1440; `scripts/ui-distinct-baseline.json` (Nov 27, production: 124 text styles, 37 sizes, 8 weights at 1440) may only go down                   |

Work goes bottom-up: a layer is not redesigned while a value its parts use is still undecided. Order: type, colour, space and radius, atoms, molecules, the five layouts, routes.

## How a design decision gets made

The Library is the only place a decision lives. Everything else is a question still open or one already closed.

1. **One question per Explore frame.** Name the frame `Explore · <topic>` and put the question in its header as a sentence ("What voice do record names speak in?"), with the token or atom it decides. Show two or three variants and today's version as the control, all on the same real content from the live site, all built from Library tokens and atoms. Change one variable; hold the rest fixed.
2. **Decide at the lowest layer.** A pick lands in the lowest band it changes: a typeface or colour is a Foundations token, a row shape is an Atom or Molecule. Bands above inherit it. A Molecule, Organism or Page never introduces a value, face or shape its Atoms don't already have.
3. **Jacob picks, and the pick is written down.** Add a line to the Decisions plate at the top of Foundations: date, question, answer, why, and what went to Archive. A decision that isn't on that plate hasn't been made.
4. **Close the loop the same day.** Move the winner into the Library, move every variant (the control included) to Archive, and delete the Explore frame. An Explore frame whose question is already answered is debt, and so is a second look on the Library's variables: the Library renders in one look.
5. **Then code.** Token source, then `tokens:build` and `tokens:pen` so the Library shows the new value, then the primitive and its Cosmos fixture, then the atom's Coverage row, through the build loop below. Measure the routes before and after (`ui:measure`, `ui:ratchet`) and record any count that fell.
6. **Every Foundations plate says what is ours.** Next to `Borrowed:` (the convention we took from another product), an `Ours:` line names the trait that comes from this product: the record, its sources, the region. A plate with nothing under `Ours:` is the next thing to explore.

Not: a new look, theme value or one-off style added to the Library to try something. Use: an Explore frame with one question.

Not: changing a value in the Library's variables by hand. Use: change the token source, then `tokens:pen`. A hand edit is overwritten on the next run.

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
- Tokens: raw values in `src/tokens/source/color.tokens.json` and `scale.tokens.json` are private. Components read the roles from `roles.tokens.json`: `--surface-*`, `--ink-*`, `--accent-*`, `--status-*`, `--space-{inline,item,group,section,tier}`, `--radius-{control,plate,sheet,chip,mark,round}`, `--motion-*`, `--ease-*`. After editing a source, run `pnpm --filter @buffalo/web tokens:build`; never hand-edit the generated files.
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
- No hex, rgb, hsl or oklch literal and no raw palette class (`text-gray-900`): use a role (`--ink-secondary`, `text-foreground-secondary`). Exception: `hsl(var(--role))` wrappers.
- No `w-[200px]`, `text-[13px]` or other arbitrary length: use the scale step or a role (`--space-group` is 16).
- No colour, padding or radius classes on a primitive's `className`: use its prop or add a variant in its file.
- No class string built with a template literal: use `cn()`.
- No `!` important modifier and no `[&_svg]:…` reach-in selector on a primitive: add the variant.
- No hand-built `fixed inset-0` layer, `role="dialog"`, `role="menu"` or `<dialog>`: use `Sheet` to make or change something, `Panel` for a non-modal panel in place, `DropdownMenu` for actions. Exception: the three menus and the vision folder dialog in the `hand-rolled overlay` baseline, which only go down.
- No `Dialog.Root` assembled in a feature: use `Sheet`. Exception: the three existing uses (`DeleteAccountDialog`, the spaces register screen, `MapIntroduction`).
- No `toast()` from `sonner`: use `say()` from `@/components/patterns/Say/say` with `undo` or `irreversible: true`.
- No inline `<path d="…">` icon outside `src/components/ui` and `src/icons`: add an entry to `ui/Icon.tsx`. Exception: illustrations listed in `ILLUSTRATION_FILES`, and charts drawn from data.
- No `title=` tooltip: use `Tooltip` beside an `aria-label`.
- No blue gradient, including through a token, and no full blue background: blue is an accent.
- No border, hairline or glow to separate sections: structure comes from tone, space and one shadow.
- No bento grid and no screen that reads empty: one clear hierarchy.
- No global CSS file: styles live in the component's module or a token source.
- No status dot or pill: use `StatusWord`.
- No `var(--x)` that nothing defines, and no fallback standing in for a definition: point at the role that renders the same value.
- No new sign-up or sign-in form: use `EmailDoorField` from `src/emailDoor`, and never say "magic link".
- No import from `src/profile/parts` other than `useReturnFocus` and `AnswerPanel`: the audit names each part's new home.

## Tokens

One source, `src/tokens/source/*.tokens.json` (DTCG), compiled by `pnpm --filter @buffalo/web tokens:build`. Never hand-edit what it writes:

| Output                                                                      | Holds                                                                                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `src/styles/tokens.generated.css`                                           | Primitives, then each lake scope (`:root`, `.dark`, `.bp-system`, materials, reduced motion) with roles first, legacy names after |
| `src/styles/theme.generated.css`, `src/tokens/generated/{colors,scales}.ts` | Tailwind v4 theme and TS values                                                                                                   |
| `src/tokens/profileInstrument.css`                                          | The Instrument palette on `[data-instrument]`, day and night                                                                      |
| `tokens:begin`…`tokens:end` in `src/profile/Instrument.module.css`          | Instrument type, radius, motion and rows                                                                                          |
| `src/tokens/generated/contrast-report.json`                                 | WCAG 2 and APCA for every text/surface pair. Reports, doesn't fail yet                                                            |

- **Tiers.** Raw values (`color`, `scale`, `instrument` tokens) are private. Roles (`roles.tokens.json`, emitted as `--<group>-<name>`) are the API. Legacy `--bp-*`, shadcn HSL roles and `--fi-*` still work, aliased to their role where the value matches. New CSS reads roles only.
- **Roles are per foundation.** Lake roles sit on `.bp-system` and `:root`; Instrument roles on `[data-instrument]` and the profile `.screen`. A role a foundation lacks is `initial` there, so nothing leaks through inheritance. Instrument `radius.sheet` (28px vs lake 24px) is not emitted until a radius policy is chosen.
- **Modes.** `roles.tokens.json` declares `data-theme`, `data-contrast`, `data-density`, `data-motion`. Only the Instrument night ships, through `prefers-color-scheme`. `data-motion` is already a bare flag on the Vision roots; rename it before the axis ships.
- **Dark today.** There's no theme switch. `<html>` is forced `dark`, but every route wraps in `.bp-system`, which redeclares lake roles as day, so day always wins. Only the Instrument follows the OS.
- **Proving a token change.** `pnpm --filter @buffalo/web tokens:parity [--base <ref>]` diffs every custom property on lake, cohort, workspace and Instrument probes, light and dark, with and without reduced motion. Plumbing must report `diffs: 0`.

## Checks

- **Class lint:** outtrue (`oxlint.design.config.ts`) via `pnpm lint:design-system`, in `scripts/check` and pre-commit. Every error names its fix. Debt per file in `scripts/design-system-baseline.json`; after a fix, `pnpm lint:design-system:baseline` records the lower count. CSS modules are outside its reach.
- **CSS, token and architecture audit:** `pnpm --filter @buffalo/web verify:design-system` (`scripts/audit-ui-drift.mjs`, `scripts/audit-ui-drift-tokens.mjs`). Scans `app/` and `src/` for colour literals, unresolved `var()`, blue gradients, literal type and motion in CSS modules, sonner outside `Say/`, inline icons, retired profile parts and retired import paths. Only `src/tokens/source/`, `src/tokens/generated/`, `*.generated.*` and `profileInstrument.css` are excluded.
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
- Tokens: `src/tokens/source/*.tokens.json`, compiled by `scripts/build-tokens.mjs`.

When corrected on something this file does not cover, add the "not X, use Y" line here in the same change. A rule broken twice becomes a lint rule or an audit check whose message names the fix.
