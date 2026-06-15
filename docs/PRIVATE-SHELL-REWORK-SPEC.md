# Private Shell Rework — Implementation Spec

Single source of truth for reworking ALL authenticated/private-page routing in Buffalo Projects onto `/design` primitives. The nav model is DECIDED and not open for re-litigation: the global persistent left `SidebarDock` stays the app's PRIMARY navigation (workspace/console feel). We do NOT move to a framed-page or top-bar model. We rebuild the nav chrome on `/design` primitives and tokens.

Implementers follow this literally. Build the minimum the task requires. Do not add abstractions, configurability, or error handling for cases that cannot occur. Do not touch files outside your assigned scope. Do not commit or push — leave changes in the working tree.

---

## 1. DECISIONS (fixed, non-negotiable)

### 1.1 Sidebar approach — BESPOKE-BUT-TOKENIZED (do NOT build on Rail/RailItem)

`SidebarDock` and `MobileCommandBar` stay **bespoke shell components** that conform to `/design` tokens and motion. Do **not** rebuild them on top of `Rail` / `RailItem`.

One-line justification: `Rail` is an in-page context `<aside>` (only positioning affordance is `lg:sticky lg:top-5`, no `fixed`/full-height/left-edge anchor) and `RailItem` renders a plain `<div>` with no `href`, no button/anchor semantics, no accessible active state, and a hardcoded **success-green** active ring — so a global, fixed, full-height, link-driven, nav-selected-blue sidebar would have to override or bypass everything Rail decides, making Rail a fight rather than a help.

Consequence: **`Rail.tsx` and `index.ts` are NOT edited.** No one extends Rail for this work. Agent A owns the bespoke shell and pulls the SAME tokens so it visually conforms to `/design`:
- Elevated chrome look via `MaterialLayer tone="strong"` styling vocabulary (`border-glass-border-strong`, `bg-glass-fill-elevated`) for floating chrome ONLY (the mobile dock); the desktop rail is a flat `Surface`-family panel (hairline `border-border`, content bg, elevation by border step — no glass).
- Radii from tokens (`rounded-shell`).
- 44px touch rule (`min-h-11`) on mobile tap targets.
- Active nav state uses the **neutral-ink / rationed-blue** language (blue = `success` token `#2F73F0` rendered `blue[400] #4C86F4`), NEVER the success-green readiness ring and NEVER a filled tab. Blue marks selected/active/focus only.
- Focus is the one blue ring: `focus-visible` → `border-success` + `ring-2 ring-success/35` + `ring-offset-2 ring-offset-background`.
- Calm motion only: transition `background/border/color/opacity` ~150ms. No scale/translate on hover or press. No `animate-ping`/`animate-pulse`. Press feedback is a background-darken.

### 1.2 Mobile-dock offset — the EXACT shared literal

Both bars are `position: fixed`, `md:hidden`, pinned to `inset-x-3`. The primary `MobileCommandBar` (`sidebar-dock.tsx`) is `z-50`, anchored `bottom-3` (12px), measured height **56px** (`min-h-12` 48px target + `p-1` 8px), so its top edge sits at **68px**. The per-screen `MobileActionDock` (`Material.tsx`) is `z-40` and currently collides (renders behind the command bar at the same pixels).

FIX — the action dock floats ABOVE the command bar with a 12px gap. The single offset value is **80px = `5rem`**.

**Literal tailwind class string both agents implement (use this verbatim, no coordination needed):**

```
bottom-20
```

`bottom-20` = `5rem` = 80px = (12px command-bar anchor) + (56px command-bar height) + (12px gap). The action dock no longer carries its own `env(safe-area-inset-bottom)` term — the lowest element owns the home-indicator clearance.

Companion change for safe-area correctness (the stacked layout makes the command bar the lowest element, so it must own the safe-area inset): `MobileCommandBar` in `sidebar-dock.tsx` changes its anchor from `bottom-3` to:

```
bottom-[max(0.75rem,env(safe-area-inset-bottom))]
```

