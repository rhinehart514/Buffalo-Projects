# Elevation — internal project page → bubbly register (register-coherent)

**Date:** 2026-06-16
**Arc:** Elevation (finished surface, creative leap on top)
**Surface:** `app/(authenticated)/app/[projectId]` → `ProjectDetailScreen.tsx`
**Frequency class:** return surface (a builder tends a project here) → the
ambitious move is *calm warmth*, not spectacle. Confirmed by the founder's own
guardrail: "too much logging makes it feel everything has to be logged."

## The load-bearing move

Shift the **register** from flat-OSS-telemetry (8px corners, depth = hairline)
toward **Apple-bubbly** (soft radius, ambient depth on objects, tactile),
delivered **register-coherently** so it does not break the two-register
elevation contract (`PRIMITIVES.md §0a`): *content objects feel alive; shells
and ordinary buttons stay calm.*

Hierarchy decision and what it claims: the **work log is the soul** but is
treated as a *quiet bubbly ledger*, not a tracker — the existing record is the
hero, the act of logging is available but never demanded. The claim a viewer
should read: "this person's shipped work is real and tended," not "this is a
productivity tool with a quota."

## What shipped (this pass)

- **Radius softened globally** (token-level, register-neutral): `--radius-card`
  0.5→1.125rem (8→18px), `--radius-shell`→1.25rem (20px), panels/overlays→1rem
  (16px); controls/inputs kept at 0.75rem (12px) and badges at 0.5rem (8px) so
  form controls and chips don't read as pills. Both theme blocks in
  `globals.css`.
- **Two ambient-elevation tokens** added to `tailwind.config.ts`: `shadow-card`
  (resting lift) and `shadow-lift` (hover/raised), tuned low+wide for the dark
  default. For *content objects only*, per §0a.
- **Work log = quiet bubbly ledger** (`ProjectDetailScreen.tsx`):
  - Entry rows are now soft tiles with a calm-at-rest / hover-lift treatment
    (no resting shadow — a *list* of shadowed cards reads heavy).
  - **Source/actor promoted to a first-class badge tile** (was the smallest
    gray element on the row; it is the un-fakeable provenance layer, so it
    leads the row).
  - Per-entry actions (Edit / Vouch / Public) **demoted to hover-reveal** —
    visible on touch (`@media(hover:hover)` gate), revealed by keyboard
    `focus-within`, so still reachable.
  - Composer **quieted**: muted fill, ghost add button, calmer placeholder
    ("Log an update…").
  - **Running "Entries N" count removed** from Details — the quota tell.
  - Hero identity card (the singular focal object) gets a resting `shadow-card`
    locally — alive without touching the shared Surface shell.

## Follow-up fix — the Record rail scroll (2026-06-16)

The right rail (`lg:sticky lg:top-24`) wasn't pinning on scroll. Cause:
`PageShell`'s root was `overflow-hidden`, which establishes a scroll
container and silently breaks `position: sticky` on descendants. Fix:
`overflow-hidden` → `overflow-clip` (clips identically, but is NOT a scroll
container, so stickiness falls back to the viewport). One-word change in a
shared primitive — fixes sticky on every `PageShell` page. Confirmed live in
the served CSS bundle (`overflow:clip` present; bundle healthy at 220KB).

## What was deliberately NOT done (anti-gilding gate)

- No velocity graph / progression chart — chrome that amplifies the
  "log everything" pressure; doesn't change what a viewer *believes*.
- No global shadow on `Surface raised` and no spring-press on every `Button` —
  the founder's first pick ("full global") was dialed back after surfacing that
  it overturns the same-day §0a/§1 contract. Objects lift; shells + ordinary
  buttons stay calm. (Founder chose register-coherent over full-global.)

## Mobbin references (ceiling) — by URL, with what each proves

- Beli profile — https://mobbin.com/screens/fa5ae271-1fb8-4e3e-b3e7-929b58eb444b
  and taste profile — https://mobbin.com/screens/a781ec47-ae86-43c1-b6c7-22188056138b
  : the bullseye — a *person's record* made bubbly + celebratory; stats mean
  something, not raw counts.
- komoot profile — https://mobbin.com/screens/a93ef0fb-2385-432c-9205-682ec544f0a6
  (empty state — https://mobbin.com/screens/97f2d174-a803-4f1c-a994-288943f8b1c7):
  soft warm stat tiles that survive an all-zero / early record.
- Apple Journal — https://mobbin.com/screens/4b5c4cd3-7a7e-4e31-a54d-456f3b009b37
  : progression as a warm scrapbook of moments, never a tracker — the answer to
  the logging-pressure worry.
- Headspace activity history — https://mobbin.com/screens/1e9d4ea9-ac70-4529-abec-b5c4b499cd1c
  : a calm timeline thread, gentle not productivity-coded.
- pliability — https://mobbin.com/screens/b6a930bd-b25d-4129-a8e4-234b5a63182d
  : proves bubbly works in dark (our default).
- Spline updates — https://mobbin.com/screens/360d05db-d417-4f90-a5c3-8160592e9cdd
  and Amplitude release timeline — https://mobbin.com/screens/390e83c3-d95f-4e11-a613-eba4504372ec
  : the builder's-changelog ceiling.
- Linear project (anti-reference) — https://mobbin.com/screens/e91bee36-887c-4ad9-8be7-8d0475e84aa7
  : the cold tool register we deliberately walked away from.

## Primitives touched / logged

- Radius scale + `shadow-card`/`shadow-lift` tokens — logged in `PRIMITIVES.md
  §0a` (Bubbly register update 2026-06-16). Two-register doctrine unchanged.
- `Surface` / `Button` — left at their flat/calm contracts (reverted after the
  register-coherent pick).

## Layer specialists invoked

None this pass (stayed inside the Elevation arc). **Deferred to a fresh run:**
the spring-press motion language for the expressive register + ActionButton is
genuinely motion-craft → route to `design-motion-principles` (never chain
arc→specialist in one pass).

## Proof plan

Judged on render, by the founder (taste is his; AI reads bubbly feel worst off
code). Render `/app/[projectId]` on the dev server with the seeded login.
Forward/send proof: the page reads as a *tended record* a builder would send
unprompted — not a tracker. Open follow-up: the cover-band decision (shrink to
an app-icon tile / generate a real cover / soft tinted gradient) was scoped but
not picked — next pass.
