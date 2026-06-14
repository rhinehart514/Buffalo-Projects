# TASK.md — Buffalo Projects build checklist (standalone)

> **New here? Read this whole top section first.** This file is built to be
> operated from a cold start — a fresh agent with no prior context can execute
> from it. Tags: `[NEW]` net-new · `[EXT]` extend existing · `[DEL]` delete.
> Each task notes what it **replaces** where relevant.

---

## 0 · Orientation (read before touching anything)

**What the product is.** Buffalo Projects is a living record of what a Buffalo
builder has actually shipped. A builder dumps scattered work once → it's
synthesized into a structured record → the builder's own AI agent keeps it
current → it routes them to fitting Buffalo opportunities. You send it like a
resume, but it proves itself and stays current.

**The core loop (every task serves one turn of this):**
dump → synthesize into a record → agent keeps it warm → route to opportunities
→ apply as yourself → build more → record deepens.

**Canonical docs — read the ones relevant to your task:**
- `structure.md` — the spine: central call, core nouns, the three jobs.
- `SYNTHESIS-SESSION.md` — full behavior spec for every build + the roadmap.
- `REDESIGN-VISUAL.md` — the two visual anchors (wow + calm registers).
- `DESIGN.md` — visual doctrine; **wins on any visual conflict.**
- `BUILD-MANIFEST.md` — scope rationale (the "why" behind this checklist).
- `AGENTS.md` — repo contract (routes, namespaces, commands, boundaries).
- Memory index: `~/.claude/projects/-Users-laneyfraass-Buffalo-Projects/memory/MEMORY.md`

**Before any UI work:** invoke the `buffalo-design` skill (loads tokens, motion,
the anti-generic blocklist). Never hardcode hex/timing — import tokens from
`apps/web/src/tokens/` and motion from `apps/web/src/lib/animations.ts`.

---

## 1 · Hard rules (do not violate — these are decided, not preferences)

- **Honesty line.** Every motion ties to a REAL state change, then SETTLES.
  No fake "Analyzing…"/"Building…" spinners, no looping ambient animation, no
  pulsing dots as "intelligence." Synthesis is computed server-side FIRST, then
  choreographed — so every revealed card is a real result.
