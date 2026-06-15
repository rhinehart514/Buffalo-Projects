# SYNTHESIS-SESSION.md — Build 1 spec

> **Status — 2026-06-14: historical build spec.** Build 1 (the synthesis
> session) shipped in PR #17. This file is the spec it was built from, kept
> as a record — not a live to-do. Builds 2–3 (keep-alive) and Route are the
> next roadmap items, tracked separately.

The first build under the decided structure (`structure.md`, 2026-06-12
session refinement). This is the onboarding reimagined as the product's
wow moment: a builder dumps their scattered work and, in one low-friction
session, **watches it become a structured record**, gets a true read of
who they are, and shapes what to push forward.

Decided in a head-of-product / head-of-project session (founder steering,
answering as a user) on 2026-06-12. Build cost was treated as zero — every
call is "what should this be," not "what's cheap."

---

## Why this is Build 1

The record's job ranked highest for adoption is **Generate (inward)** —
synthesize a structured profile + projects *out of* a builder's raw input.
It is the single-player utility that works at N=1, it is the honest
dogfood (the founder synthesizes his own record before any builder #1
exists), and it directly kills the failure mode the founder bet on:
*friction → empty record → mid output*.

The research that shaped it: nobody has combined **auto-synthesis +
playful curation + a delightful identity reveal** into one onboarding.
Peerlist proves the proof-of-work record has demand (but is
integration-bound and code/design-centric); Read.cv and Polywork prove you
must be single-player-useful and own your distribution. That combination
is the open lane.

**"Generate" is inward, not outward.** No resume-PDF export — that's the
commodity the category dies on and a free frontier-model feature. The
intelligence is turning the mess *into* a record.

---

## The session — five beats

**Beat 0 — Stage slider (register).** Before the dump, one low-friction,
self-placed slider: *"where are you at?"* (e.g. just starting →
established). It continuously dials the theater and the reveal's voice. It
is a *soft* signal — see the modesty rule below. No discrete
student/founder/mentor buckets (the wrong axis: it jams stage and role
onto one line). **Mentor/backer is NOT asked here** — it surfaces *after*
(below). Exists today: nothing — new.

**Beat 1 — Dump.** Paste / connect repos / drop files / plain text — and,
for the senior path, **point at a site** (personal/company URL). *Exists*:
`JoinWorkStep.tsx`, `/api/artifacts/extract` (Gemini-flash, faithful,
no-fabrication, up to 12 candidates/file), `artifactParserService.ts` (URL
type detection + OG/GitHub-API parsing). Refinement: **scale the theater to
the input** — one paste = a short honest assembly; ten = a real show.

**Beat 2 — Watch it work, live.** Replace the quiet extract-then-preview
with a **streamed, narrated assembly**: projects pop in one at a time
("opened your repo… found a live demo… this looks like your biggest
project"), each tagged with **clickable provenance** (per-project: the
handful of inputs it was built from). Split view — raw mess on the left,
record assembling on the right, each item visibly pulling from a
highlighted span. *Touches:* `/api/artifacts/extract` → streaming;
`JoinRecordPreview.tsx` → live assembly view. Lineage: NotebookLM/Granola
provenance + v0 streaming build.

**Beat 3 — The reveal (centerpiece + distribution).** Right after
assembly, a synthesized identity read: *"7 things shipped · busiest in
March · your through-line is civic tools · here's who you are as a
builder."* **Shareable by construction** — the one organic top-of-funnel
in the whole product. *Touches:* new `/api/builder/synthesis`. Lineage:
GitHub Wrapped / "2025 Compiled." Integrity rules below.

**Beat 4 — Curate what to push forward (the play).** A guided sequence,
not a form (the founder fused all three mechanics):
1. **Swipe deck** — triage each synthesized project: push forward · keep
   quiet · reframe. (Also where the human splits/merges bad clustering.)
2. **Foreground ordering** — "push forward" cards flow to the front, drag
   to order. The foreground/quiet split *is* the record's structure.
