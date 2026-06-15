# TASK.md — Redesign, surface by surface

> **What this is (2026-06-15).** A working plan for the in-progress redesign,
> walked **one surface at a time**. The old layer-by-layer foundation tracker is
> retired — its premise ("architecture is settled, only harden") no longer
> holds. We are changing the register, and the design POV itself is moving.
>
> **Nothing is locked.** Components and primitives can be *elevated* at any time.
> `PRIMITIVES.md` and `DESIGN.md` are **inputs, not a cage** — when a surface
> needs a better primitive (a real `Composer`, a folder card, a light/dark
> token, an elevated `Card`), build it and let the contract docs follow. Record
> the elevation in §3 so the system stays coherent. The bar is the rendered
> surface, judged by the founder — not conformance to a frozen contract.

---

## 0 · The north star this redesign serves (re-centered 2026-06-15)

The enemy is **invisibility** — people build here daily and the work isn't
seen; events die. The job is to make a builder's work **seen** and make them
feel **part of a visible Buffalo builder culture** (showcase + belonging),
not job-routing. Opportunity is downstream, never the pitch. The moat is
**craft** — how it *feels* — not feature count. See `MISSION.md` (re-centered
2026-06-15).

So the bar for every showcase surface below is one question: **could a
builder screenshot this and be proud to send it, and would a stranger
believe this person ships?** *Undeniable* = a stranger can't dismiss it and
the owner can't wait to share it. Sequence: nail the **individual** showcase
first; the collective "what Buffalo is building" view lights up only once
there are enough real builders that the number isn't embarrassing.

Guardrail: belonging is earned by **shipped work, never by engagement** — no
follower/like/vanity mechanics; every signal traces to a real artifact.

> **This plan is continuously updated, never hard-scoped.** Surfaces below
> are walked one at a time, loosely. The deeper per-surface craft instrument
> — levers + the exact Mobbin MCP pulls to run on each page — lives in
> `docs/design/page-craft-ledger.md`, deepened **just-in-time** when you
> actually work a surface, not pre-specced for all 27. This file (§4) is the
> loose status tracker; the ledger is the per-page craft detail. The taste
> call is the founder's, made by looking at the rendered page — not an AI
> verdict.

---

## 1 · The register we're building to (decided, still open to elevation)

Direction **B**, shipped on the landing and the reference the rest matches:

- **Oversized, confident Geist type** carries each surface. Editorial, calm,
  lots of air — not a generic-dark-AI hero (no glow, no gradient orbs, no
  hero+input+card-panel slop). Anti-slop comes from **structure, not effects**.
- **Light AND dark.** Both are first-class via scoped tokens (`.landing-light`
  light scope vs `.dark`), with a persisted toggle in the shared shell. *This
  supersedes the retired "dark-only" rule.*
- **Artifact-agnostic.** A resume, a folder, a doc, a screenshot, a civic or
  hardware project sit **equal** to a repo. Never code-first. The record is
  **folders of evidence** (the dossier you send), not a feed of links.
- **Semantic tokens only** — no hardcoded color anywhere (a lint rule enforces
  it). Buffalo blue stays **rationed**: live / active / done / focus.
- **Motion settles, never loops**; every motion has a reduced-motion path.
- **Buffalo identity** stays — never de-Buffalo the copy or the place.

Reference board (anti-slop, anchored to "a record you send"):
Are.na · Teenage Engineering · PostHog · Mercury · Rauno.me · Cosmos
(captured under `/design/languages`, temporary — fold into `/design` or delete
once the system settles).

---

## 2 · The shared public shell — DONE

- [x] `PublicShellNav` + `PublicThemeProvider` + `PublicShellFooter`
  (`src/components/public/`); `PublicNav` now re-exports the shell nav. One nav,
  real IA, renders in both token scopes.
- **Nav IA:** For builders (`/`) · Developers (`/developers`) · Agents
  (`/agents`) · Sign in (`/signin`) · **Show your work** (`/join`) · light/dark
  toggle. *(No Mentors link — that concept moves into the join flow.)*
- **Footer IA:** Privacy · Terms · Design · Developers.
- Theme: provider applies the light/dark scope to the public subtree; toggle
  persists to `localStorage`, default light.

---

## 3 · Primitives in flight — elevate freely, log it here

The redesign promotes one-off surface code into real primitives. Track each so
`ui-next` + `/design` stay the source of truth.

- [~] **`Composer`** — the paste→assemble instrument. Lives inline on the
  landing today; promote to `ui-next` (also used by `/join`). Wire the live
  assemble-in-place (paste → folders build in view).
- [~] **`DropField`** *(founder WIP)* — drop a resume / folder / file. Pairs with
  the Composer so the hero accepts dropped artifacts, not just routes to `/join`.
- [ ] **`RecordCard` / folders** — the record as folders of evidence (the
  landing teaser is the seed). The artifact-agnostic object that recurs on `/`,
  `/join`, and `/b/[handle]`.
- [x] **`Display`** — oversized display type scale (`ui-next/Display.tsx`).
- [x] **Public shell** — nav / footer / theme provider (see §2).
- [x] **Motion gestures** (2026-06-15) — the four sanctioned gestures codified as
  `GESTURES` in `lib/animations.ts` (composing the intent tokens, no new timing),
  `@/components/motion` (`CatchList`/`CatchItem`/`TrustMarker`, `Reveal`/
  `RevealStat`/`ThroughLine`, `PresenceFlash`), `@/lib/continuity` (the
  `viewTransitionName` convention), and `TheField` `flashKey`. Rendered on
  `/design` ("The four sanctioned gestures"). Applied to landing, `/b`, `/app`.
  The feeling = work **caught and settled**, not celebrated.