Do NOT introduce a shared TS constant file (`src/lib/mobileDock.ts` is NOT created). The two literals above are the contract; both are plain tailwind classes and the dependency is documented here. This keeps the partition disjoint and avoids a new shared module two agents would both have to touch.

- Agent A owns the `MobileCommandBar` anchor change (`bottom-3` → `bottom-[max(0.75rem,env(safe-area-inset-bottom))]`) because it lives in `sidebar-dock.tsx` (Agent A's file).
- Agent C owns the `MobileActionDock` offset change (`bottom-[max(0.75rem,env(safe-area-inset-bottom))]` → `bottom-20`) because it lives in `Material.tsx`... **EXCEPTION (see 2.1): `Material.tsx` is a ui-next primitive.** To keep the partition disjoint and avoid Agent C editing a shared primitive that the screens merely consume, **Agent A owns the one-line `Material.tsx` offset edit** (it is a single class swap on the `MobileActionDock` wrapper, conceptually part of the same dock-collision fix Agent A is already reasoning about). Agent C does NOT edit `Material.tsx`; Agent C only verifies the screens render correctly above the bar and updates the co-located `*.material.test.tsx` if structure changed. See the File Ownership Map for the binding assignment.

### 1.3 Dead code + legacy importer confirmations

- **AdaptiveNav + `isEditor` branch are DEAD — delete them.** There is no `/edit/` route anywhere; the only `/edit/` references are the `isEditor` guards themselves. `AdaptiveNav` is imported in exactly one place (`app/(authenticated)/layout.tsx`). Removing the editor branch orphans the component, so the file is deleted. `src/components/unified/` has no barrel re-exporting it.
- **Admin is the SOLE importer of legacy `@/components/page-shell`.** A repo grep returns exactly one hit (`admin/AdminDashboard.tsx`). Once admin migrates to the ui-next `PageShell`, `src/components/page-shell.tsx` has zero importers and is deleted.

---

## 2. FILE OWNERSHIP MAP (disjoint partition — no file under two agents)

| Agent | Owns (edit) | Deletes |
|---|---|---|
| **A — Sidebar shell** | `src/components/sidebar-dock.tsx` (both `SidebarDock` desktop rail + `MobileCommandBar`); `src/components/ui-next/Material.tsx` (ONE-LINE `MobileActionDock` offset swap only) | — |
| **B — Layout + dead code** | `app/(authenticated)/layout.tsx` | `src/components/unified/AdaptiveNav.tsx` |
| **C — Screen docks** | `app/(authenticated)/app/HomeScreen.tsx`; `app/(authenticated)/app/components/ProjectDetailScreen.tsx`; co-located `*.material.test.tsx` (only if structure changes) | — |
| **D — Settings nav** | `app/(authenticated)/app/settings/components/SettingsSidenav.tsx` | — |
| **E — Admin + legacy shell** | `app/(authenticated)/admin/AdminDashboard.tsx` | `src/components/page-shell.tsx` |
| **G — /design doc** | NEW `app/(public)/design/components/ShellNavDemos.tsx`; `app/(public)/design/page.tsx` (import + one `DocSection`) | — |

**Conflict resolution applied:**
- `Rail.tsx` / `index.ts` — NOT edited by anyone (decision 1.1). Removes any A/G contention over Rail.
- `Material.tsx` — assigned to **Agent A only** (the dock-collision fix is one cohesive change owned by the sidebar agent). Agent C consumes the primitive and verifies render but does NOT edit it. This keeps the ui-next primitive single-owner.
- `settings/page.tsx` — Agent D edits it ONLY if wiring must change. Per migration research, `SETTINGS_SECTIONS` / `SettingsSectionId` exports and the `onSelect`/`active` prop contract MUST stay unchanged, so `settings/page.tsx` should NOT need edits. Agent D leaves it untouched unless a prop signature genuinely changes; if it does, Agent D owns that edit (no other agent touches it).
- `Sections.tsx` — Agent G edits it ONLY if a shared `DocSection` notes helper is added; default is no edit (prose goes inside `ShellNavDemos.tsx`).

---

## 3. PER-AGENT EXACT CHANGES

### Agent A — Sidebar shell (`sidebar-dock.tsx` + one line of `Material.tsx`)

Rebuild the bespoke `SidebarDock` (desktop left rail) and `MobileCommandBar` on `/design` tokens. Do NOT import or use `Rail`/`RailItem`.

**`SidebarDock` (desktop persistent left rail):**
- Keep it `fixed`/full-height left-edge chrome that persists across routes (the existing shell contract — do not regress positioning).
- Flat `Surface`-family panel: hairline `border-border`, content background, elevation by border step. No glass on the desktop rail.
- Nav items: each is a real `<Link>` (route navigation), keyboard- and screen-reader-accessible, with `aria-current="page"` on the active route. Items land on the control-height line where they read as controls; tokenized spacing/radii.
- Active state: neutral-ink + rationed blue (`success` token) as a STATE signal (e.g. blue text/indicator), never success-green, never a filled tab. Rest/hover/focus per the state rubric.
- Focus-visible ring: `border-success` + `ring-2 ring-success/35` + `ring-offset-2 ring-offset-background`.
- Motion: 150ms `background/border/color/opacity` only. No hover scale/translate, no looping/pulsing.
- Icons: Lucide for nav identity/actions only (no filler art).

**`MobileCommandBar`:**
- Keep `fixed inset-x-3 ... z-50 ... md:hidden` and the `min-h-12` (48px) tap targets + `p-1` wrapper (56px total height is load-bearing for the dock offset math).
- CHANGE the bottom anchor from `bottom-3` to **`bottom-[max(0.75rem,env(safe-area-inset-bottom))]`** (this bar is now the lowest fixed element and owns home-indicator clearance).
- Tokenize: `border-border`, `bg-card/95`, `rounded-shell` (already present); active item uses rationed-blue active language, focus ring as above.

**`Material.tsx` (ONE line — `MobileActionDock` wrapper):**
- Change `bottom-[max(0.75rem,env(safe-area-inset-bottom))]` to **`bottom-20`** on the `MobileActionDock` wrapper class. Drop the `env(safe-area-inset-bottom)` term here (the command bar below now owns it). Leave `z-40`, `inset-x-3`, `gap-2`, `rounded-shell`, `p-2`, `md:hidden` unchanged. This is the entire `Material.tsx` change.

**Tests:** Update any co-located `sidebar-dock` test that encodes the OLD nav structure/active classing. Do not contort code to satisfy a stale test that encodes the pre-rework nav — rewrite the assertion to the new structure. If a `Material.tsx` co-located test asserts the old `bottom-[max(...)]` string on the action dock, update it to `bottom-20`.

### Agent B — Layout + dead code (`layout.tsx`)

- Delete the import `import { AdaptiveNav } from "@/components/unified/AdaptiveNav";` (line 8).
- Delete the const `const isEditor = pathname.startsWith("/edit/");` (line 19).
- Delete the entire editor branch (the `if (isEditor) { return (<><AdaptiveNav />...</>) }` block, ~lines 101–109). The function falls through to the standard `SidebarDock` + `MobileCommandBar` return.
- Confirm no remaining `isEditor` references in the file.
- **Delete the file** `src/components/unified/AdaptiveNav.tsx`. If `src/components/unified/` is now empty, leave the dir as-is unless a barrel exists (none does).

**Tests:** none expected; if a layout test asserts the editor branch, remove that assertion.

### Agent C — Screen docks (`HomeScreen.tsx`, `ProjectDetailScreen.tsx`)

These screens render `MobileActionDock` (the per-screen action dock). The offset fix lives in the primitive (Agent A). Agent C's job:
- VERIFY each screen's `MobileActionDock` usage still passes the correct `actions` and renders correctly stacked ABOVE the command bar (no other dock-positioning classes should be hand-applied at the call site; if a screen passes a `className` that overrides `bottom-*`, remove that override so the primitive's `bottom-20` governs).
- Do NOT edit `Material.tsx`.
- Update co-located `*.material.test.tsx` ONLY if the screen's dock structure/props change. If a co-located test asserts the old dock bottom offset at the screen level, update or remove that assertion (the offset now lives in the primitive, tested via Agent A's path).

