# Web design system

Use shared roles and primitives so each page inherits the same behavior and appearance. Paths below are relative to `apps/web`. The look is the lake foundation (November 2026): a cool grey-blue field, white raised planes, one blue. Controls are 40px high with a 12px radius, tags and badges 6px, frames 24px. Structure comes from tone, space and one shadow, not from borders, hairlines or glows. The before and after of every token and primitive is drawn in the Pen foundation file, sheets "Old to new".

## Tokens and roles

One source, `src/tokens/source/*.tokens.json` (DTCG), compiled by `scripts/build-tokens.mjs`. Run `pnpm --filter @buffalo/web tokens:build` after editing a source; never hand-edit what it writes:

- `src/styles/tokens.generated.css`: primitives, then each lake scope (`:root`, `.dark`, `.bp-system`, materials, reduced motion and transparency) with its roles first and its legacy names after.
- `src/styles/theme.generated.css` (Tailwind v4 theme) and `src/tokens/generated/{colors,scales}.ts`.
- `src/tokens/profileInstrument.css`: the Instrument palette on `[data-instrument]`, day and night.
- The block between `tokens:begin` and `tokens:end` in the `.screen` rule of `src/profile/Instrument.module.css`: Instrument type, radius, motion and rows. The rest of that file is hand-written.
- `src/tokens/generated/contrast-report.json`: WCAG 2 ratio and APCA Lc for every declared text/surface pair, per scope and theme. It reports and does not fail the build yet, because fixing a failure changes the look. The build prints the failures.

**Tiers.**

1. **Raw values (tier 1, private).** Lake colours are in `color.tokens.json` (`foundation`, `blue`, `editorial` …), ramps and scales in `scale.tokens.json` (`space`, `radius`, `duration`, `easing` …), and the Instrument's raw colours (with their night values) and scale in `instrument.tokens.json`.
2. **Semantic roles (tier 2, the public API).** These are in `roles.tokens.json` and are emitted as `--<group>-<name>`:
   - surface: `--surface-ground`, `-plate`, `-raised`, `-sunk`, `-overlay`, `-inverse`
   - ink: `--ink-primary`, `-secondary`, `-tertiary`, `-inverse`, `-on-accent`
   - accent: `--accent-fill`, `-fill-hover`, `-fill-pressed`, `-ink`, `-mark`
   - status: `--status-{live,caution,failing}-{ink,fill}`
   - `--focus-ring`
   - elevation: `--elevation-flat`, `-plate`, `-float`, `-overlay`
   - layer: `--layer-sticky`
   - space: `--space-inline`, `-item`, `-group`, `-section`, `-tier` (4/8/16/24/64)
   - radius: `--radius-control`, `-plate`, `-sheet`, `-chip`, `-mark`, `-round`
   - motion: `--motion-quick`, `-move`, `-expressive`
   - ease: `--ease-enter`, `-exit`, `-move`

   New product CSS should read these, not `--bp-*`, `--fi-*` or raw steps.

3. **Legacy names.** `--bp-*`, the shadcn HSL channel roles (`--background`, `--primary` …) and `--fi-*` all keep working. Where a legacy name resolves to exactly its role's value, it is emitted as an alias of that role (`--bp-field: var(--surface-ground)`, `--fi-blue: var(--accent-fill)`). A role that is encoded twice comes from one source value emitted in each form through `$extensions["buffalo.form"]`: `hsl:N` channels for `hsl(var(--x))`, `hslfn:N`, or `rgb/A`. For example, `--background` and `--surface-ground` both come from `foundation.field`. Names with no matching role stay literal.

**Roles are per foundation and do not pick.** A role holds the value its scope renders today. Lake roles sit on `.bp-system` (colour, elevation, layer) and on `:root` (space, radius, motion). Instrument roles sit on `[data-instrument]` (colour) and on the profile `.screen` (scale). Where the two foundations disagree, each scope keeps its own value. The action blue, for instance, is `#0875cf` in lake and `#1e5be6` in the Instrument, and the identity blue `#51abf6` is lake's `--accent-mark`.

A role a foundation does not have is set to `initial` in that scope (Instrument status fills, Instrument hover fill, lake pressed fill), so the other foundation's value never leaks in through inheritance. One known conflict: inside a profile screen, the legacy `--radius-sheet` already resolves to the lake 24px, while the Instrument sheet is 28px (`--fi-r-sheet`). So `radius.sheet` is not emitted for the Instrument until a radius policy is chosen.

