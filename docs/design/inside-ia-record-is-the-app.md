# Inside IA — "Your record is the app"

Decided 2026-06-15 via `/design` (Refinement arc, IA-level). Founder pick.
Supersedes the screen-first inside IA (a hub + projects list + opportunities
page + settings page) with an **object-first** one.

## The decision

The entire authenticated inside is built around **one object: the builder's
record**. What you *tend* is what you *send* — tend-mode and read-mode are the
same surface, flipped by a Preview toggle, not two addresses with two layouts.

This resolves the **two-homes defect**: today you tend the record at `/app`
(one layout) and view it at `/b/[handle]` (another). One object, one design,
two modes.

### What each core object becomes in the IA

| Object | Before (screen-first) | After (object-first) |
| --- | --- | --- |
| Record | split: `/app` hub vs `/b/[handle]` page | THE home object; one surface, tend ⇄ preview |
| Project | top-level nav destination (`/app/[projectId]`) | a **section** of the record; opens **in place** (deep link still works) |
| Work entry | buried (quick-log box + activity drawer) | a **visible section** — the self-fill log, first-class at last |
| Source / connection | a tab inside Settings | promoted to a **first-class section** ("what's feeding this") — the literal mechanism of "fills itself" |
| Vouch | scattered | a section of the record |
| Opportunity | peer nav item when unlocked | a **quiet lens that appears only when earned** (mission demotes it downstream) |
| Settings | catch-all incl. sources | shrinks to **account / privacy / danger only** |

### Navigation shape

The persistent left rail (rebuilt 2026-06-15, commit `b3ae3c32`) stops being a
list of *destinations* and becomes a **jump-rail of the record's sections**
(Identity · Projects · Work · Sources · Vouches), plus the Preview/Publish
control and the account footer. The "Projects" list in the rail becomes
jump-to-project-within-the-record, not navigation to a separate page.

### The tend ⇄ preview mechanic

One toggle in the record header switches between editable tend-mode and the
read-mode a stranger sees. The `VT_RECORD` view-transition continuity is
**already wired** between `/app` and `/b/[handle]` (see
[[journey_continuity_spine]]), so collapsing them is a finishing move, not a
rebuild.

### What it claims (hierarchy = positioning)

The ONE primary thing on the inside is **your record, alive and editable**.
That prominence claims what only this product can: the page you send *is* the
workspace you live in, and it fills itself. Craft concentrates on one
undeniable surface — directly on-mission (seen + belonging + craft; the
individual showcase must be undeniable first).

## Mobbin grounding (what each proves)

- [GitHub profile](https://mobbin.com/screens/464186ad-1522-44de-80cd-3d6c569fe181) — the canonical record-as-home: identity + pinned + contribution graph + activity, edited inline. Bar to clear.
- [Kit creator profile](https://mobbin.com/screens/115ad9ab-ad90-432c-ac8d-8d84c1214155) — the page in the center with a Customize/Pages/Configure rail; profile-as-product with view⇄edit in one surface.
- [Polywork "My Page" editor](https://mobbin.com/screens/5cc2cb31-2df4-4bcd-a345-e6af11df2571) — edit-in-place on the live page + "automatically pull in your content" + connected AI tools. Closest analog to the self-filling record. **Caveat: Polywork shut Jan 2025 — it failed on demand-side (no reason to maintain), not on this IA.** Steal the IA, not the retention model.
- [Contra portfolio](https://mobbin.com/screens/7f9aacb6-8b6e-4a77-90bd-fd1987d05a67) — identity rail + "Add Your Work" + inline AI bio; note Opportunities sits as its own item (a pattern we deliberately demote).
- [Linear project + properties panel](https://mobbin.com/screens/ab2adfed-739d-4f0a-a4bd-407c8b41fdcb) — the in-place object detail (properties + activity) we use for a project opening within the record.
- [Asana list + detail panel](https://mobbin.com/screens/afea59a1-d470-437b-b8a2-712a8f83cf01) — object opens in a slide-in panel without losing place; the in-place project mechanic.
- [FLORA profile](https://mobbin.com/screens/5cc2cb31-2df4-4bcd-a345-e6af11df2571) / [v0 profile](https://mobbin.com/screens/56610189-ecac-46da-891d-937ca14a9d4a) — dark, minimal record-as-home with "Set to Public" as a first-class action (the visibility/Preview control).

## Build sequence (this-week cut → full)

1. **This-week (the one screen to rebuild Friday):** turn `/app` into the
   record in tend-mode with the Preview toggle — same composition as
   `/b/[handle]`, editable, reusing the already-wired `VT_RECORD` morph. Proves
   the collapse with the least code.
2. Promote **Sources** out of Settings into a record section.
3. Make **Work (the self-fill log)** a visible section, not a drawer.
4. Convert **project** open from a route change to **in-place** expansion
   (keep `/app/[projectId]` as a deep link that opens the record at that
   project).
5. Demote **Opportunities** from nav to an earned lens.

**Fake door (cheapest test before full build):** ship the Preview toggle on
the current `/app` — one control that flips the existing hub into a read-only
mirror of `/b/[handle]`. If builders use it / it clarifies the model, the
collapse is validated before the deeper rework.

**Proof of life (the countable change):** a builder edits in tend-mode and
sends the link without ever visiting a separate "public page" URL — the
two-homes round-trip disappears from the path.

## Layer specialists to invoke next

- `design-ia-principles` — the rigorous ORCA object map + the section naming
  (Identity/Projects/Work/Sources/Vouches) before the surface redesign, if we
  want the object model audited rather than asserted.
- `design-layout-principles` / `design-engineering-emil` — once the IA is set,
  for the tend-mode composition and the in-place project panel craft.

## Open tension to watch

If real builders need a multi-project *management* surface (bulk tending, many
projects), a single record scroll could feel cramped — the in-place project
panel must carry that load. Re-promote a workspace/list view (Direction B) only
if that pain shows up with real users.
