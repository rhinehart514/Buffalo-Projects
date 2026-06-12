# Project + Profile surface — design direction

From an 8-agent Mobbin-grounded ideation (2026-06-12). Futuristic-OSS,
horizontal (artifact-agnostic), project-as-meaningful-unit. Every visual
choice anchors on a real shipped pattern (links inline).

## North star
The project page and the profile are **one living trajectory** — proof
behind, target ahead, motion visible over time.
- **Project page = the unit of proof:** the thing made + what changed +
  who witnessed it.
- **Profile = the map of trajectories:** all projects in one view, shaped
  by *time*, not ranked by quality. No scoring, no curation.
- The structural primitives — **arc/timeline, witness seal, typed evidence
  slot, trajectory rail** — carry meaning *without* depending on commits,
  so they work identically for code, hardware, civic, design, operator.
- Aesthetic: Linear / Vercel / Read.cv density pushed forward by two
  things no portfolio ships — a **visible trajectory rail** and a
  **first-class machine-twin (JSON) link** on the face of the page. Dark
  default, brand blue `#2F73F0` as a *data signal only*, monospace for all
  machine-origin strings, no glass on content surfaces.

## The two ideas you floated — verdicts
- **Projects-as-timelines → YES (the spine, not a bolt-on).** The project
  page's backbone is a vertical arc of **builder-named phases** ("First
  prototype", "Tested at Demo Day", "V2 after feedback", "Shipped live") —
  *named by the builder, not auto-generated from commits*. That's the
  structural fix for non-code work (a hardware v1→v3, a civic event 1→3,
  an operator before→after) and the product's primary differentiator. The
  **phase node is the unit**; raw work-log entries collapse beneath it by
  default ("14 entries"). Each phase leads with a 1–3 sentence **"what
  changed and what was hard"** field (prose-first hierarchy stolen from
  Spline Updates). Guard: must read honestly at N=1 ("1 phase · started
  today · 0 witnesses" = "just started", never "broken").
- **Attach to events → YES, but tightly single-player.** Ship the **event
  provenance pill** in the project hero + an **arc origin marker**
  (horizontal rule with the event name, like a git branch marker) + a
  quiet **"Where this was built or shown"** list on the profile. All
  additive, work with existing `/events` data. **DEFER** the event-detail
  page that aggregates all builders / co-builder discovery — that's the
  two-sided liquidity graveyard the routing doc already killed. Event
  attachment is a *provenance anchor + routing signal*, not a social graph.

## The horizontal fixes (kill "non-code looks empty")
- **Track-type chip** in every project hero (CODE / HARDWARE / CIVIC /
  DESIGN / CONTENT / OPERATOR) — signals first-class immediately.
- **Type-adaptive evidence cards**, never code-defaulted: each card has a
  type header (IMAGE / DEMO / COMMIT / VOUCH / LINK / METRIC / DOC); empty
  slots are invisible (no broken boxes); STUB state is intentional negative
  space. Frame.io asset-card anatomy; Supabase metric-card for the
  number-first variant.
- **Witness seal** as the provenance primitive: vouches attach to a
  *specific phase* ("[Name] witnessed this at [Phase] · attested [date]"),
  rendered as a hex seal with a 100%-brand-blue top border — the only
  differentiation signal in the system. Contra/Fey/Peerlist patterns.

## The two futuristic-OSS signatures no portfolio ships
- **Trajectory strip** — a 40px horizontal time-axis on the profile,
  every project a dot sized by evidence density, rightmost anchor always
  "now" (dead space communicates recency honestly). GitHub contribution
  axis, stripped to presence/absence. Hides at 1 project.
- **JSON-twin chip** — a dim `{ } json` chip in every hero, brightening on
  hover — makes agent-readability visible on the *face* of the product,
  not buried in docs. (Keep dim/unlabeled so it doesn't read as developer
  theater to non-code builders — a watch-item.)

## Build order (additive + zero-schema first; the big refactor last)
1. **Arc header strip** (project) — `N phases · date range · N witnesses`,
   3 chips above the existing work log. Derives from existing data, no
   schema, one session. Highest leverage / lowest risk.
2. **Hero metadata strip** (project) — replace the marketing header with
   the deployment-grade chip row (track type, dates, status dot, JSON
   chip). The track-type chip is the critical horizontal fix.
3. **Trajectory strip** (profile) — the time-axis. Existing data. The
   single biggest visual differentiator shippable today.
4. **Evidence type badges** on existing work-log entries (COMMIT / DEMO /
   DOC / PHOTO / EVENT) — rendering-only; `workEntry.source` already holds it.
5. **Witness seal** rendering on existing vouches + "Witnessed" section.
6. **Event provenance pill** + arc origin marker — thin event-attach field.
7. **"Where this was built or shown"** profile section — renders only when
   events linked.
8. **Named phases** — the schema add (phase name, type tag, notes, date) +
   authoring UI + phase-as-unit refactor. The biggest build; do it *after*
   the additive moves have shipped and been seen in a browser.
9. **Opportunity match chip** — needs the routing matcher (routing doc
   Phase 1). Don't ship an empty chip.

## Anchor references (Mobbin)
- Vercel deployment detail (hero chip row) · Read.cv project list (arc
  typographic rhythm) · Spline Updates (phase prose hierarchy) · Contra
  recommendations + pending/active states (witness section + state
  machine) · Fey testimonials (vouch card) · Frame.io asset cards
  (evidence anatomy) · Supabase metric cards (METRIC variant) · Luma host
  past-events ("where built/shown") · GitHub contribution axis (trajectory
  strip).

## Live tensions / decisions
- **Vouch-as-center (the real founder call).** MISSION flags 3/5 gauntlet
  seats said the human vouch is the un-copyable core. This direction makes
  the witness seal first-class but keeps the *arc* as the primary
  structure with vouch as the provenance layer inside it. If the vouch is
  THE center, the witness section moves *above* the work log and the page
  restructures. Decide before building phase-anchored vouch UI.
- **Phase naming = builder effort.** Mitigate with AI-suggested phase
  names from the work log (accept/edit) — build the fallback before the
  named-phase UI, or pages fall back to a raw log with no arc.
- **Early-state rendering is make-or-break.** Every section hides when
  empty (no filler) but must leave no dead space — a 1-project, 0-witness
  profile must look *intentionally sparse*, not broken. Test with a fresh
  record before calling any surface done.
- **JSON chip assumes the agent-reader is real now** (POSITIONING says
  aspirational) — keep it dim; watch non-code reaction.