**Modes.** `roles.tokens.json` declares four axes:

- `data-theme`: day, night
- `data-contrast`: standard, more
- `data-density`: record, workspace, editorial
- `data-motion`: full, reduced

A token carries a value per mode in `$extensions["buffalo.modes"]` (for example `"theme.night"`), and a scope says how each mode is triggered: a `media` query, `attribute: true` for `[data-<axis>="<value>"]` selectors on the scope or an ancestor, or both. Today only the Instrument night is emitted, and only through its existing trigger (see below). No attribute selector ships, so turning a mode on is a source change. Note that `data-motion` is already used as a bare flag on the Vision and October essay roots, meaning "the reveal observer is running". Rename that flag before the motion axis ships an attribute.

**Dark today.** No theme switch exists, and the shipped product is day, except where the Instrument follows the OS:

- **Lake.** `app/layout.tsx` hard-codes `className="dark …"` on `<html>`, and `app/surface-providers.tsx` forces next-themes to `forcedTheme="dark"` with `attribute="class"`. So the `.dark` scope (in `@layer base`) does set the dark HSL roles on `<html>`. But every route group wraps its page in `.bp-system`, which is unlayered and re-declares every lake role and name as day. `buffalo-foundation.css` also sets `color-scheme: light` on it. Inside `.bp-system`, day always wins and the lake `.dark` palette never applies. Only content outside `.bp-system` (for example portals into `<body>` with no workspace material) can read the dark root roles.
- **Instrument.** The night block is `@media (prefers-color-scheme: dark) [data-instrument]`, so it follows the OS. A profile screen or email door can go dark inside the light lake shell. This is kept as it is for now. The fix belongs to the shell: own `data-theme` (blueprint §4.4) and switch the Instrument trigger from `media` to `attribute`.

**Proving a token change.** `pnpm --filter @buffalo/web tokens:parity [--base <ref>]` loads the token CSS from the base ref and from the working tree into the same fixture page in headless Chromium. It reads every custom property on lake, cohort, workspace and Instrument probes, under light and dark schemes and with and without reduced motion, and lists every value that changed. A plumbing change must report `diffs: 0`.

`component-foundation.css` holds one rule per component and state. Semantic utility mappings still load through `tailwind.config.ts`.

Use `bg-background`/`text-foreground` for the page, `bg-card`/`text-card-foreground` for content, `bg-popover` for overlays, `bg-surface`/`bg-surface-elevated` for panels, and `text-foreground-secondary` or `text-muted-foreground` for supporting copy. Actions use `primary`, quiet controls use `secondary`/`muted`, boundaries use `border`/`border-hover`, and focus uses `ring`. Status roles are `success` (live/active/done), `warning`, `info`, and `destructive`, with their foreground/muted counterparts. Prefer primitive variants before composing these utilities yourself.

## Choose an existing primitive

Import directly from `@/components/ui/<file>`; behavior vendors belong behind these wrappers.

