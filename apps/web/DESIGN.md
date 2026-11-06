# Web design system

Use shared roles and primitives so each page inherits the same behavior and appearance. Paths below are relative to `apps/web`. This describes base commit `a22a6fbaf` (November 5, 2026); the parallel cleanup may merge `Badge`/`StatusBadge`/`Chip` and `Card`/`Surface`/`MaterialLayer`, and retire `tailwind.config.ts`. Check current exports before using them.

## Tokens and roles

`src/tokens/source/*.tokens.json` → `scripts/build-tokens.mjs` → `src/styles/tokens.generated.css` (HSL channels), `src/styles/theme.generated.css` (Tailwind v4 theme), and `src/tokens/generated/{colors,scales}.ts`. Run `pnpm --filter @buffalo/web tokens:build` from the repo root after editing sources; never hand-edit generated output. `globals.css` and `buffalo-foundation.css` bind semantic roles and primitive recipes; the base commit still loads semantic utility mappings through `tailwind.config.ts`.

Use `bg-background`/`text-foreground` for the page, `bg-card`/`text-card-foreground` for content, `bg-popover` for overlays, `bg-surface`/`bg-surface-elevated` for panels, and `text-foreground-secondary` or `text-muted-foreground` for supporting copy. Actions use `primary`, quiet controls use `secondary`/`muted`, boundaries use `border`/`border-hover`, and focus uses `ring`. Status roles are `success` (live/active/done), `warning`, `info`, and `destructive`, with their foreground/muted counterparts. Prefer primitive variants before composing these utilities yourself.

## Choose an existing primitive

Import directly from `@/components/ui/<file>`; behavior vendors belong behind these wrappers.

| Job                           | Reach for                                                                                             |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Action                        | `Button`                                                                                              |
| Form field                    | `Field` with `Input`, `Textarea`, `Select`, `Checkbox` or `Switch`                                    |
| Selection                     | `SegmentedControl`, `ChoiceCard`, `tabs`, `toggle-group`; `ToggleChip` from `Chip` for a small toggle |
| Compact label or status       | `Badge`; `Tag`/`RemovableTag` from `Chip`; `StatusGlyph` from `StatusBadge` for a static status shape |
| Content object / layout panel | `Card` / `Surface`; `MaterialLayer` for a quiet or strong material without panel geometry             |
| Page frame                    | `PageShell` and `PageHeader` from `Surface`                                                           |
| Overlay or menu               | `Dialog`, `Popover`, `DropdownMenu`                                                                   |
| Feedback                      | `Alert`, `EmptyState`, `Skeleton`, `Toaster`                                                          |

## Page scope and guardrails

Keep page-only aliases on that page's root in its colocated CSS module, referencing generated or semantic variables. For a genuinely distinct palette, author values in token sources, then bind them locally; Vision's `buildSeason` tokens are the existing example. Promote an alias to shared semantics only when unrelated features need the same role.

Never add hardcoded colors (including arbitrary Tailwind color literals), a new global CSS file, or a duplicate primitive. Extend the owning tokens, existing stylesheet or existing primitive instead.

## Checks

Run `pnpm --filter @buffalo/web verify:design-system` and `pnpm lint:workspace`. The UI audit scans `app/` and `src/`, including tests and handwritten theme CSS, for hex/rgb/hsl/oklch literals and existing architecture rules. `src/tokens/**` and `*.generated.*` artifacts are excluded; `hsl(var(--role))` and equivalent variable wrappers are allowed. The source ratchet rejects new or duplicated file/value/source-line findings; removals pass without refreshing the baseline.

`--update-baseline` explicitly accepts reviewed identities. A second guard compares each baseline category's occurrence total with merge-base/main; increases require branch commit trailers such as `UI-drift-growth: hardcoded-color +1 -- <reason>`. Rule names use hyphens. This shares the anti-slop growth helper and runs through workspace lint on every push. Lower totals pass freely. The global-file and duplicate-primitive rules still require review; the audit does not prove semantic reuse.
