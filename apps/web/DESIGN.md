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

Run `pnpm --filter @buffalo/web verify:design-system` and `pnpm lint:workspace`. The UI audit (`scripts/audit-ui-drift.mjs`, token rules in `scripts/audit-ui-drift-tokens.mjs`) scans `app/` and `src/`, including tests and handwritten theme CSS, for hex/rgb/hsl/oklch literals and existing architecture rules. Hand-written token CSS and TS in `src/tokens/` (the surface palettes, `brand.ts`, `email.ts`, `buildSeason.ts`) is scanned like product code; only `src/tokens/source/`, `src/tokens/generated/`, `*.generated.*` and `src/tokens/profileInstrument.css` (moving into the token sources) are excluded. `hsl(var(--role))` and equivalent variable wrappers are allowed. The source ratchet rejects new or duplicated file/value/source-line findings; removals pass without refreshing the baseline.

Token rules in the same audit:

- **Every `var()` resolves.** Each `var(--x)` read in authored `app/` and `src/` code needs a definition somewhere: any CSS (generated and token CSS included), an inline style key, `setProperty`, a Tailwind `[--x:…]` class or a next/font `variable`. A fallback does not count. There is no baseline: one undefined name fails `--check`. Point the read at the token that renders the same value. A property a library writes at runtime (Base UI, Radix, Tailwind's `--tw-*`) goes in `RUNTIME_CUSTOM_PROPERTIES` with the library that sets it.
- **Unread token definitions** (properties defined in generated or `src/tokens` CSS that nothing reads through `var()`) are printed as a warning count. Tailwind theme variables that only feed utilities show up here; the count is the migration's to-do list, and it does not fail yet.
- **No blue gradients.** A `linear-`, `radial-` or `conic-gradient` (CSS, TS strings, or Tailwind `bg-gradient-*`/`bg-linear-*` with `from-/via-/to-`) fails when a stop is blue: OKLCH chroma at least 0.04 with hue 200–270, or HSL hue 200–260. Token `var()`s are expanded through every definition, so a token that is blue in any scope counts. Masks are skipped, since their colour only sets opacity. The one existing hit (the map's progress ring) is baselined.
- **Literal typography and motion** in CSS modules outside the token layer: a `font-size`, `line-height`, `letter-spacing` or `font-weight` that reads no token, and each non-zero time literal in `transition*`/`animation*`. Both are baselined so they can only fall; they measure the codemods that move type and motion onto roles.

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