3. **Pick-a-framing inline** — on a reframe, offer 2–3 AI-written framings
   (build / impact / growth), tap the one that's you. No empty text box.
Deliberately *not* the per-field "review-trap" that AI coding tools are
criticized for. *Touches:* new curation step in the join orchestrator
(`screen.tsx`). Lineage: Shape-of-AI "Variations."

**Beat 5 — Keep + share.** Claim the handle (*exists*:
`JoinAccountStep.tsx`). The reveal is the thing posted on the way out.

**After the session:** Builds 2 + 3 keep it warm — agent read/write (MCP,
the moat) + real self-filling (GitHub). That is the next spec.

### Implementation (the HOW, decided 2026-06-13)

Flow architecture, over three "how" rounds. One **desktop cinematic scroll**
that **auto-plays but is always skippable** (the skip is the "too cool" /
senior guard), with the reveal built to be **posted to/from mobile**. Upgrades
the existing join flow, doesn't replace it.

1. **Paste first.** The dump leads (paste / connect / point-at-site) — lowest
   friction, instant momentum. On submit, fire the cheap Gemini one-shot
   synthesis (cluster → through-line → per-project provenance) server-side; it
   computes while the next beats play.
2. **Slider + intent, after the paste** (already invested). Quick register
   slider + one light intent question — sets the reveal's register
   (modesty-corroborated: the more generous of slider vs work-weight); intent
   flavors the reveal + feeds routing. It sits *over* live compute, so it's not
   friction in front of value.
3. **Watch it work** — narrated cards pop in one at a time (title + reasoning +
   clickable per-project provenance). Auto-plays; skip-to-result always
   present. Choreographed from the already-computed result.