### Agent D — Settings nav (`SettingsSidenav.tsx`)

Tokenize the hand-rolled rail to the `/design` active/focus language WITHOUT switching to `Rail`/`RailItem` (consistent with decision 1.1 — keep it bespoke + tokenized; the existing `Surface as="nav"` + `<ul>` structure is acceptable shell vocabulary).

- Preserve the six sections EXACTLY (`SETTINGS_SECTIONS`): `account`→"Account", `profile`→"Identity", `sources`→"Connections", `privacy`→"Visibility", `notifications`→"Notifications", `danger`→"Danger zone".
- Preserve the sticky/responsive layout: `sticky top-4 ... lg:w-[220px] lg:shrink-0 lg:self-start ...` on the wrapper and the `<ul>` orientation flip (`flex gap-1 lg:flex-col lg:gap-0.5`).
- Active state: keep `aria-current` driven by `s.id === active`; restyle the active treatment to the neutral-ink + rationed-blue language (selected = blue state signal, not success-green, not a green readiness ring). Use semantic tokens (`bg-muted`, `text-foreground`, `ring-ring/25` etc.) — NEVER hardcode hex/rgba.
- Preserve danger-zone styling as an explicit per-item override: active danger = `text-destructive ring-destructive/30`; inactive danger = `text-destructive/80 hover:text-destructive`.
- Focus-visible ring: the one blue ring (`ring-2 ring-success/35` family).
- Keep `SidenavProps` (`active`, `onSelect`) and the `SETTINGS_SECTIONS` / `SettingsSectionId` exports UNCHANGED so `settings/page.tsx` keeps working. Do NOT touch `settings/page.tsx`.

