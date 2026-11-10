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
