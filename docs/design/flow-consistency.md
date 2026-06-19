# Flow consistency — does the journey read as ONE product?

A `/build-flow` + design-loop output (started 2026-06-18). The agent flow that
walks a whole user journey and checks design consistency from layouts to
components, then revises the safe drift.

## The agent flow (build-flow, additive mode)

- **Reused: `design-critic`** — per-surface verdict (is one screen slop). Unchanged.
- **Added (+1): `design-consistency-auditor`** (`~/.claude/agents/`) — the delta
  capability nothing covered: render an ORDERED set of routes and compare them
  against each other + the token/primitive system, emitting a ranked drift ledger
  (layout · elevation · component reuse · type · copy register · color · motion),
  each with a `file:line` and a reuse-a-primitive fix. Read-only.
- **Cut:** a separate flow-walker (folded into the auditor — it must render to
  compare) and a lead orchestrator (the main loop drives). No rebuild of design-critic.
- **Grade (separate eval):** "does it produce a located, honest, ranked ledger
  with no fabricated screens?" — passed: every drift carried a file:line + fix,
  coverage gaps were reported honestly, and it caught a wrong assumption (the
  buffalo-projects 404) rather than rubber-stamping.

## Join flow audit — verdict: TWO PRODUCTS GLUED AT A REDIRECT

Walked (public, plain dev server): landing `/` → `/join` → `/join?start=account`
→ the record page. The landing and the public record cohere (shared real
`RecordCard`/Bento register, nav, footer, mono-caps eyebrows, rationed blue).
`/join` — the one screen the whole funnel passes through — is a different app:
it lives under the `(auth)` route group with its own nav shell, re-implements the
composer, hand-rolls a record skeleton, and over-spends blue on the step rail.

### Drift ledger (ranked)
1. **Composer re-implemented, not reused.** Landing's `LandingComposer` (glass
   Material + 4 mode buttons + big CTA) vs `/join`'s `DropField` (flat textarea +
   small icons + tiny Add pill). `LandingComposer.tsx:113` vs `JoinDropStep.tsx`
   `composerBlock`. Fix: one shared composer primitive both mount. — **founder call**
2. **Record slot is a skeleton on /join, the real RecordCard everywhere else.**
   `JoinDropStep.tsx` `recordBlock` (ghosted bars) vs `HomeScreen.tsx:105` /
   `RecordBento.tsx` (real `RecordCard`). Fix: render `RecordCard` (forming/empty
   state) in /join. **Highest-leverage single fix.** — **founder call**
3. **/join wears a different nav shell.** `(public)/layout.tsx` nav (h-14, links,
   theme toggle, "Sign up") vs `(auth)/layout.tsx` nav (h-12 floating pill, logo
   glyph, no links, "Show your work"/"Start"). Fix: reconcile to one nav or match
   height/logo/label. — **founder call (global layout)**
4. **Blue over-spent on the step-rail chrome.** `JoinShared.tsx` painted the active
   index + done check + progress fill in `success` (brand blue) — the loudest blue
   in the flow, on chrome, and the bar fill violates PRIMITIVES §1 "never a surface
   fill." → **FIXED 2026-06-18:** rail indices/check → neutral foreground, track
   fill `bg-success`→`bg-foreground`. Privacy-lock blue left (a real trust signal).
5. **Four primary-CTA implementations across four screens** (hand-rolled h-12 glass,
   hand-rolled h-12 link, `Button` lg h-10, `AuthSubmitButton`). Fix: route all
   through `ActionButton`/`Button`, one height. — **founder call**
6. **Register flip:** landing band → /join drop band → /join account `FocusShell`
   card. Lower severity. Fix: keep the account step on `band`. — **founder call**
7. **(data/seed, not design):** the landing's three "See a live record" links →
   `/b/buffalo-projects`, which is a true 404 in dev (the product's own record
   isn't seeded; `jacobrhinehart` resolves). Publish/point to a real handle.

### Continuity wins (don't break)
- The real `RecordCard`/Bento register is shared by the landing hero and the public
  record — the load-bearing thread. Extend it to /join (drift #2), don't fork it.
- The `(public)` nav + footer + mono-caps eyebrow register are identical on landing
  and record. Reconcile the join nav toward this shell, not a third one.

## Not walked (needs the Firebase emulator + seeded login)
- `/app` and the authed join tail (account → first project → owner record, the
  BECOME synthesis) — redirect to sign-in on the non-emulator dev server.
- The drill-down project page `/b/[handle]/[project]` — no public project exists on
  the walkable records, so there's no instance to open. Drill-down audit deferred
  until a record with a public project (or the emulator + seed) is available.
