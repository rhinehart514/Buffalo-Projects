---
name: design-system
description: How Buffalo Projects' web design system is structured, its conventions and its rules. Read before building or changing any UI in apps/web.
---

# Design system

Paths are relative to `apps/web`. The look is the lake foundation: a cool grey-blue field, white raised planes, one blue. Controls are 40px high with a 12px radius, tags 6px, frames 24px. The pen.dev file `output/design-system/buffalo-design-system.pen` is the reference for new and reworked screens (read it only through the pencil MCP); the code is what ships, and where the two disagree the code wins until someone changes it.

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

## Where things live

- Index: `src/components/INDEX.md`, kept complete by `index-in-sync`.
- Composition guide, token tiers, modes and the parity tools: `DESIGN.md`. Values mirrored for people: the root `DESIGN.md`.
- Tokens: `src/tokens/source/*.tokens.json`, compiled by `scripts/build-tokens.mjs`.
- Class lint: outtrue in `oxlint.design.config.ts`, run by `pnpm lint:design-system` (in `scripts/check` and pre-commit), debt per file in `scripts/design-system-baseline.json`. After a fix, `pnpm lint:design-system:baseline` records the lower count.
- CSS, token and architecture audit: `pnpm verify:design-system` (`scripts/audit-ui-drift.mjs`, `scripts/audit-ui-drift-tokens.mjs`).

When corrected on something this file does not cover, add the "not X, use Y" line here in the same change. A rule broken twice becomes a lint rule or an audit check whose message names the fix.