| Job                     | Reach for                                                                                                                                                                                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Action                  | `Button`; on profile and org screens `variant="move"` / `"move-quiet"` with `hint` (its key) and `working` (its word while pending); `ConfirmButton` for a two-press action that can't be undone                                                                                                                                                  |
| Form field              | `Field` with `Input`, `Textarea`, `Select`, `Checkbox` or `Switch`                                                                                                                                                                                                                                                                                |
| Selection               | `SegmentedControl`, `ChoiceCard`, `tabs`; `Toggle` (`variant="filter"` or `"chip"`), grouped by `FilterToggleGroup` from `Filter`                                                                                                                                                                                                                 |
| Compact label or status | `Tag` (`tone` default, `muted`, `success`, `warning` or `danger`; `fill="bare"`; `logo`; `onRemove` for a removable one); `StatusWord` states a status as a word in its tone, never a dot                                                                                                                                                         |
| Object container        | `Plate`. The variant is its elevation role: `surface` (the white plane), `raised`, `selected`, `warning`, `success`, or `floating` (a sheet with its own fixed inset and stack). `padding` and `radius` set the plane's geometry. `PlateHeader`, `PlateTitle`, `PlateDescription`, `PlateContent`, `PlateFooter` and `PlateMeta` are its anatomy. |
| Table without rules     | `Rows` and `Row`                                                                                                                                                                                                                                                                                                                                  |
| Page frame              | `PageShell` and `PageHeader`                                                                                                                                                                                                                                                                                                                      |
| Overlay or menu         | `Dialog`, `Popover`, `DropdownMenu`; `Tooltip` names a control on hover or focus, beside an `aria-label` and never instead of one, and never `title=` (`Tooltip.Provider` is in `SurfaceProviders`); `Autocomplete` for a text box with suggestions                                                                                                                                                                                                                                                                                                               |
| Feedback                | `Skeleton`; anything that just happened goes through `say()` from `@/components/patterns/Say/say` (capsule by default, `look: "toast"` for the corner toast); `Empty` from `@/components/patterns/Empty` for a place with nothing to show: `nothing-yet`, `error` (announced, with a retry; `page` fills a route's error boundary) or `gated`; `LinkPending` inside a `Link` for a row that is on its way |
| Icon, key, tick         | `Icon` (the product's drawn icons; vendor icons stay behind `@/icons`), `Key`, `Check`, `Count`                                                                                                                                                                                                                                                   |
| Person or picture       | `Face`, `AgentFace`, `Thumb`, `CoverImage`, `OwnPicture`                                                                                                                                                                                                                                                                                          |

`Card`, `Surface`, `Badge`, `Alert`, `EmptyState`, `ErrorState`, `Toaster`, the composition `Plate` and `Rows`, and the profile kit in `profile/parts.tsx` were merged into these. `pnpm verify:design-system` fails on an import of a retired path and names its replacement.

## Page scope and guardrails

Keep page-only aliases on that page's root in its colocated CSS module, referencing generated or semantic variables. For a genuinely distinct palette, author values in token sources, then bind them locally; Vision's `buildSeason` tokens are the existing example. Promote an alias to shared semantics only when unrelated features need the same role.

Never add hardcoded colors (including arbitrary Tailwind color literals), a new global CSS file, or a duplicate primitive. Extend the owning tokens, existing stylesheet or existing primitive instead.

## Checks

Run `pnpm --filter @buffalo/web verify:design-system` and `pnpm lint:workspace`. The UI audit (`scripts/audit-ui-drift.mjs`, token rules in `scripts/audit-ui-drift-tokens.mjs`) scans `app/` and `src/`, including tests and handwritten theme CSS, for hex/rgb/hsl/oklch literals and existing architecture rules. Hand-written token CSS and TS in `src/tokens/` (the surface palettes, `brand.ts`, `email.ts`, `buildSeason.ts`) is scanned like product code; only `src/tokens/source/`, `src/tokens/generated/`, `*.generated.*` and `src/tokens/profileInstrument.css` (moving into the token sources) are excluded. `hsl(var(--role))` and equivalent variable wrappers are allowed. The source ratchet rejects new or duplicated file/value/source-line findings; removals pass without refreshing the baseline.

Token rules in the same audit:

- **Every `var()` resolves.** Each `var(--x)` read in authored `app/` and `src/` code needs a definition somewhere: any CSS (generated and token CSS included), an inline style key, `setProperty`, a Tailwind `[--x:…]` class or a next/font `variable`. A fallback does not count. There is no baseline: one undefined name fails `--check`. Point the read at the token that renders the same value. A property a library writes at runtime (Base UI, Radix, Tailwind's `--tw-*`) goes in `RUNTIME_CUSTOM_PROPERTIES` with the library that sets it.
- **Unread token definitions** (properties defined in generated or `src/tokens` CSS that nothing reads through `var()`) are printed as a warning count. Tailwind theme variables that only feed utilities show up here; the count is the migration's to-do list, and it does not fail yet.
- **No blue gradients.** A `linear-`, `radial-` or `conic-gradient` (CSS, TS strings, or Tailwind `bg-gradient-*`/`bg-linear-*` with `from-/via-/to-`) fails when a stop is blue: OKLCH chroma at least 0.04 with hue 200–270, or HSL hue 200–260. Token `var()`s are expanded through every definition, so a token that is blue in any scope counts. Masks are skipped, since their colour only sets opacity. The one existing hit (the map's progress ring) is baselined.
- **Literal typography and motion** in CSS modules outside the token layer: a `font-size`, `line-height`, `letter-spacing` or `font-weight` that reads no token, and each non-zero time literal in `transition*`/`animation*`. Both are baselined so they can only fall; they measure the codemods that move type and motion onto roles.

One of each, enforced by the same audit with a message that names the fix:

- **One feedback channel.** `sonner` is imported only inside `src/components/patterns/Say/`. Every `say()` carries `undo` or says `irreversible: true`; the type allows nothing else. Timings are `SAID_FOR_MS` (4.2 s) and `UNDO_FOR_MS` (20 s, also failures with `keep`).
- **One drawn icon set.** A `<path d="…">` literal in a `.tsx` file outside `src/components/ui/` and `src/icons/` fails ("inline svg icon"); add an entry to `ui/Icon.tsx`. Illustrations (the 404 art, Vision's folder and rocket, the cohort drawing) are listed in `ILLUSTRATION_FILES`. Charts drawn from data (`d={path}`) are not icons and pass.
- **No retired profile parts.** Importing anything from `src/profile/parts` except `useReturnFocus` and `AnswerPanel` fails and names the part's new home.
- Shared components (`components/ui`, `components/patterns`) never import a feature or domain folder (`scripts/check-architecture-boundaries.mjs`, `shared-component-layer`).

A primitive's own material lives in `styles/component-foundation.css`, keyed on its `data-slot`, never in a CSS module of its own: a module shared by public and profile pages regroups the CSS chunks Next emits, and every cross-file tie on the profile screens can flip. Profile screens still style kit parts in context by `[data-slot="key"]`, `"check"`, `"face"`, `"thumb"` and `"agent-face"`, and the move's material in `src/profile/Instrument.module.css` keys on `[data-variant="move"]`; these go when that sheet is split.

`--update-baseline` explicitly accepts reviewed identities. A second guard compares each baseline category's occurrence total with merge-base/main; increases require branch commit trailers such as `UI-drift-growth: hardcoded-color +1 -- <reason>`. Rule names use hyphens. This shares the anti-slop growth helper and runs through workspace lint on every push. Lower totals pass freely. The global-file and duplicate-primitive rules still require review; the audit does not prove semantic reuse.

## Profile and org surfaces

The earlier rules for these screens were removed on 15 Nov 2026 (they are in git history before this change). They produced narrow, empty, hard-to-read screens. Two rules stand:

- **A page has no width of its own.** No screen sets a page-level `max-width`. A wider window gets more beside what is there (a second list, the detail pane always open), never wider rows and never empty margin. Check every screen at 390, 1440, 1920 and 2560.
- **The ground is near-white and a plate is white.** Depth is a plate's edge and shadow, never a grey field. Anything you type into is a white field with one edge: no grey fill, no inner shadow.
- **A plate is an object, and plates stack 16 apart.** Home has one: the week. Team is two columns of them from 1320px, each headed by its own name with its one way to add at the far end. Settings is its sections down the leading side and the one in view on a plate.
- **No hairlines.** Rows and sections are set apart by room and a hover ground, on the public organization page too.
- **Making something opens a sheet over the page, never a form inside it.** Posting a role or an event is `OfferingComposer` in a dialog: the sheet's title, the name typed as the largest thing on it, then sections with a small name over one control, all on one edge, and the actions in a band at the foot with the one blue move at its far end. A day is a tile from the week ahead, a time a pressed chip or typed as said ("6:30"), pay a figure and its unit read back as the posting will say it, a place offered from where Buffalo already meets. What is missing is said under its own section in our words, never in a browser bubble.
- **Overlays come from two patterns.** A sheet over the page is `Sheet` (`components/patterns/Sheet`, on the `Dialog` engine: focus trapped, given back to the opener, Escape closes unless it is locked for a save). A panel opened in place under its row is `Panel` (`components/patterns/Panel`: not modal, gives focus back when it closes). Nothing else writes `role="dialog"`, `role="menu"` or `<dialog>`; the `hand-rolled overlay` ratchet names the fix, and the three hand-rolled menus and the vision folder dialog it baselines only go down.
- **Nothing of your own yet is never an empty screen.** A view with nothing personal to show leads with what is live in Buffalo for that person: real roles, events and organizations, never outlines or invented rows.

## Getting in: the email door

One email is the whole way in, everywhere a signed-out person acts (role and event pages, the You menu, alerts, cohort and Vision forms, `/signin`, `/join`). Use `EmailDoorField` from `src/emailDoor`; never build another sign-up form.

- **Rest:** a Move pill in the person's words ("Ask if it's still open"). It opens in place into an `fi / Field` with a trailing "Send link" pill. The height is reserved, so nothing below moves. Esc closes it.
- **Sent:** the same spot names the address and the next step on this page. Then quiet text actions: Open Gmail or Outlook, Resend (mono 30 s clock), Use another email.
- **Done:** the link lands back where the person started, the action already finished, with one dark Say line (`DoorSaid`).
- **Copy:** never "magic link" or "early access", and never a promise the product doesn't keep (an interest that notifies nobody says so).
- **On a dark page:** rebind `--fi-ink`, `--fi-muted` and `--fi-blue-text` on the page root (see Vision).

## Proving a refactor changes nothing

A token or component refactor that claims zero visual change proves it with three tools, run against a local production build before and after the change. All three default to the 15 public routes (`:job`, `:event` and `:org` resolve to the first linked record) at 390 and 1440, write to `apps/web/tmp/ui/` and exit 1 when anything differs.

- `ui:snapshot` records every visible element's computed style, own text and box under a stable path key. Its `--diff` names each element whose value changed (boxes may move 0.5px). This is the proof.
- `ui:screens` takes full-page screenshots (map canvases masked); `--compare` counts differing pixels and writes red-marked diff images.
- `ui:measure` writes per-page and site-wide frequency tables: type, colour, radius, shadow, borders, spacing with its 4px/8px grid share, control heights, focus-visible on the first 10 tab stops, and animation that survives reduced motion. Its `--compare` lists every value whose count moved. Use it to see what a deliberate change did.

The server must render the same bytes on every run. That takes the checked-in snapshots, the Firestore emulator for organizations, and a server clock frozen to the snapshot's day: jobs older than five days are hidden, so today's clock empties the job pages. From `apps/web`, in one terminal (a worktree without `.env.local` can `cp .env.test .env.local`):

```sh
pnpm exec firebase emulators:start --config ../../firebase.test.json --only firestore,auth --project demo-buffalo
```

In a second terminal, seed once, then build and serve:

```sh
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo pnpm seed:emulator
export UI_FIXED_CLOCK=2026-10-23T18:00:00Z   # the day of generatedAt in src/data/jobs-snapshot.json
export NODE_OPTIONS="--import $PWD/scripts/ui-fixed-clock.mjs" NEXT_DIST_DIR=.next-parity SNAPSHOT_SOURCE=bundled
export NEXT_PUBLIC_FIREBASE_EMULATOR=1 NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo FIRESTORE_EMULATOR_HOST=localhost:8180 FIREBASE_AUTH_EMULATOR_HOST=localhost:9099
pnpm build && PORT=3917 HOSTNAME=127.0.0.1 pnpm start
```

In a third terminal, capture. Then make the change, rebuild and restart the server the same way, capture again with `after` names, and diff:

```sh
pnpm ui:snapshot --base http://127.0.0.1:3917 --clock 2026-10-23T18:00:00Z --out tmp/ui/before.json
pnpm ui:screens --base http://127.0.0.1:3917 --clock 2026-10-23T18:00:00Z --routes-from tmp/ui/before.json --out tmp/ui/before-screens
pnpm ui:measure --base http://127.0.0.1:3917 --clock 2026-10-23T18:00:00Z --routes-from tmp/ui/before.json --out tmp/ui/before-measure.json

pnpm ui:snapshot --diff tmp/ui/before.json tmp/ui/after.json
pnpm ui:screens --compare tmp/ui/before-screens tmp/ui/after-screens --threshold 32
pnpm ui:measure --compare tmp/ui/before-measure.json tmp/ui/after-measure.json
```

Pass `--routes-from tmp/ui/before.json` on every `after` capture so it lands on the same records. Signed-in screens take `--sign-in dev@buffaloprojects.test:BuffaloDev1` (the seeded emulator builder; start the server with `PROFILES_BETA_OPEN=1`) and `--routes /app,/app/team,/app/settings`. Captures run with reduced motion, transitions off, animations finished, the page clock fixed by `--clock`, and each page scrolled through and left until its DOM is quiet.

On 17 Nov 2026 four snapshots, one of them after a server restart, diffed empty (30 pages, 17,026 elements), and so did three measures. Screenshots matched except for up to 66 pixels on the edge of the Open now chip, over the blurred map header at 1440 on `/`, `/jobs` and `/events`. Those pixels differ by less than 32 per channel, which is why the compare uses `--threshold 32`.

Limits:

- Map pages scroll inside a panel, so their "full page" screenshot is one viewport.
- `::before` and `::after` styles are not recorded.
- A build with `NEXT_DIST_DIR` rewrites `tsconfig.json` and `next-env.d.ts`. Restore them with `git checkout` rather than committing them.
- Adding or removing a wrapper element shifts the path keys below it. The diff then shows elements added and removed rather than changed, so compare the screenshots.