- **No meters.** No completion %, no streaks, no points, no progress rings,
  EVER. Maturity is communicated as warm recognition ("your record's deep enough
  now") — never a bar. Gamification is explicitly rejected.
- **Blue is rationed to truth.** Brand blue `#2F73F0` appears ONLY for
  live/done/selected/agent-just-wrote. Primary buttons are neutral ink. No
  gradients, no neon.
- **No filler.** Missing content renders as NOTHING on public surfaces (a sparse
  record gets a smaller honest page), or ONE clear next step on owner surfaces.
  Say each fact once (a count lives in exactly one place).
- **Wholesome tone.** Crowd is left-skewed/early. Being early = chapter one,
  never bottom-of-ladder. No ranking/scoring of a builder's work. Treat a humble
  user by the weight of their work, not their self-rating.
- **Never fabricate.** A fabricated project or opportunity is fatal to a trust
  product. Engine prompts use flat JSON + faithful extraction; the reveal asks a
  question rather than invent a persona (`needsQuestion`).
- **Generate = INWARD** (raw dump → structured record), never outward
  resume-export (that's the commodity we reject).
- **Commits never credit Claude/AI.** Clean human attribution always.
- **Public copy** = concise, exciting, plain English; product name is always
  "Buffalo Projects" (never "Buffalo"); never lead with "free".

**Verify bar (the gate for "done"):** render the surface in a real browser at
desktop + mobile, screenshot it, critique adversarially against `DESIGN.md`
(does it read as Modal/Linear/Vercel/Read.cv-grade telemetry, or a generic dark
template?). Check steady AND sparse state. Then `node apps/web/scripts/assert-
launch-surface.mjs` (from `apps/web`) + typecheck must pass. Lint is the floor,
screenshot-critique is the bar. Note: dynamic pages never return a true HTTP 404
(Next streaming keeps status 200) — check published state via the JSON twin
`/b/[handle]/json`, not the HTML page.

---

## ✅ PHASE 0 — this week, ~$0 (do FIRST; unblocks GTM + trust)

- [ ] **Publish builder #1** — founder action, ~30 min, existing flow. NOT code.
      The binding GTM blocker. Verify live via `/b/jacobrhinehart/json` (must
      return a real, non-empty record, not 404).
- [x] `[NEW]` Deadline-passed cron over the `deadline` field in
      `apps/web/src/data/buffalo-opportunities.ts` (date math, no LLM, no schema
      change). Flips past-deadline listings out of "open."
- [x] `[EXT]` Add `lastVerified` per listing + render the stamp on each opportunity.
- [x] `[NEW]` Grants.gov `search2` ingest (federal/SBIR slice; no auth;
      normalize → `Opportunity`).

---

## PHASE 1 — synthesis session + calm-register foundation (the big build)

### 1A · Synthesis engine (server-side)
- [x] `[NEW]` `/api/builder/synthesis` (orchestrates the 3 prompts + writes).
      **Replaces:** the 1-input→1-project, no-clustering behavior in the join flow.
- [x] `[NEW]` Cluster prompt — Gemini-flash, flat JSON, lean-merge → `projects[]`
      with `sourceItemIds`.
- [x] `[NEW]` Through-line/identity prompt — strong Claude, flat JSON,
      register-scaled, `needsQuestion` valve.
- [x] `[NEW]` Framing-variations prompt — Gemini-flash (build/impact/growth).
- [x] `[NEW]` Senior "point at a site" body read (fetch + readability; LinkedIn
      soft-fallback). **Replaces:** OG-tags-only URL handling for the senior path.
- [x] `[NEW]` Per-project provenance shape (`sourceItemIds` on Project).
- [x] `[NEW]` Model wiring + cost guards (Gemini-flash bulk; Claude for through-line).

### 1B · Cinematic flow UI (desktop scroll, auto-play, always skippable)
- [x] `[NEW]` `<SynthesisScroll>` shell (scroll-snap, compute-driven advance, Skip).
- [x] `[EXT]` Beat 1 — paste (extend `JoinWorkStep.tsx`; fire synthesis on submit).
- [x] `[NEW]` Beat 2 — slider + intent (hairline Slider, intent Chips).
- [x] `[NEW]` Beat 3 — watch it work (split column, card `pop`, blue span-flash on
      real read, provenance Badges). **Replaces:** the quiet extract→preview.
- [x] `[NEW]` Beat 4 — the reveal (band; through-line + 3 stats that flip to TRUE
      value never count up; blue underline; Share; register-scaled by removing motion).
- [x] `[NEW]` Beat 4b — share card (4:5 server-rendered PNG via Satori/@vercel/og).
- [x] `[NEW]` Beat 5 — curation (triage deck push/quiet; pick-a-framing ChoiceCards;
      foreground-tray drag-to-order).
- [x] `[EXT]` Beat 6 — claim (extend `JoinAccountStep.tsx`).
- [x] `[EXT]` Save orchestration — persist clustered projects + entries +
      foreground rank + chosen framing (extend `app/(auth)/join/screen.tsx`).
- [x] `[DEL]` **Remove the OnboardingTour** 3-card hub carousel
      (`OnboardingTour.tsx`). **Replaced by** the synthesis session (its "your AI
      will log work" promise was an oversell; the session delivers it for real).

### 1C · Calm-register foundation (the session LANDS here — ships with P1)
- [x] `[EXT]` Rebuild `/app` → project-centric editable record (land on PROJECTS).
      **Replaces:** the work-log-centric hub in `HomeScreen.tsx` (the reverse-chron
      stream as home; quick-log survives but demoted).
- [x] `[EXT]` Inspectable project card (`Card variant="panel"`, hairline, blue
      `● Live` dot bound to `projectUrlStatus`).
- [x] `[EXT]` Expand-in-place (`withViewTransition()` + `flushSync` on the EXISTING
      `vt-project-${id}`; gentle morph; staggered inner content).
- [x] `[NEW]` Expanded project detail panel (title/desc inline-edit, framing,
      evidence, per-project work-log w/ actor+source, witnessed, BETA MatchCard,
      visibility).
- [x] `[EXT]` Owner toolbar (extend `OwnerToolbar.tsx` — Customize/Edit/Send; the
      ONE glass surface).
- [x] `[EXT]` Public record `/b/[handle]` redesign (identity frame + featured packet
      flat + foreground grid + quiet strip + witnessed band → calm anchor).
- [x] `[NEW]` "All activity" global view (quiet link → Drawer, not a tab).
      **Replaces:** the work-log's role as the home; it becomes a secondary view.
- [x] `[NEW]` Adaptive IA + "product notices you" recognition line (no meter).
- [x] `[EXT]` No-filler / sparse degradation (1 project = featured packet IS the
      section; 0 vouches = nothing; velocity gated on cadence ≥5 active days).
- [x] `[EXT]` Authed nav (extend `AdaptiveNav.tsx`: project home + Opportunities-
      when-unlocked). **Replaces:** today's "Work"-only authed nav.

---

## PHASE 2 — keep-alive (record stays warm; $0 inference)

- [x] `[EXT]` stdio-MCP → Streamable-HTTP (`apps/mcp`) — rock-solid external + drives presence.
- [x] `[NEW]` SSE presence pipeline (agent write tagged agent-sourced → push
      projectId → open web session).
- [x] `[NEW]` Ambient presence UI (extends `AgentPresence.tsx`: blue on REAL write,
      hold ~1.2s, settle 600ms; never loops/pulses).
- [x] `[EXT]` GitHub richness — PRs, issues, real-time/webhooks (FIRST integration).
      **Replaces:** daily-cron-only as the whole self-filling story.
- [x] `[NEW]` RSS/Atom poller (Substack/Ghost/WordPress/Medium; no OAuth).
- [x] `[NEW]` Inbound webhook endpoint (universal aggregator; also MCP/CLI path).
- [x] `[NEW]` Google Calendar integration (poll + agent-classified gentle inline drafts).
- [x] `[NEW]` Linear integration (OAuth + auto-webhook) — later.
- [x] `[NEW]` Agent-suggested connect (contextual offers). **Replaces:**
      Settings→Connections as the PRIMARY connect path (it becomes the fallback).
- [x] `[EXT]` Write-trust-by-source (own GitHub/agent auto-keep; noisy → drafts).

---

## PHASE 3 — Route (the payoff, BETA-labeled)

- [x] `[EXT]` Route inbox surface (`(gtm)/targets` + `/api/targets` → Opportunities
      destination + ambient strong-match surfacing in `/app`). **Replaces:** the
      static GTM `/targets` page.
- [x] `[NEW]` MatchCard (apply-with-your-record HERO; why + freshness + gap; BETA; scarce).
- [x] `[NEW]` Agent-as-matcher (user's agent reasons over record + corpus).
      **Replaces:** keyword matcher as the PRIMARY matcher (demoted to fallback).
- [x] **KEEP** keyword matcher (`apps/web/src/lib/targets.ts`) as in-app fallback.
- [x] `[NEW]` Readiness unlock ("product notices you"; no meter; BETA).
- [x] `[NEW]` Supply mid-term: changedetection.io → quote-required flat-JSON LLM →
      human one-click confirm queue.
- [x] `[NEW]` Supply very-future (auto-fill): agent discovery → staging queue, gated
      (HTTP-200 + verbatim-quoted deadline), tail-only, NEVER the local core.

---

## CROSS-CUTTING — redesign propagation (~24 routes) + cleanup

Apply the two anchors (`REDESIGN-VISUAL.md`) everywhere. Propagate to:
- [x] `[EXT]` `b/[handle]/[project]` (project page = expanded detail, public mode)
- [x] `[EXT]` `mentors` / `vouch/[token]` / `invite/[token]` (witness surfaces)
- [x] `[EXT]` `settings` (agent-suggested connect)
- [x] `[EXT]` Auth screens (`signin`/`signup`/`linkedin-complete`)
- [x] `[EXT]` `agents` / `developers` (public)
- [x] `[EXT]` `/design` (showcase MUST reflect the redesign)
- [x] `[EXT]` `legal` / `admin` / `offline` / `unlock` / `cli/login`
- [x] `[EXT]` Landing `(public)` (leads into the synthesis session)

Deletes / consolidation:
- [x] `[DEL]` `b/[handle]/edit` route. **Replaced by** the workspace being the
      editable record (one page, two modes).
- [x] `[DEL]` `app/import` route. **Replaced by** synthesis + agent-suggested connect.
- [x] `[DEL]` Orphaned `milestones` / `submissions` collections + their API routes
      (dead code; nothing reads them — confirm via grep before deleting).
- [x] `[EXT]` Token reconciliation: canvas `#080808` / surface `#111111`; confirm
      accent blue `#2F73F0` (resolve the live `#171717` neutral-ink drift).

---

## ⛔ DEFERRED — defined, DO NOT build now

- [ ] **Vouch** — witness request/confirm flow (incl. outside mentors). Build at
      builder mass. Definition: a named witness to specific work; validate the
      WITNESS not the work. (`buffalo_request_vouch` + schema already exist.)
- [ ] **Cohort** — small matcher-formed groups for shared opportunity pursuit; a
      retention trigger held in reserve.
- [ ] **Per-field provenance** — per-project ships instead.
- [ ] **`applicationAssets` outward-gen** — keep as a quiet utility; reconcile later.
- [ ] **Supply-side courting motion** — researched + KILLED. Kernel = apply-with-
      record, already in Route. Do not rebuild.
- [ ] **B2B / demand side** — later.

---

## How to work this file

1. Start at the top unchecked task in the lowest-numbered phase (dependencies run
   downward — Phase 3 needs Phase 1's record to exist).
2. Read the relevant canonical doc (§0) + invoke `buffalo-design` for any UI.
3. Build the smallest task; obey the Hard Rules (§1).
4. Pass the Verify bar (§1) before checking the box.
5. Check the box, commit (clean human attribution), move to the next.