**Tests:** update co-located settings-sidenav test only if active-class assertions change.

### Agent E — Admin + legacy shell (`AdminDashboard.tsx`)

Migrate from legacy `@/components/page-shell` to ui-next `PageShell` + `PageHeader`.

- Remove `import { PageShell } from "@/components/page-shell";` (line 15). Fold `PageShell` (and add `PageHeader`) into the existing ui-next import (line 16, already importing `ConfirmDialog, Filter, Surface` from `@/components/ui-next`).
- Rewrite the shell call (legacy lines ~210–222) from:
  ```tsx
  <PageShell title="Admin" subtitle={<...operational pill...>} maxWidth="6xl">
  ```
  to the ui-next form:
  ```tsx
  <PageShell
    contentClassName="max-w-6xl"
    header={
      <PageHeader
        title="Admin"
        description={
          <span className="inline-flex items-center gap-2">
            <span aria-hidden className="inline-block size-2 rounded-full bg-success" />
            <span>Platform operational</span>
          </span>
        }
        className="mb-8"
      />
    }
  >
  ```
- Mappings: `title` → `PageHeader title`; legacy `subtitle` ReactNode (operational status pill) → `PageHeader description`; `maxWidth="6xl"` → `contentClassName="max-w-6xl"`. No `action`/`actions`. The status dot uses `bg-success` (token), not a hardcoded color.
- VERIFY before assuming: ui-next `PageHeader description` accepts a ReactNode (settings passes a string). If it only accepts a string, wrap appropriately or render the pill via a slot the real `PageHeader` API supports — do not invent a prop.
- Everything inside the shell (the `Surface` tab strip and content, lines ~224–322) stays as-is.
- **Delete** `src/components/page-shell.tsx` after the migration (zero importers remain). Belt-and-suspenders: re-grep `page-shell` (no trailing quote) before deleting.

**Tests:** update admin test only if the header structure assertions change.

### Agent G — /design doc section (`ShellNavDemos.tsx` + `page.tsx`)