- [ ] **`Card` / `Surface` for light** — confirm the flat-object + hairline
  language reads right in the light scope; elevate if depth is needed (a
  conscious POV call, not the retired dark-only glass rule).
- [ ] **`TheField`** — sanctioned generative surface; decide if it has a role in
  the new light register or stays a dark-only accent.

> Decision posture: prefer elevating a shared primitive over a per-surface
> reskin. If two surfaces want the same thing, it's a primitive.

---

## 4 · Surfaces — the spine of this plan

Status: `[x]` to the register · `[~]` in progress · `[ ]` pending.

### Public
- [x] **`/` Landing** — Direction B shipped (oversized headline, paste tool,
  artifact-range line, folders teaser, light/dark via shell). *Open:* live
  paste→assemble, real folder data, any lower bands.
- [ ] **`/join`** — the activation surface / the **wow** (paste → watch it
  synthesize → reveal → curate → claim). Rebuild to the register; the parked
  **mentors** concept folds in here. Highest-value surface after the landing.
- [ ] **`/b/[handle]` + `/[project]`** — the record / work page (the thing you
  send). Folders of evidence, artifact-agnostic, light/dark, lead with the
  strongest artifact; identity supports the work.
- [x] **`/developers`** — exhaustive CLI / MCP / JSON reference. Rebuilt to the
  register (2026-06-15); content/tables preserved, light/dark via the shell.
- [x] **`/agents`** — how an agent reads a record (JSON twin · MCP · project.md).
  Rebuilt to the register (2026-06-15); live twin demo + facts preserved.
- [ ] **`/design`** — the showcase. Must reflect the **elevated** system
  (light/dark, the new primitives), not the old contract.
- [ ] **`/legal/privacy` · `/legal/terms` · `/signin` · `/vouch/[token]` ·
  `/invite/[token]`** — register pass (restraint anchor).
- [—] **`/mentors`** — PARKED → join flow. Do not build as a public page.
- [—] **`/events` · `/targets`** — severed GTM assets (own headerless route).
  Leave unless explicitly reopened.

### Authenticated
- [ ] **`/app`** hub — project-centric; steady vs sparse; owner toolbar; ambient
  presence. Decide light/dark posture for the authed app (may stay dark).
- [ ] **`/app/[projectId]`** — expanded project detail.
- [ ] **`/app/opportunities`** — locked · unlocked · empty (BETA).
- [ ] **`/app/settings`** (connections / self-fill) · **`/app/projects/new`**.
- [ ] **`/edit/*`** — owner edit surfaces.

Each surface, when rebuilt: does its unique layout / hierarchy / rhythm read
right at **desktop + mobile**, **steady + sparse**, **light + dark**? Judge by
rendering, not a checklist.

---

## 5 · Decisions log (reversible, but currently in force)

- **Direction B** is the register (oversized type, light/dark, anti-slop,
  artifact-agnostic, folders). 2026-06-15.
- **Light + dark both**, toggle in the shared shell. Supersedes dark-only.
- **Mentors → join flow**, not a standalone public page.
- **Anti-slop = structure, not glow** — rejected soft-material/depth and the
  reskinned-ledger rounds as AI slop; the win was changing the *skeleton*.
- **Brand tone is unresearched** — headline copy ("What are you building in
  Buffalo?") is a placeholder; a real Buffalo-grounded tone study is its own
  task. No slogans.

---

## 6 · Carry-over facts (still true — don't relearn)

- **Token pipeline:** color + scale compile from W3C DTCG source
  (`src/tokens/source/*.tokens.json`) via Style Dictionary (`pnpm tokens:build`).
  Never hand-edit generated files; edit the JSON and rebuild. Neutrals authored
  in OKLCH; blue `#2F73F0` source, `#4C86F4` rendered on near-black.
- **The rubric (per surface/primitive):** states (rest/hover/focus/active/
  disabled/loading/error/empty) · variants+sizes documented on `/design` ·
  tokens-not-hex · a11y (keyboard, visible focus, ARIA, APCA) · responsive
  (≥44px touch) · motion settles + reduced-motion · **adversarial screenshot
  critique** is the real gate.
- **Seed data:** `pnpm emulators` → `pnpm seed:emulator` → `pnpm dev:emulator`;
  sign in `dev@buffaloprojects.test` / `BuffaloDev1`. Check published/empty via
  the JSON twin `/b/[handle]/json` (dynamic pages stay HTTP 200).
- **Motion runtime constraint:** the app's `LazyMotion` runs `domAnimation` in
  **`strict` mode** — use `m.*` (never `motion.*`) and no framer `layout`
  animations (Catch is pure transform+opacity), or it throws at runtime.
- **Known pre-existing (not redesign work):** `DropField.tsx` unused-var
  typecheck error (WIP); `assert-launch-surface.mjs` is stale vs the
  `app/manifest.ts` migration (looks for `public/manifest.json`).

## 7 · Not-design follow-ups
- [ ] Founder: **publish builder #1** (dogfood gate — page server-renders at
  `/b/jacobrhinehart`; real projects exist but are **private** → one visibility
  toggle).
- [ ] Env: `GOOGLE_CLIENT_*`, `LINEAR_CLIENT_*`, `CHANGEDETECTION_WEBHOOK_SECRET`.
- [ ] Generate visual-regression baselines + browser-critique `/design` before
  any merge.
