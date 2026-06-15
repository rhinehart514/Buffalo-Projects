# BUILD-MANIFEST.md — everything that needs to be built

> **Status — 2026-06-14: historical build inventory.** The product +
> redesign this manifest itemizes shipped across PR #17 and Foundation
> Waves 1–11. The DELETE items (`/b/[handle]/edit`, `/app/import`) are
> complete. Kept as a record of what was built, not a live to-do.

The complete build inventory for the decided product + redesign (2026-06-13).
Every unit tagged **NEW** (net-new), **EXTEND** (build on something that exists),
or **DELETE** (consolidate away). Grounded in this session's code-explores.
Source of truth for behavior: `SYNTHESIS-SESSION.md` + `structure.md`; for
visuals: `REDESIGN-VISUAL.md` + `DESIGN.md`.

Critical-path note: the single highest-priority item (Phase 0 dogfood) is NOT
code and blocks GTM, not the build. Do it in parallel with everything below.

---

## PHASE 0 — this week, ~$0 (unblocks trust + GTM)

- [ ] **Founder publishes builder #1** — NON-BUILD founder action (~30 min) with
      the flow that already ships. The 19+-day binding blocker. Unblocks GTM.
- [ ] **Deadline-passed cron** — NEW. Daily job over the existing `deadline`
      field in `buffalo-opportunities.ts`; flips past-deadline listings out of
      "open." Pure date math, no LLM, zero fabrication risk. No schema change.
- [ ] **`lastVerified` stamp** — EXTEND. Add per-listing + render it on each
      opportunity (turns freshness into a visible trust signal).
- [ ] **Grants.gov `search2` ingest** — NEW. Free, no-auth API for the federal/
      SBIR slice; self-carries open/closed status. Normalizes into `Opportunity`.

---

## PHASE 1 — the synthesis session + calm-register foundation (the big build)

### 1A — The synthesis engine (server-side)
- [ ] **`/api/builder/synthesis`** — NEW. Server-side synthesis over the stored
      dump (today's extraction reads local repos / per-artifact Gemini; this is
      net-new). Orchestrates the three prompts below + writes clustered output.
- [ ] **Cluster prompt** — NEW. Gemini-flash, one-shot, FLAT JSON, lean-merge;
      returns projects[] with `sourceItemIds` (= per-project provenance).
- [ ] **Through-line / identity prompt** — NEW. Strong Claude, FLAT JSON,
      register-scaled, `needsQuestion` honesty valve.
- [ ] **Framing-variations prompt** — NEW. Gemini-flash; build/impact/growth per
      foregrounded project.
- [ ] **Senior "point at a site" body read** — NEW. Fetch + readability extract a
      site/company page body (today only OG tags). LinkedIn soft-fallback.
- [ ] **Per-project provenance data shape** — NEW. `sourceItemIds` on the project;
      drives the clickable "from your README" tags.

### 1B — The cinematic flow UI (desktop scroll, auto-play, skippable)
- [ ] **`<SynthesisScroll>` shell** — NEW. Scroll-snap between beats, compute-
      driven auto-advance, persistent Skip.
- [ ] **Beat 1 — paste** — EXTEND `JoinWorkStep.tsx`. Fire synthesis on submit.
- [ ] **Beat 2 — slider + intent** — NEW. Hairline-track Slider + intent Chips.
- [ ] **Beat 3 — watch it work** — NEW. Split column, narrated card `pop`,
      blue span-flash on real read, provenance Badges.
- [ ] **Beat 4 — the reveal** — NEW. Register-scaled band; through-line +
      3-stat row (flip to TRUE value), blue underline, Share.
- [ ] **Beat 4b — share card** — NEW. 4:5 server-rendered PNG (Satori/@vercel/og),
      first-person, register-flexed.
- [ ] **Beat 5 — curation** — NEW. Triage deck (push/quiet), pick-a-framing
      ChoiceCards, foreground-tray drag-to-order.
- [ ] **Beat 6 — claim** — EXTEND `JoinAccountStep.tsx`.
- [ ] **Save orchestration** — EXTEND. Persist clustered projects + entries +
      foreground rank + chosen framing (extends `screen.tsx` save).

### 1C — Calm-register foundation (the session LANDS here, so it ships with P1)
- [ ] **`/app` → editable-record, project-centric** — EXTEND (rebuild).
      `HomeScreen.tsx` is work-log-centric today; land on PROJECTS instead.
- [ ] **Inspectable project card** — EXTEND. `Card variant="panel"`, hairline,
      optional blue `● Live` dot bound to `projectUrlStatus`.
- [ ] **Expand-in-place** — EXTEND. `withViewTransition()` + `flushSync` around
      the existing `vt-project-${id}` shared element; gentle morph + staggered
      inner content.
- [ ] **Expanded project detail panel** — NEW/EXTEND. Title/description (inline-
      edit), framing, evidence (`evidenceBindings`), per-project work-log
      (actor+source), witnessed, BETA MatchCard, visibility.
- [ ] **Owner toolbar** — EXTEND `OwnerToolbar.tsx`. Customize / Edit / Send;
      the one glass surface.
- [ ] **Public record `/b/[handle]` redesign** — EXTEND. Identity frame +
      featured packet (flat) + foreground grid + quiet strip + witnessed band,
      to the calm anchor.
- [ ] **"All activity" global view** — NEW. Quiet link → Drawer (NOT a tab).
- [ ] **Adaptive IA + "product notices you"** — NEW. Maturity-gated reveal +
      warm recognition line. NO meter/streak/%.
- [ ] **No-filler / sparse degradation** — EXTEND. 1-project = featured packet
      IS the section; 0 vouches = band renders nothing; velocity gated on cadence.