Document the rebuilt private app shell on `/design`. Render REAL primitives, never static mockups. Do NOT edit `Rail.tsx`/`index.ts`/`Material.tsx`/`sidebar-dock.tsx` — render the live components as consumers.

**New file** `app/(public)/design/components/ShellNavDemos.tsx`, following the `ShellDemos.tsx` / `ProductDemos.tsx` pattern exactly:
- First line `"use client";`.
- Leading block comment naming what the section proves.
- Import the real primitives from `@/components/ui-next`. The desktop story renders the flat `Surface`-family rail vocabulary; the mobile story renders the live `MobileActionDock` (floating glass `Material`). If `SidebarDock`/`MobileCommandBar` can be rendered statically here, prefer showing the real shell; otherwise demonstrate the rail cell vocabulary and the dock.
- Local `DemoLabel` helper: `<p className="eyebrow-strong">{children}</p>` (each demo file declares its own copy).
- Export a single named `export function ShellNavDemos()` returning `<div className="space-y-10">…</div>`; each block is `<div className="space-y-3">` with a `DemoLabel`, the live component, and an optional `<p className="max-w-[60ch] text-[13px] leading-relaxed text-foreground-secondary">` rationale.
- The contract this section proves: **desktop rail = flat Surface (no glass), persistent/full-height, link items with neutral-ink + rationed-blue active state, the one blue focus ring; mobile dock = floating glass Material, `md:hidden`, thumb-zone, stacked above the command bar (`bottom-20`).**

**Wire into `page.tsx`:**
1. Add import alongside the others: `import { ShellNavDemos } from "./components/ShellNavDemos";`
2. Add a `DocSection` in `DesignPage()` near the existing `surfaces-shell` block (the shell cluster):
   ```tsx
   <DocSection
     id="shell-nav"
     eyebrow="App shell"
     title="Sidebar rail and mobile nav"
   >
     <ShellNavDemos />
   </DocSection>
   ```
- `id` MUST be unique — use `shell-nav` (the existing shell section is `surfaces-shell`). `DocSection` is already imported in `page.tsx`; do not modify `DocSection` itself.
- Edit `Sections.tsx` ONLY if you add a shared notes helper (default: prose lives inside `ShellNavDemos.tsx`, so no `Sections.tsx` edit).

---

## 4. /DESIGN DOC SECTION PLAN

- **Section id:** `shell-nav`
- **Eyebrow:** `App shell`
- **Title:** `Sidebar rail and mobile nav`
- **Renders:** the private app shell navigation contract — desktop persistent left rail (flat `Surface`, hairline border, link items, neutral-ink + rationed-blue active state, the single blue focus ring, calm 150ms motion) and the mobile floating dock (`MobileActionDock` as floating glass `MaterialLayer tone="strong"`, `md:hidden`, thumb zone, stacked `bottom-20` above the `z-50` command bar). Both rendered as live components.
- **page.tsx wiring:** add `import { ShellNavDemos } from "./components/ShellNavDemos";` and the `DocSection` block shown in Agent G's section, slotted adjacent to `surfaces-shell`.

---

## 5. GLOBAL UI RULES (apply to every agent)

- Import primitives from `@/components/ui-next`; tokens from `@/tokens` / `@/tokens/brand`.
- NEVER hardcode hex or `rgba()` in route/component files — use semantic tokens (`foreground`/`background`/`muted`/`border`/`card`/`ring`/`foreground-secondary`/`success`/`destructive`).
- Use `Surface`; never resurrect `GlassCard`. Glass (Material / backdrop-blur) is ONLY for floating chrome (the mobile dock), never on cards/content/the desktop rail.
- No card-in-card. No pulsing affordances (no `animate-ping`/`animate-pulse`). Motion marks real state then settles; blue is the single rationed signal.
- Lucide icons for controls/nav/source identity/actions only, never filler art.
- Do not commit or push. Leave changes in the working tree. Update co-located tests when you change a component's structure; do not contort code to satisfy a stale test that encodes the old nav.
