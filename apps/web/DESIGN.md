# Web design system

Use shared roles and primitives so each page inherits the same behavior and appearance. Paths below are relative to `apps/web`. The look is the lake foundation (November 2026): a cool grey-blue field, white raised planes, one blue. Controls are 40px high with a 12px radius, tags and badges 6px, frames 24px. Structure comes from tone, space and one shadow, not from borders, hairlines or glows. The before and after of every token and primitive is drawn in the Pen foundation file, sheets "Old to new".

## Tokens and roles

`src/tokens/source/*.tokens.json` → `scripts/build-tokens.mjs` → `src/styles/tokens.generated.css` (HSL channels), `src/styles/theme.generated.css` (Tailwind v4 theme), and `src/tokens/generated/{colors,scales}.ts`. Run `pnpm --filter @buffalo/web tokens:build` from the repo root after editing sources; never hand-edit generated output. Role values (the `.bp-system` palette, shadows, radii, control heights and the shared `--ui-*` settings) are authored in `semantic.tokens.json`; the raw lake colours sit in the `foundation` group of `color.tokens.json` and the roles alias them. `component-foundation.css` holds one rule per component and state. Semantic utility mappings still load through `tailwind.config.ts`.

Use `bg-background`/`text-foreground` for the page, `bg-card`/`text-card-foreground` for content, `bg-popover` for overlays, `bg-surface`/`bg-surface-elevated` for panels, and `text-foreground-secondary` or `text-muted-foreground` for supporting copy. Actions use `primary`, quiet controls use `secondary`/`muted`, boundaries use `border`/`border-hover`, and focus uses `ring`. Status roles are `success` (live/active/done), `warning`, `info`, and `destructive`, with their foreground/muted counterparts. Prefer primitive variants before composing these utilities yourself.

## Choose an existing primitive

Import directly from `@/components/ui/<file>`; behavior vendors belong behind these wrappers.

| Job                           | Reach for                                                                                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Action                        | `Button`                                                                                                                          |
| Form field                    | `Field` with `Input`, `Textarea`, `Select`, `Checkbox` or `Switch`                                                                |
| Selection                     | `SegmentedControl`, `ChoiceCard`, `tabs`; `Toggle` (`variant="filter"` or `"chip"`), grouped by `FilterToggleGroup` from `Filter` |
| Compact label or status       | `Badge`; `Tag` (pass `onRemove` for a removable one); `StatusWord` states a status as a word in its tone, never a dot             |
| Content object / layout panel | `Card` / `Surface`                                                                                                                |
| Page frame                    | `PageShell` and `PageHeader` from `Surface`                                                                                       |
| Overlay or menu               | `Dialog`, `Popover`, `DropdownMenu`                                                                                               |
| Feedback                      | `Alert`, `EmptyState`, `Skeleton`, `Toaster`                                                                                      |

## Page scope and guardrails

Keep page-only aliases on that page's root in its colocated CSS module, referencing generated or semantic variables. For a genuinely distinct palette, author values in token sources, then bind them locally; Vision's `buildSeason` tokens are the existing example. Promote an alias to shared semantics only when unrelated features need the same role.

Never add hardcoded colors (including arbitrary Tailwind color literals), a new global CSS file, or a duplicate primitive. Extend the owning tokens, existing stylesheet or existing primitive instead.

## Checks

Run `pnpm --filter @buffalo/web verify:design-system` and `pnpm lint:workspace`. The UI audit scans `app/` and `src/`, including tests and handwritten theme CSS, for hex/rgb/hsl/oklch literals and existing architecture rules. `src/tokens/**` and `*.generated.*` artifacts are excluded; `hsl(var(--role))` and equivalent variable wrappers are allowed. The source ratchet rejects new or duplicated file/value/source-line findings; removals pass without refreshing the baseline.

`--update-baseline` explicitly accepts reviewed identities. A second guard compares each baseline category's occurrence total with merge-base/main; increases require branch commit trailers such as `UI-drift-growth: hardcoded-color +1 -- <reason>`. Rule names use hyphens. This shares the anti-slop growth helper and runs through workspace lint on every push. Lower totals pass freely. The global-file and duplicate-primitive rules still require review; the audit does not prove semantic reuse.

## Profile and org surfaces

The earlier rules for these screens were removed on 15 Nov 2026 (they are in git history before this change). They produced narrow, empty, hard-to-read screens. Two rules stand:

- **A page has no width of its own.** No screen sets a page-level `max-width`. A wider window gets more beside what is there (a second list, the detail pane always open), never wider rows and never empty margin. Check every screen at 390, 1440, 1920 and 2560.
- **The ground is near-white and a plate is white.** Depth is a plate's edge and shadow, never a grey field. Anything you type into is a white field with one edge: no grey fill, no inner shadow.
- **A plate is an object, and plates stack 16 apart.** Home has one: the week. Team is two columns of them from 1320px, each headed by its own name with its one way to add at the far end. Settings is its sections down the leading side and the one in view on a plate.
- **No hairlines.** Rows and sections are set apart by room and a hover ground, on the public organization page too.
- **Making something opens a sheet over the page, never a form inside it.** Posting a role or an event is `OfferingComposer` in a dialog: the sheet's title, the name typed as the largest thing on it, then sections with a small name over one control, all on one edge, and the actions in a band at the foot with the one blue move at its far end. A day is a tile from the week ahead, a time a pressed chip or typed as said ("6:30"), pay a figure and its unit read back as the posting will say it, a place offered from where Buffalo already meets. What is missing is said under its own section in our words, never in a browser bubble.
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

Pass `--routes-from tmp/ui/before.json` on every `after` capture so it lands on the same records. Captures run with reduced motion, transitions off, animations finished, the page clock fixed by `--clock`, and each page scrolled through and left until its DOM is quiet.

On 17 Nov 2026 four snapshots, one of them after a server restart, diffed empty (30 pages, 17,026 elements), and so did three measures. Screenshots matched except for up to 66 pixels on the edge of the Open now chip, over the blurred map header at 1440 on `/`, `/jobs` and `/events`. Those pixels differ by less than 32 per channel, which is why the compare uses `--threshold 32`.

Limits:

- Map pages scroll inside a panel, so their "full page" screenshot is one viewport.
- `::before` and `::after` styles are not recorded.
- A build with `NEXT_DIST_DIR` rewrites `tsconfig.json` and `next-env.d.ts`. Restore them with `git checkout` rather than committing them.
- Adding or removing a wrapper element shifts the path keys below it. The diff then shows elements added and removed rather than changed, so compare the screenshots.