- [ ] **Authed nav** — EXTEND `AdaptiveNav.tsx`. Today only "Work"; needs the
      project-centric home + Opportunities-when-unlocked.

---

## PHASE 2 — keep-alive (the record stays warm; $0 inference)

- [ ] **stdio-MCP → Streamable-HTTP** — EXTEND `apps/mcp`. So external MCP is
      rock-solid AND can drive presence.
- [ ] **SSE presence pipeline** — NEW. Agent write (`POST /api/...` tagged
      agent-sourced) → push projectId to the open web session.
- [ ] **Ambient presence UI** — NEW (extends `AgentPresence.tsx` honesty bar).
      Border goes blue on a REAL write, holds ~1.2s, settles 600ms; never loops.
- [ ] **GitHub richness** — EXTEND. PRs, issues, real-time/webhooks beyond
      today's daily cron. (FIRST integration — the half-working source.)
- [ ] **RSS/Atom poller** — NEW. One poller covers Substack/Ghost/WordPress/
      Medium. No OAuth.
- [ ] **Inbound webhook endpoint** — NEW. The universal aggregator (also the
      MCP/CLI path).
- [ ] **Google Calendar integration** — NEW. Poll + agent-classified GENTLE
      INLINE DRAFTS for noisy events.
- [ ] **Linear integration** — NEW (later). OAuth + auto-registered webhook.
- [ ] **Agent-suggested connect** — NEW. Contextual "you have a Substack — wire
      it?" offers; Settings→Connections stays as the manage/fallback.
- [ ] **Write-trust-by-source rules** — EXTEND. Own GitHub/agent auto-keep;
      noisy → inline drafts.

---

## PHASE 3 — Route (the payoff, BETA-labeled)

- [ ] **Route inbox surface** — EXTEND `(gtm)/targets` + `/api/targets`. Becomes
      the Opportunities destination + ambient strong-match surfacing in `/app`.
- [ ] **MatchCard** — NEW/EXTEND. Apply-with-your-record HERO; why + freshness
      (`lastVerified`) + gap; BETA badge; scarce.
- [ ] **Agent-as-matcher** — NEW. The user's agent reasons over record + corpus
      (`match_targets`/`list_opportunities` already hand it both).
- [ ] **Keyword matcher fallback** — KEEP `targets.ts` (in-app, pre-agent).
- [ ] **Readiness unlock** — NEW. "Product notices you" when the record can match
      well; no meter; BETA framing.
- [ ] **Supply mid-term** — NEW. changedetection.io flags changed pages →
      quote-required flat-JSON LLM → human one-click confirm queue.
- [ ] **Supply very-future (auto-fill)** — NEW. Agent discovery → staging queue,
      gated (HTTP-200 + verbatim-quoted deadline), tail-only, never the core.

---

## CROSS-CUTTING — the redesign propagation (~24 routes)

Anchors built in P1 (calm) + the synthesis session (wow). Propagate to:
- [ ] **`b/[handle]/[project]`** — EXTEND. Project page = expanded detail, public.
- [ ] **`(gtm)/targets`** — EXTEND. (= Route inbox, P3.)
- [ ] **`mentors` / `vouch/[token]` / `invite/[token]`** — EXTEND. Witness surfaces.
- [ ] **`settings` / `import`** — EXTEND/DELETE. Agent-suggested connect.
- [ ] **Auth screens** (`signin`/`signup`/`linkedin-complete`) — EXTEND. Light.
- [ ] **`agents` / `developers`** — EXTEND. Public.
- [ ] **`/design`** — EXTEND. The showcase MUST reflect the redesign.
- [ ] **`legal` / `admin` / `offline` / `unlock` / `cli/login`** — EXTEND. Consistency.
- [ ] **Landing `(public)`** — EXTEND. Leads into the synthesis session.

### Consolidate away (DELETE — fewer, truer surfaces)
- [ ] **`b/[handle]/edit`** — DELETE. The workspace IS the editable record.
- [ ] **`app/import`** — DELETE. Folds into synthesis + agent-suggested connect.
- [ ] **Orphaned milestones/submissions** — DELETE. Dead code (per structure.md).

### Token reconciliation
- [ ] **Canvas** — page `#080808` / surface `#111111` (reconciled from the two
      anchors). **Accent** — confirm brand blue `#2F73F0` (resolve the live
      `#171717` neutral-ink drift). **Verify** — screenshot-critique each surface
      at desktop + mobile, steady + sparse.

---

## DEFERRED — defined, NOT built (do not build now)

- **Vouch** — the witness request/confirm flow (incl. outside mentors). Deferred
  to builder mass. (`buffalo_request_vouch` + schema exist.)
- **Cohort** — matcher-formed groups; a retention trigger held in reserve.
- **Per-field provenance** — deferred in favor of per-project.
- **Supply-side courting motion** — KILLED (researched). Kernel = apply-with-
  record, already in Route.
- **`applicationAssets` outward-gen** — reconcile vs inward-synthesis-is-the-wedge;
  keep as a quiet utility, not a headline.
- **B2B / demand side** — later.

---

## Headline shape

- **Net-new, load-bearing:** the synthesis engine (`/api/builder/synthesis` + 3
  prompts + site read), the cinematic flow (6 beats + share card), the SSE
  presence pipeline, the self-fill nets (RSS/webhook/Calendar), the MatchCard +
  agent-matcher. These are the build.
- **Extend, not invent:** `/app` project-centric rebuild, expand-in-place (half-
  built), owner toolbar, public record, GitHub richness, targets→Route, the MCP
  HTTP conversion. The bones exist.
- **Delete:** `b/[handle]/edit`, `app/import`, milestone/submission orphans.
- **Cheapest highest-leverage first:** Phase 0 (dogfood + deadline cron) — days,
  ~$0, unblocks trust + GTM before any of the big build.