4. **Reveal** — register-scaled moment: **through-line + a few stats** ("your
   through-line is civic tools · 7 shipped · busiest in March"). Full
   Wrapped-style for emerging, understated for established. Strong Claude model
   for the through-line; shareable card built for mobile. Integrity: claim only
   what's earned; ask one question if thin.
5. **Curation pause** — the scroll stops. **Triage then reframe:** push-forward
   / keep-quiet per card, then pick-a-framing (2–3 variations) only on the
   foregrounded ones. The foreground/quiet split + chosen framings = the record
   structure. Resumes.
6. **Claim + land** — account gate (exists); saves clustered projects +
   entries; lands in the project-centric workspace. The reveal is the share
   artifact.

Builds on: `JoinWorkStep.tsx`, `JoinAccountStep.tsx`, `screen.tsx`,
`/api/artifacts/extract`, `JoinRecordPreview.tsx`. New: the cinematic-scroll
shell, the slider, the register-scaled reveal + share-card, the triage→reframe
curation, the cluster + through-line prompts (flat-JSON, hallucination guard),
and the server-side synthesis over the stored draft.

---

## Register — flexing across the real range

The people who join are not one persona: thin students, full-company
founders, mentors who don't "ship." A single reveal goes hollow for the
thin ones and patronizing for the senior ones.

- **Stage slider** dials register continuously (Beat 0). Designed for a
  **left-skewed crowd** (mostly early): being early reads as chapter one,
  not the bottom of a ladder.
- **Modesty corroboration (load-bearing):** the slider is a *soft* signal.
  If the work clearly carries weight, give the credible register *anyway*.
  **Register = the more generous of what they claim and what they brought.**
  Nobody is under-treated for being humble.
- **Senior path: "point, don't paste — company as the spine."** High on
  the slider → the dump becomes "aim it at your site / company," and the
  record is built with the company as the trunk, work as the branches.
- **Mentor/backer surfaces after, never gated up front.** If synthesis
  reads someone established, *then* offer "want to back builders here too?"
  Earned, not asked. This is the vouch supply walking in the front door —
  and the reason vouch may un-defer sooner than planned.
- **Intent ("what you want") is a light, separate signal** that flavors
  what the reveal leads with and feeds the matcher later (forward-looking
  signal the matcher can't get from artifacts) — it does NOT fork the
  record's structure.

**Reveal integrity (keeps it premium, not cheap-Wrapped):**
- Say something *true and specific*, earned from real synthesis — not a
  generic persona or a stat dump. The delight is **accuracy, not
  animation**; tone scales down as seniority scales up.
- **Claim only what's earned. When synthesis is thin, ASK** one sharp
  question rather than fabricate. Hollowness becomes a quick human moment.
- Shareable per register (founder posts "company + the trail"; student
  posts "chapter one"; mentor posts "what I back").

---

## The synthesis engine (the keystone)

Most of the engine exists; the *intelligence layer* on top is what's new.

**Base that works — do not rebuild:** Gemini-flash extraction
(`artifactExtractionService.ts`), URL type detection + OG/GitHub-API
parsing (`artifactParserService.ts`), local scan
(`packages/core/src/scan.ts`), evidence/confidence scoring + proof-gap
rules (MCP `build_evidence_graph`).

**New piece 1 — Cluster (the keystone).** Today it's 1:1 input→project
with zero grouping (repo + demo + blog = three flat candidates). An LLM
pass **groups raw inputs into coherent projects**, runs *before*
curation. **Lean toward merging** — prefer fewer, richer projects;
over-merges are fixed by the human in the swipe deck (Beat 4). The same
merge intelligence builds the founder's company-as-spine and dedupes the
student's repo+demo.

**New piece 2 — Read what they point at (senior path).** Fetch and read a
site's *body*, not just OG tags. **Sites yes, LinkedIn soft:** read any
readable personal/company URL well; LinkedIn blocks scraping (and we've
already hit its edges — CSP/avatar) so it degrades honestly to "paste your
headline / about." Don't chase LinkedIn.

**New piece 3 — Through-line / identity synthesis (the reveal's engine).**
A cross-project reasoning pass that finds the *true thread* and writes the
wholesome, register-aware "who you are" read. **Use a strong Claude model
here** (Opus/Sonnet) — this output is the product's first impression and
must feel insightful, not templated; on-brand (your AI reading you).
Cheap Gemini-flash stays for bulk per-artifact extraction. *Spend compute
exactly where the wow is.*

**New piece 4 — Provenance + streaming.** **Per-project source list**
(each project shows the handful of inputs it came from, clickable) — clean,
enough to feel "it read my stuff," low noise (not per-field). Results
**reveal progressively** so "watch it work" is real (process server-side,
then stream/choreograph the reveal — clustering needs the whole input
before it can cluster, so true token-streaming of a cluster decision
isn't meaningful).

**Model split mirrors the value split:** extraction = commodity (cheap,
faithful, parallel); through-line = the moat moment (strong model, says
something true).

### Prompts + schemas (the HOW, 2026-06-13)

Three LLM steps, guards baked in. **Flat JSON everywhere** (research: ~3%
hallucination flat vs ~60% nested — the output shape is the safety).

1. **Cluster** *(Gemini-flash, one-shot)* — "Group these raw work items into
   coherent PROJECTS. **Lean toward merging** (repo + demo + blog about it =
   one project); split only when clearly distinct. Be **faithful** — never
   invent titles/metrics/dates. Flat JSON."
   Output: `{ projects:[{ id, title, description, sourceItemIds:[...],
   evidenceTrack, tags, confidence }], unmergedItemIds:[...] }`.
   `sourceItemIds` = the per-project provenance.
2. **Through-line / identity** *(strong Claude)* — "Write a TRUE, specific
   identity read + a few honest stats. Say only what the work earns; if no
   real thread, set `needsQuestion` and ask one sharp question — never invent
   a persona. **Register = the more generous of the stage slider and the
   weight of the work.** Established → credible/understated; emerging →
   warm/forward. Wholesome. Flat JSON."
   Output: `{ register, throughLine, stats:[{label,value}], needsQuestion,
   question }`.
3. **Framing variations** *(Gemini-flash)* — only on foregrounded projects.
   Output: `{ projectId, framings:[{ angle:"build|impact|growth", text }] }`,
   each ≤1 sentence, faithful.

Guards: flat JSON; faithful/never-fabricate (a fabricated project is as fatal
as a fabricated grant); per-project provenance (`sourceItemIds`);
claim-only-earned + `needsQuestion` (the honesty valve — degrades to a
question, never a manufactured persona); Gemini-flash for cluster/extraction/
framings, strong Claude only for the through-line. The senior "point, don't
paste" site-body read feeds the SAME clustering input (company site → one
trunk cluster).

---

## Builds 2 + 3 — keep-alive (decided 2026-06-12)

How the record stays warm after the synthesis session. Builds 2 (the
moat) and 3 (self-filling) collapse into one layer with one engine: the
**user's own external agent**. Research-confirmed as the top $0 option.

**The $0 bet:** do NOT host an agent (no inference budget). The user's own
agent (their Claude / Cursor via the `buffalo-projects-mcp` server) is the
engine — inference on their dime, $0 to Buffalo. Buffalo's job: make
external MCP rock-solid (it's the engine now, not a side door) and make
that agent *felt* in-app.

- **Presence = live, ambient.** A quiet always-there feed ("your agent
  logged X 2m ago") that lights up in real time when the agent acts. Calm,
  not a spectacle — the wow lives in onboarding; keep-alive presence is
  ambient (matches the calm-public-record rule + the living-workspace
  AgentPresence direction). Cheap build: the agent's writes already hit
  `POST /api/...` tagged agent-sourced — add an SSE channel to the user's
  open web session. (Or convert stdio MCP → Streamable HTTP + event bus →
  SSE; ~1 day.)
- **First synthesis = cheap Gemini one-shot.** A brand-new user has no
  agent connected yet, so onboarding's first synthesis runs on the Gemini
  already in use (~$0.005–0.15/user; ~$5–150 at 1,000 signups). Gemini's
  weaker clustering reliability is mitigated because the human curates the
  clusters in the swipe deck anyway — the curation step *is* the backstop.
  User connects their own agent after.
- **Self-fill sources = all of it,** server-side, complementing the agent:
  the universal nets (**Google Calendar** + **RSS/Atom** + one **inbound
  webhook**) + **Linear** (clean, high-signal) + **GitHub richness**
  (webhooks/PRs/issues beyond today's daily cron). Notion/Figma/YouTube as
  those segments arrive. Meta-pattern: two universal nets + one inbound
  webhook beats a pile of per-app OAuth integrations.
- **Write trust scales with source.** Own GitHub / own agent → auto-keep.
  Noisy sources (Calendar especially) → arrive as **agent-classified
  drafts** ("looks like you ran a workshop — keep it?"): the agent helping
  but not in the way.
- **Honest limit (does NOT self-fill):** hardware / civic / IRL / closed-
  system operator work has no digital exhaust. There, fill = agent-prompt
  + frictionless manual + (eventually) a witness. Don't oversell.

**Cost reality:** ~$0 inference (user's agent), ~$10–50/mo infra (SSE + MCP
HTTP), plus the tiny one-shot onboarding synthesis. Fits a pre-revenue,
zero-inference-budget product. **Caveats held:** presence is live only
while the user's agent is running (their machine, not ours); writes must be
idempotent (ordering/dedup); external MCP is now load-bearing — health-check
it.

### Keep-alive implementation (the HOW, decided 2026-06-13)

- **Connect = agent-suggested, contextual.** No integrations hub up front —
  the product/agent notices a source ("you have a Substack — auto-log posts?")
  and offers to wire it in context (maps to "the product notices you"). A
  Settings→Connections page stays as the manage/fallback surface, not the
  primary path.
- **Build order: GitHub richness FIRST** (deepen the half-working source —
  PRs, issues, real-time/webhooks beyond today's daily cron) → then the
  universal nets (RSS + inbound webhook = cheapest/broadest; Calendar =
  highest non-code value) → Linear (cleanest webhooks, narrower slice).
- **Noisy-source drafts = gentle inline drafts.** The agent classifies which
  Calendar entries are real work; they appear as dismissible drafts on the
  relevant project ("ran a workshop?"), reviewed in passing — never a separate
  chore, never cluttering the record until kept.
- **Write trust by source:** own GitHub / own agent → auto-keep; noisy
  (Calendar) → the inline drafts above; inbound webhook / lower-trust → drafts.

Technical layer (spec, not a fork): stdio-MCP → Streamable-HTTP (external MCP
rock-solid + drives presence); SSE pipeline — agent writes hit `POST /api/...`
tagged agent-sourced → push to the open web session → the touched project
lights up (ambient presence). Calendar + RSS are poll-based (no webhooks);
Linear auto-registers a webhook on OAuth; the inbound webhook is the universal
aggregator (also the MCP/CLI path). All writes idempotent, as today. Builds on
`/api/github/sync` + cron, Settings→Connections, the MCP package.

## Route — the opportunity inbox (decided 2026-06-12)

Job #2: the record matches the builder to fresh Buffalo opportunities. The
keyword matcher ships today (`targets.ts`, 700+ tests); these are the
decided refinements.

- **Unlock = time + activity, feature labeled BETA.** Routing opens once
  the record proves it's *live* (a few days of real use + updates), not on
  a one-shot dump. The whole feature wears a visible "in beta / we're
  testing this" frame — permission for thin supply + new matching to be
  imperfect while they prove out. Wholesome, not a broken promise.
- **Matcher = the user's own external agent reasons about fit.** The
  keep-alive agent reads record + corpus (`match_targets` /
  `list_opportunities` already hand it both) and reasons about fit — richer
  than tag overlap, self-explaining, $0. The keyword matcher is the in-app
  fallback before an agent is connected. See `keep_alive` decision above.
- **Surface:** opportunities are an *option* off the record, not the home.
  Only qualifying matches shown (scarcity); each explains its why +
  freshness + the gap; empty state nudges to ship ("builders who shipped X
  matched Y"); intent ("what you want") feeds the match as forward-looking
  signal artifacts can't give.

**Supply — staged, near-$0, trust-first (research-backed):** there is NO
clean programmatic firehose for local Buffalo opportunities — fetchability
and local coverage are inversely correlated (the hyper-local core has no
API; good-API sources have no local supply). GrantWatch, the incumbent in
this exact space, stays fresh with a human research team 5 days/week:
machine-assisted, human-verified is the prior.

- **Ship now (~$0, the highest-leverage move):** a **deadline-passed cron**
  over the existing `deadline` field (pure date math, no LLM, zero
  fabrication risk) + a visible **`lastVerified` stamp** per listing.
  Directly serves "only show verified-open," removes the biggest automatable
  chunk of staleness, turns freshness into a visible trust signal. Plus the
  free **Grants.gov `search2` API** (no auth; carries openDate/closeDate/
  oppStatus — self-maintains) for the federal/SBIR slice. Hand-maintain the
  ~5 local anchors (43North, Z80, UB CoLab, NYSERDA) — low-churn.
- **Mid-term (~$0–5/mo):** self-host **changedetection.io** (one watcher
  per `sourceUrl`) → on a change, run a **quote-required, flat-JSON** LLM
  extraction (flat ~3% hallucination vs ~60% nested) to PROPOSE an
  open→closed flip into a review queue → human one-click confirm. Never let
  an LLM autonomously flip status. GrantWatch's model, miniaturized.
- **Very future (auto-fill):** agent discovery (Exa Websets / deep-research
  on a cron) PROPOSES new WNY opportunities into a staging queue — agent
  proposes, human disposes. Hard mechanical gate: a candidate can't be
  saved unless its `sourceUrl` returns HTTP 200 AND the page text contains
  the verbatim-quoted deadline (kills dead-link + fabricated-deadline). Tail
  only (national-open-to-NY) — NEVER the hyper-local core (a fabricated
  "Z80 Spring 2026" deadline is the fake a Buffalo builder spots, and it
  ends the product's trust). Curate the core by hand; let agents fish the
  tail.

**Cross-cutting: a fabricated opportunity is fatal** to a trust product.
Every player converges on machine-assisted, human-verified. The leverage is
shrinking the human's job to a weekly one-click queue, not removing the
human. Corpus at `apps/web/src/data/buffalo-opportunities.ts` already has
the fields a freshness cron needs — no schema change.

### Route implementation (the HOW, decided 2026-06-13)

- **Unlock = readiness, warmly told.** Routing opens when the record can
  actually produce good matches (enough signal: tags/stage/domain present),
  not an arbitrary count and never a progress meter. Communicated as
  recognition ("your record's deep enough now, routing's open"), per "the
  product notices you." The beta label sets quality expectations.
- **Matches surface = ambient + a destination.** Strong matches appear
  ambiently in the workspace ("found a fit" on the relevant project); an
  Opportunities destination holds the rest to browse. Push the best, pull the
  rest — fits the low-frequency, episodic reality.
- **Match card = apply-with-your-record is the hero.** Built around the
  salvageable kernel from the killed supply-side idea: **route your record at
  the opportunity, replacing a cold application form** (builder-consented).
  Why-it-matched + verified-open freshness (`lastVerified`) + the gap support
  the action. Scarce (qualifying only); honest empty state (a nudge to ship).

Matcher: the user's external agent reads record + corpus (`match_targets` /
`list_opportunities`) and reasons about fit ($0, self-explaining); the keyword
matcher (`targets.ts`) is the in-app fallback before an agent is connected.
Supply freshness: the Phase-0 deadline-passed cron + `lastVerified` stamp +
Grants.gov ingest (see supply plan above). Builds on `targets.ts`,
`/api/targets`, the MCP matching tools.

## Vouch — DEFINED 2026-06-13 (build still deferred)

The ambiguity is resolved. **A vouch is a named witness attesting to a
specific piece of work** — provenance, not endorsement; the un-fakeable proof
layer for work that can't self-evidence (civic, operator, hardware, strategy).

- **Scope:** a specific entry/project.
- **Function:** strengthens routing — a witnessed project applies + matches
  stronger (pairs with apply-with-your-record).
- **Validation = validate the WITNESS, not the work.** All three, required:
  the witness *actively confirms* (the builder can never self-create it), is
  *identifiable* (their own record/identity backs it), and *states how they
  know* (relationship to the work). Credibility transfers from the witness's
  accountable identity to the vouch — it rides on the same proof-of-work
  identity layer as everything else, needing no new verification machinery.
- **Weight:** standing + relationship — who the witness is AND how closely
  they saw it; the reader (human or agent) sees both and weighs.
- **Collusion:** transparency over enforcement — show who vouched + how; a
  fake/weak vouch is *visibly* weak (no standing behind it). Never
  algorithmically police truth.
- **A backer = a high-standing witness** whose vouch carries more weight /
  opens doors — this also resolves the "mentor/backer surfaces after
  established" role.

**Still deferred to BUILD** (the *what* is now solved; the *when* is not): a
witness must act, on real work, with mentors present — useless at N=1, earns
its place only after builder mass. Build-time crux = the request/confirm flow,
including outside mentors not on the platform (`buffalo_request_vouch` + the
vouch schema already exist).

## Workspace + Projects — structural (decided 2026-06-12)

The two surfaces the flow-specs assumed but never structurally decided.
Grounded in code: `Project` (domain.ts:171) is already rich + first-class
(`evidenceBindings`, `pageConfig`, `applicationAssets`, `coOwnerIds`) — NOT
the "demoted tag" structure.md called it; and the authed nav (`AdaptiveNav`)
surfaces only "Work" — no Projects destination, no Opportunities anywhere.

- **Project = the unit of meaning.** First-class middle layer: person
  (record) > project (unit of meaning) > work entry (atomic substrate). A
  project clusters entries, carries framing + evidence + assets, and is what
  gets curated, sent, and matched. structure.md's "demoted" framing retired.
- **Workspace = project-centric.** You land on your projects (the units you
  tend + send), not the raw work-log stream the hub leads with today. The
  work-log self-fills the projects beneath; agent presence shows work landing
  into them; opportunities match them. A real shift from the work-log-centric
  hub.
- **Workspace IA = adaptive / progressive.** Features reveal as the record
  matures — minimal at chapter one (just your projects) → ambient agent
  presence as it fills → Opportunities appears when routing unlocks →
  mentor/backer if established. Each feature arrives EARNED, so it "feels
  important" instead of cluttering a thin record. Mirrors the route-unlock
  mechanic + the wholesome progression, and gives a low-frequency product a
  return hook ("what's unlocked now").
- **Reconcile later:** `applicationAssets` on `Project` already does
  per-project OUTWARD generation (resume bullet, grant summary, cold email) —
  in tension with "generate = inward." Inward synthesis is the wedge;
  per-project outward snippets can stay as a quiet utility. Decide consciously.

Relationship: the workspace is the authed *tending* surface (project-centric);
the public record `/b/[handle]` is the rendered *sendable* page (profile +
foregrounded projects). Same data, different mode.

### Implementation (the HOW, decided 2026-06-13)

- **`/app` IS the editable record** — mirrors the public `/b/[handle]`
  (profile + projects) in tend mode, so what you tend is what you send (no
  preview gap). Collapses editor + public page into one thing in two modes;
  continuous with the synthesis-session curation (same foreground/quiet split).
- **Editing = an owner toolbar** (extends the existing `OwnerToolbar`): a
  floating, deliberate control set — reorder / reframe / theme / visibility.
  The record stays clean; edits are intentional, not an always-on edit grid.
- **Projects expand in place, Apple-style** — a project card expands inline
  into its full tending view (work entries, framing, evidence bindings,
  assets, matching, visibility) with a fluid, refined transition, on one
  continuous surface. Not a separate page jump.
- **Work-log under each project + a secondary global "all activity" view** —
  work belongs to the thing you built (reinforces project-as-unit-of-meaning);
  the timeline still exists as an option, not the home.
- **Agent presence is ambient on the projects** — the agent's writes light up
  the project they touch; the "product noticing you" recognition moments
  (routing unlocked, a vouch, an agent write) appear inline where relevant —
  warm, then folded in, never a streak or points bar. Recognition can only
  surface what's real (depth, activity), never manufactured.
- **Adaptive IA = "the product notices you"** — features reveal as the record
  matures (chapter one: just projects → ambient presence → Opportunities when
  routing unlocks → mentor/backer if established), each as a brief warm
  recognition, then just there.

Builds on: `OwnerToolbar`, `OwnerPrivateGate`, the authed project pages,
`/b/[handle]`. New: `/app` as the editable-record mirror, the Apple-style
expand-in-place project view, ambient project-level presence, the recognition
moments, and the adaptive IA gating.

## Build sequence / roadmap (2026-06-12)

Order falls out of the cold-start risk (the synthesis session is the spine)
and the dependency chain (a job can't ship before its inputs exist). It is
also a de-risking order — each phase proves the assumption the next rests on.

- **Phase 0 — this week, ~$0, no big build.** (a) The supply trust layer:
  deadline-passed cron + `lastVerified` stamp + Grants.gov pull — makes
  Route honest before it's surfaced. (b) **Founder dogfoods builder #1 NOW**
  with the existing join flow — the 19+-day binding blocker; does NOT need
  the synthesis session; publishing one real record unblocks GTM in parallel.
- **Phase 1 — the synthesis session (Build 1).** Cheap Gemini synthesis →
  cluster → reveal → curate. Cold-start solver + adoption wedge; makes every
  builder after #1 easy to onboard.
- **Phase 2 — keep-alive (Builds 2+3).** External MCP rock-solid → ambient
  presence (SSE off the writes the API already receives) → self-fill nets
  (Calendar/RSS/webhook). Needs Phase 1's records to exist.
- **Phase 3 — Route as beta.** Agent-as-matcher, inbox as an option, unlock
  on maturity. The payoff — once records exist and have matured.
- **Parked:** vouch (definition pass first), auto-fill discovery (gated, very
  future), cohort (needs a crowd), supply-side value prop (below).

De-risking read: does anyone finish onboarding (P1) → connect an agent +
stay warm (P2) → find matches worth acting on (P3). Ship in order and each
phase tells you whether the next is worth building.

## Open spec backlog (session end, 2026-06-12)

What's decided this session: the structure refinement, the three builds
(synthesis session, keep-alive, Route), the roadmap, and the supply-side
kill. What's left, organized:

**Open conceptual threads (need a decision pass, like the structure work):**
- ~~**Vouch definition**~~ — **DEFINED 2026-06-13** (named witness to specific
  work; validate the witness not the work; strengthens routing). See the Vouch
  section above. Build still deferred to builder mass.
- ~~**Mentor/backer role**~~ — **RESOLVED** by the vouch definition: a backer
  is a high-standing witness whose vouch weighs more / opens doors.
- ~~**Cohort (Connect) mechanic**~~ — **DEFINED 2026-06-13.** A small (4–6),
  bounded, matcher-formed group (our matching tech routes builder→builder);
  core long-term purpose = SHARED OPPORTUNITY PURSUIT (builders going for the
  same Buffalo programs together — the Route-native cut), with accountability +
  find-people kept open. A RETENTION TRIGGER held in reserve — deployed when
  retention is the binding constraint, not built speculatively. Bounded, never
  a social network (un-Polywork). **Conceptual work now COMPLETE — every
  concept has a committed meaning.**

**Build "hows" — NOW SPECCED (2026-06-13), ready for tickets:**
- *Build 1 (synthesis session)* ✓ — flow architecture + engine prompts/schemas.
- *Workspace + Projects* ✓ — editable-record `/app`, owner toolbar,
  expand-in-place (Apple-style), ambient project presence, adaptive IA.
- *Keep-alive* ✓ — agent-suggested connect, GitHub-richness-first, gentle
  inline drafts, stdio-MCP → Streamable-HTTP + SSE presence.
- *Route* ✓ — readiness unlock, ambient + destination, apply-with-your-record
  hero, matcher = the user's agent, freshness cron.
- What's left here is **execution**: breaking each into concrete tickets and
  building. Phase 0 first (supply cron + founder dogfood).

**Explicitly deferred — do NOT spec yet (by decision):**
- **Per-field provenance** — deferred in favor of per-project.
- **Auto-fill discovery** — very future; gated (HTTP-200 + verbatim-quote,
  tail only, never the hyper-local core).
- **Supply-side courting motion — researched + KILLED 2026-06-12.** "Get
  43North / TechBuffalo drooling for qualified deal flow" failed
  anti-sycophantic review on four counts: orgs' pain is the opposite (43North
  ~1,000 apps for 5 spots; deal-flow seekers globalize, so Buffalo-only is
  least attractive); the graveyard (AngelList/Wellfound Talent cratered,
  Polywork died, F6S/Gust own free listing-management at scale); cold-start
  backwards (orgs are demand, demand ∝ builder mass ≈ 0; they'd claim once as
  a favor and forget — so freshness must NOT depend on them); event hosts are
  the weakest partner (episodic; continuity is the builder's pain, not
  theirs). Salvageable kernel = builder-consented routing ("apply with your
  record, not a form") for the UNDER-subscribed tail only — a builder-side
  feature already implied by Route, NOT a supply-side business. Decisive test
  before any belief: one real conversation with a Buffalo event host +
  43North intake — "what's your bottleneck?" — willing to hear "not
  applicants."
- **B2B / demand side** — later.
