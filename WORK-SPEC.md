# WORK-SPEC.md

Status: **historical implementation specification, superseded 2026-07-31.**

This file records the proof-profile and work-record phase of Buffalo Projects.
It no longer owns product information architecture, landing copy, roadmap, or
the current offer. Do not execute its "next implementation" sections without
a new decision in `STRATEGY.md` and `FORWARD.md`.

The current public action is Buffalo Projects Incubator interest intake for a
planned free, in-person 12-person working incubator at 469 Franklin Makerspace,
twice monthly from 5–8 PM. People move an idea, project, or practical problem
forward. Beginners are welcome. No dates are announced, no incubator
is active, and there is no startup requirement, equity, pitch day, or paid
funnel. `MISSION.md`, `POSITIONING.md`, and `STRATEGY.md` own that direction.

The object, privacy, and route observations below can still be useful when
maintaining inherited software. `DOMAIN.md` owns current implementation rules
where code and this historical spec need interpretation.

## Historical company context

The remainder of this document is intentionally preserved as a decision and
implementation ledger. Its present-tense language is scoped to the dated
work-record phase, not July 2026 public positioning.

**Re-aligned 2026-06-19 (cohort-first, per `MISSION.md`).** The product
center is the **build-together cohort**, not the record. This spec owns the
work-velocity **substrate** IA — the builder's self-filling record and its
atomic unit, *work* — which is the **proof a builder leaves a cohort
with**, not the product's home object. Where this spec's IA and the locked
mission disagree on the product center, the mission wins (cohort); within
the record substrate, **work** remains the primary noun of the object model
below.

Building the *execution layer for Buffalo's startup ecosystem* is the
**earned vision**, not the present pitch. The first substrate primitive is
work because work is concrete, inspectable, source-backed, and durable
after events end.

Use `COMPANY-THESIS.md` for long-term company direction, `GTM-ENGINE.md`
for durable product-market doctrine, and `ECOSYSTEM-MODEL.md` for the
actors and exchanges around the product center.

The redesign contract. Read before implementing the "Work" reframe.

Sits alongside `STRATEGY.md` (current product strategy), `DOMAIN.md`
(data model), and `CLAUDE.md` (how to work). Where this spec and those
docs disagree on the primary noun, **work** wins; the override was
propagated to the locked docs in §8.

**Heads above (added 2026-06-11; re-anchored 2026-06-19 cohort-first — see
§0).** `MISSION.md`, `POSITIONING.md`, and `structure.md` are the committed
heads of the product stack and constrain this spec. The product center is the
**build-together cohort**; the **builder's self-filling record** (the page you
send) is the home object *of the substrate this spec owns* — the proof a builder
leaves the cohort with. **Work** — the log entry carrying an actor + source — is
the *atomic unit beneath* the record, not the home object itself. "Work" remains the threaded vocabulary word
and the primary noun of the object model below; where this spec's IA and
the heads disagree, the heads win. "Work velocity" / "work-velocity
record" stays **internal** vocabulary only — it tested undiscoverable as
public copy (`POSITIONING.md`), so public surfaces lead with "show what
you shipped."

## 0. The decision in one paragraph

**Direction update (2026-06-19, current — cohort-first; supersedes the
centering below).** The product's home object is the **build-together
cohort** (locked `MISSION.md`), not the record. This spec owns the
**record substrate** the cohort leaves behind — the proof a builder walks
out with, not the product's center. Within that substrate, **work** stays
the primary noun of the object model in §1, and the record is how a
builder's work gets seen and sent. Read the dated updates below as the
ledger of how the center moved (work → record → cohort), not as competing
current calls: the cohort wins where any of them disagree.

**Direction update (2026-06-11).** Superseding the centering below: the
product's home object is the **builder's self-filling record**, not "work"
in the abstract (see `structure.md`). The vocabulary contract in §1 still
holds — "work" is the atomic unit and the word threaded through the UI —
but the thing a builder *sends*, and the thing the product is organized
around, is their record (`/b/[handle]`), which fills itself from work log
entries (each carrying an actor + source). Keep "work velocity" out of
public copy (undiscoverable — `POSITIONING.md`); it stays valid internal
vocabulary. Audience is the whole Buffalo / WNY builder ecosystem, not
"college builders."

**Direction update (2026-05-29).** The product focus is **work
velocity**, not "a public work page." `/b/[handle]` remains the
inspectable output, but Buffalo Projects is valuable because it shows
progression: what a builder keeps shipping, which sources support it,
and who can validate it. Use the full product name **Buffalo Projects**
in product copy; "Buffalo" is the place/ecosystem identity, not the
product name.

The product has no stable primary noun. The same loop is called "Drop a
project," "Now," "My work," "Journey," and "proof page" across nav, hub,
and the public page. That incoherence — not the pixels — is what reads as
confusing and generic. This spec picks **one noun: Work.** A student
*logs their work*; others *see their work*; the headline should make the
velocity promise clear. The public output is no longer a "proof page" you
assemble and send - it is the readable view of a record that shows pace,
sources, and validation. Agents (your AI co-pilot via MCP, your terminal
via CLI) become *visible actors* on that log, not invisible plumbing.

**Verdict: build, scoped and phased.** Phase 0 (vocabulary + trust fix)
is pre-launch and cheap. Phase 1 (the log re-architecture + actor model)
is the real work. Phase 2 is signal-gated. Do **not** redesign all 36
pages or rebuild Discover's search.

## 1. Vocabulary contract (the spine)

One word, threaded through every surface. This is the highest-leverage
part — it cures the incoherence directly.

| Context | Term |
| --- | --- |
| Nav label (authenticated) | **Work** |
| Hub (private) | **Your work** |
| Public page | **[Name]'s work** |
| Input verb | **log** your work |
| Output verb | **show** your work |
| Entry verb (post-ship moment) | **claim** what you shipped |
| Landing headline | **Claim what you shipped.** (updated 2026-06-09, see §8a) |
| Primary CTA | **Start with one project** or **Show your work** (`/join`) |

Banned synonyms — delete on sight:

- "proof page" — removed everywhere (founder override of `STRATEGY.md`)
- "Drop a project" (`AdaptiveNav.tsx:345,451`) → "Show your work"
- "Now" (`AdaptiveNav.tsx:243,379,384`) → "Work"
- "My work" vs "Work" split (`AdaptiveNav.tsx:376`) → always "Work"
- "Journey" as a section name (`constants/proofPageSections.ts`) → the
  work timeline / the log
- "Buffalo" brand abbreviation (`AdaptiveNav.tsx:164,232`) → "Buffalo
  Projects"

## 2. Object model — what "work" is made of

> **Superseded on the project's rank (2026-06-12).** This section once
> *demoted* the project to a tag. `structure.md` later **elevated** Project
> to "the unit of meaning" — the first-class middle layer between the record
> (person/home) and the work-log entry (atomic substrate): Person > Project
> > entry. `structure.md` is the head and wins. The canonical objects ·
> views · attributes split lives in `DOMAIN.md` §"Object model". The diagram
> below is updated to that order; "work" stays the threaded UI vocabulary
> word, but it is not the home object — the **record** (a view of `Builder`)
> is.

```
Builder  (home object) → rendered as the Record (home view, /b/[handle])
 └─ Project              ← UNIT OF MEANING. clusters entries + framing + evidence.
     └─ log entries      ← ATOMIC UNIT. one shipped thing (a WorkEntry).
         │                 each carries an ACTOR + SOURCE (attributes, see §3)
         ├─ endorsed by → vouches   ← attach to a project or entry
         └─ visibility: per entry/project (private | link | public)
```

- **The log** = the reverse-chronological stream of entries.
- **The record** = the readable output: identity + the public slice of the
  log (grouped by project) + vouches. (View of `Builder`, not a store.)
- **A project** is the unit of meaning: it clusters entries, carries the
  builder's framing + evidence + assets, and is what gets curated, sent,
  and matched. Not the *first* thing in the log view, but not a mere tag —
  it is the middle object. (Resolves prior open question 1, per the
  2026-06-12 elevation.)

### 2.1 The load-bearing reconciliation: WorkEntry vs Milestone

Today "the log" is split across two storage objects with mismatched
source vocabularies:

- `WorkEntrySource = "github_commit" | "github_release" | "manual" |
  "mcp" | "cli" | "agent"` (`domain.ts:454`) — can represent manual,
  GitHub, MCP, CLI, and agent writes.
- `Milestone.source = "manual" | "github" | "agent-draft"`
  (`domain.ts:423`) — *can* represent agent writes.

So agent-logged work and GitHub/manual work live in different objects.
The "log fills itself via your agent" promise is not expressible in either
object alone.

**Decision (conservative, reversible — honors the naming-debt rule in
`CLAUDE.md`):**

1. **Do not run a destructive merge migration.** Define a unified
   **log read-model** at the service layer that unions `WorkEntry` +
   published `Milestone` into one `LogEntry[]` stream. The log becomes a
   *view*, not a new table.
2. **Extend the write vocabulary:** add `"mcp" | "cli" | "agent"` to
   `WorkEntrySource` (Zod in `@buffalo/schema`, the type in `domain.ts`,
   and the `(projectId, source, sourceRef)` idempotency key). New
   attributed writes go to `WorkEntry`.
3. **Converge storage later** (Phase 2), once the read-model proves the
   shape. Until then, existing `Milestone` "agent-draft" entries surface
   in the same stream via the read-model.

This unblocks the IA without a risky migration and keeps the change
reversible.

## 3. Actor model — agents as a visible user (write side)

"Your work logs itself" only lands if you can *see* the agent doing it.
Every log entry renders its actor, derived from source:

| Source | Actor label shown |
| --- | --- |
| `manual` | added by you |
| `github_commit` / `github_release` | from GitHub |
| `cli` | via `buffalo push` |
| `mcp` / `agent` | logged by Claude / Cursor via MCP |

Examples in the hub log:

- "Shipped auth flow · *logged by Claude via MCP*"
- "v0.3 released · *from GitHub*"
- "Won the hackathon · *added by you*"

The agent stops being plumbing and becomes a co-author of the record.
This is the magic moment of the reframe.

**Boundary:** this is the agent-as-*writer* (your co-pilot). The
agent-as-*reader* (a recruiter's hiring agent consuming your work) is a
GTM audience, not an IA actor — see §9. Do not build agent-reader product
surfaces (e.g. "agents who viewed you" feeds); that is the social-chrome
trap.

## 4. Surface map

### 4.0 Product/GTM boundary

This record-substrate spec does not own the landing campaign or release
queue. A countdown, community vote, or “next push” chooser is not part of
the record IA and has no standing authorization.

The record can support the current product/GTM system by preserving a
builder-chosen outcome receipt, making changed work inspectable, and
letting proof travel after Project Drop, a cohort, a clinic, or another
motion. `STRATEGY.md`, `GTM-ENGINE.md`, `gtm-context.md`, and `FORWARD.md`
own which product action the landing should create now.

### 4.1 Nav (`AdaptiveNav.tsx`)

- **Logged out:** brand “Buffalo Projects” · “For mentors” · “For
  developers” · “Sign in” · a campaign-specific primary action that enters
  the current product loop. Do not use directory language such as “Get on
  the map.”
- **Authenticated:** **Work** (`/app`) · avatar ▾ (Settings · "Your
  public page" → `/b/[handle]` · Sign out)
- **Editor pill:** "← Your work page"

### 4.2 The hub (`/app`) — "Your work"

Lead with the log, not the projects grid.

- **Header:** "Your work" + primary action **[Log something]** +
  persistent **[Copy your link]**.
- **Primary view — the log:** the stream ("This week" → earlier). Each
  entry shows what shipped, its actor (§3), and a visibility toggle.
- **Secondary — projects as filters:** chips/collections that filter the
  log; not the first thing shown.
- **Sources panel:** GitHub / CLI / MCP connection state — connecting
  sources must be visible and easy, or "logs itself" is hollow.
- **Owner activity heat map:** private source-ledger counts from
  RawWorkEvents across GitHub, MCP, CLI, manual, and artifact-parse
  inputs. It shows "Buffalo Projects saw work activity," not public
  verification.
- **Empty state:** "Nothing logged yet. Paste one thing you shipped."
  (Preserves the not-GitHub-gated entry — a hard constraint.)
- **Publish:** folds into the log — visibility is per entry/project. No
  separate "publish a proof page" ceremony.

### 4.3 The public page (`/b/[handle]`) — "[Name]'s work"

- Remove "proof page" framing **and** the internal scoring vocabulary
  leaking onto the reader: "Needs proof repair," "open gaps," "evidence
  sources," and the misused "Strongest public proof" maker label
  (`PublicProofSurfaces.tsx:234-247`, `FeaturedProofPacket.tsx:55`).
  Route readiness/gap diagnostics to the owner/edit view only.
- **Lead:** identity + strongest work as one confident object. Collapse
  the current triple-hero stack (FeaturedProofPacket → Identity →
  ProofSummary, `b/[handle]/page.tsx:369-397`) into one.
- **Body:** the public log (entries grouped by project) · vouches ·
  GitHub activity.
- **Drill-down:** keep per-project pages (`/b/[handle]/[project]`) as a
  click-through from a log entry; lead with the scroll. (Resolves prior
  open question 2.)
- **Section vocabulary:** "Journey" → the work timeline. `Builder.section
  Order` is *stored*, so renaming keys in `proofPageSections.ts` needs a
  read-compat shim, not a hard rename.
- **Shipped (2026-06-10):** blocks carry ecosystem-neutral labels
  (`SECTION_LABELS`: Work timeline / Witnessed work / Impact / Current ask)
  — labels only; the stored `sectionOrder` *keys* are unchanged, so no
  shim was needed. Code is one evidence type: `DEV_SECTIONS`
  (github-activity, languages, top-repos) render only when present and sit
  last in every default order.
- **Role-aware default order:** `defaultSectionOrder(track)` in
  `proofPageSections.ts` — operators lead with projects/validation/impact
  and bury dev blocks; builders surface GitHub higher. Used when no
  `sectionOrder` is stored, so a new record is fitting with zero edits.
  `parseSectionOrder`/`sectionItemsToOrder` are the shared read/write utils
  (the public page, the `/edit` editor, and the in-place OwnerToolbar
  "Customize" panel all use them).
- **Curated theme:** `Builder.theme` (`midnight`|`graphite`|`indigo`,
  default midnight) persisted via `PUT /api/builder`; applied as scoped
  `[data-profile-theme]` overrides. Presentational only — deliberately
  **not** in the JSON twin (the agent record carries work, not styling).

### 4.4 Discover (`/discover`) — deleted/deferred (updated 2026-05-31)

Discover overclaimed ("filter by shipped work, not keywords" while
retrieval is substring matching, `discoverySearchService.ts:536`) against
a near-empty directory, and it's off the pure-outbound critical path. It
is now **deleted/deferred for the public-now launch**, mirroring how
Programs UI is handled:

- Removed the old org-facing nav entry and the `/app` hub sidebar entry.
- Removed from the landing (Org door / three-door framing removed; the
  "Need a builder? Search by what they shipped" section deleted) and from
  the `/in/buffalo` + `/at/[school]` community door grids.
- `/discover` and `/app/discover` are not active UI routes.
- Public API paused: `/api/discover/{search,parse-query,org/signup}`
  return paused responses. Org-auth `/api/discover/org/*` left intact but
  unreachable (no UI).
- Kept in repo: API/service substrate where tests still cover it.
  Reactivation = founder strategy review, route review, restore UI from
  git history, restore nav/landing entries, and unpause relevant API.
- **Do not** rebuild semantic search. Reactivate only with real supply +
  demonstrated org demand (Phase 2 / signal-gated).

### 4.5 Public browse/showcase — deleted/deferred (updated 2026-05-31)

No public browse or showcase right now. The product is purely outbound:
make your page, send the link.

- The public sample `/example` and directory pages `/in/buffalo` and
  `/at/[school]` are not active UI routes. Original page bodies are
  preserved in git history.
- All entry points removed: "See an example" / "See a live example"
  (landing hero both branches, nav desktop+mobile, agents, developers,
  404, discover notice) and "See Buffalo builders" (landing closer).
- Reactivation = founder strategy review, route review, restore page
  bodies from git history, and re-add links deliberately.

## 5. Constraints preserved (do not break)

- **Not GitHub-gated** — paste-one-thing stays the entry path.
- **Pure outbound** — the log is *your* single-player log, not a network
  feed. A reverse-chron stream risks *looking* social; no follow / feed /
  reactions / comments.
- **Builder-controlled visibility** — per entry/project; default private.
- **Raw source privacy** — RawWorkEvents and contribution requests are
  owner/admin-only substrate. Public pages never serialize them.
- **Buffalo identity** — `BuffaloSchool` enum stays hardcoded; no new
  cities.
- **Naming debt** — rename *labels*, shim *stored keys*. Don't casually
  rename Firestore-stored fields (`sectionOrder`, `WorkEntry` shape, and
  the documented `cohort_readiness` / `coachDrafts` / `evidenceTrack`
  set).

## 6. Phasing (reconciles redesign conviction with signal discipline)

The full re-architecture does **not** block launch. Incoherent vocabulary
*does* contaminate launch signal, so the cheap legibility fixes are
pre-launch; the heavy log work is not.

### Phase 0 — pre-launch, legibility-critical (today / this-week)

**STATUS: shipped + browser-verified 2026-05-28.** No schema change.

- [x] Vocabulary contract (§1): Now / Drop a project / My work / Open app
  → Work / Show your work / Your public page / Your work, across both
  `AdaptiveNav` and `PublicNav`; brand "Buffalo" → "Buffalo Projects".
- [x] Stripped the public-page trust leak (scoring vocab) and collapsed
  the hero to identity-led + one work object; removed `ProofSummary`
  from the hero (§4.3). Verified on `/b/jacobrhinehart`.
- [x] Nipped Discover overclaim copy ("filter by shipped work, not
  keywords") to honest plain-English + early-directory framing (§4.4).
- [x] Swept user-facing "proof page" across landing, meta, marketing,
  in-product strings; relabelled the "Journey" section → "Timeline".
- [x] Positioning line locked (§8a): "Show your work — for Buffalo
  builders shipping anything." (Was "college builders"; updated 2026-06-12
  to match the committed artifact-agnostic mission.)
- Verification at the time: full `typecheck` + `lint --max-warnings=0`
  clean; 16 Vitest tests in touched areas passed; landing and a real
  `/b/[handle]` page rendered and screenshot-checked. `/example` was
  later removed as part of the public browse deferral.

### Phase 1 — the log re-architecture (this-week / two-week)

**STATUS: shipped + verified 2026-05-28.** The "logs itself" magic.

- [x] Unified log read-model unioning WorkEntry + published Milestones
  (`app/(authenticated)/app/lib/workLog.ts` — `buildWorkLog`). A view, no
  storage merge, no migration (§2.1). Unit-tested (5 tests).
- [x] Actor attribution (`describeActor`): each entry shows "from
  GitHub" / "added by you" / "logged by your AI co-pilot" (from
  `agent-draft`/`agentDrafted`) / "via buffalo push" (§3). Agents are now
  a visible actor on the log.
- [x] Hub `/app` re-leads with the **Your work** log; **Projects**
  demoted to a collection below; header reframed to the log; "My work" →
  "Your public page" (§4.2). Browser-verified on `/app` as a real builder.
- **Shipped:** `WorkEntrySource` now includes `mcp`/`cli`/`agent`; API-key
  writers can name themselves, and the CLI writes `source: "cli"` so the
  hub renders those entries as "via buffalo push."
- Verification: full `typecheck` + `lint --max-warnings=0` clean; 5
  `workLog` unit tests pass; `/app` rendered + screenshot-checked.

### Phase 2 — signal-gated, post-launch (only if pull)

- Converge log storage onto one object.
- Expand contributed-project owner claim UX after the private
  ExternalProjectRef / ContributionRequest foundation proves useful.
- Deeper Discover / two-sided discovery — only with real supply +
  demonstrated org demand.
- Agent-reader GTM surfaces (see §9), driven by `/gtm`.

### Current checkpoint — 2026-05-31

This checkpoint reflects the current repo surface after the work-record pass.
It is the actionable implementation path until a founder strategy review
changes the focus.

**What is now true in product:**

- `/join` starts from one work source and previews a first private work record.
  The rendered route says "work record" and "Sources found," not "proof page"
  or "Evidence found."
- `/app` leads with the owner work log, includes a composer for logging work,
  shows a source activity heat map, and lets the builder edit, publish/private,
  attach projects, and request vouches from individual log rows.
- `/app/[projectId]` is a focused work-record workspace. It shows the project
  work log, source connection state, publish readiness, and source filters
  across GitHub, MCP, CLI, manual, and agent entries. Project work rows now
  support the same edit, visibility, and vouch controls as the hub log.
- `/b/[handle]` and `/b/[handle]/[project]` read as public work velocity
  records: work entries, sources, vouches, public velocity, and source-backed
  project drill-downs.
- `/b/[handle]/json`, `project.md`, density/product-judgment guidance, and the
  vouch flow now use work signals and sources as the product language.
- RawWorkEvents, ExternalProjectRefs, ContributionRequests, and first WorkEntry
  creation from join exist as the private substrate for source ingestion and
  contributed work.

**Remaining product gaps:**

- The public builder page still has multiple work objects near the top. The
  direction is right, but the page should eventually collapse into one
  unmistakable first-viewport work record with latest work, strongest work,
  source coverage, and validation in one frame.
- The owner heat map is present, but source filters and date drill-downs are
  still basic. The next pass should let a builder click a day/source and see the
  exact work events behind it.
- Contribution requests have data/API substrate, but email/token review UX is
  not complete enough to present as an end-to-end owner confirmation loop.
- Legacy internal names such as `proofSuggestions`, `evidenceBindings`, and
  `artifact_parse` remain as storage/API naming debt. Keep compatibility and
  translate labels at the UI/serialization boundary.

**Mobbin pattern input:**

Use Vercel/Render-style activity feeds and Airtable/ClickUp-style row controls
as the closest pattern family: dense log rows, source/status filters, inline
actions, and an adjacent inspector. Avoid portfolio or marketing-page patterns
for the core work-record surface.

**Next implementation path:**

1. **Make heat-map drill-down real.** Clicking a day/source should filter the
   owner log to the underlying RawWorkEvents/WorkEntries and show source counts
   without exposing private payloads publicly.
2. **Complete contribution confirmation only after owner review UX is honest.**
   Build token review, owner claim, confirm/decline, and contributor status
   before any public contributed-work display.
3. **Collapse the public first viewport.** Replace stacked public summary
   surfaces with a single work-record frame that answers: latest work, strongest
   work, source coverage, validation, and what to inspect next.
4. **Keep deleted/deferred surfaces deleted.** Do not rebuild browse, discover,
   feed, comments, reactions, directories, or passive event calendars while the
   work-log loop is still the launch bottleneck.

**Verification evidence for this checkpoint:**

- Focused Vitest coverage for join, hub work log, project workspace, public
  builder page, public project drill-down, public JSON, export helpers,
  product judgment, and proof-suggestion compatibility.
- `@buffalo/web` typecheck and lint pass.
- `@buffalo/density` and `@buffalo/projectmd` typecheck pass.
- Browser-rendered `/join` confirms the work-record/source copy in the actual
  route.

## 7. Code contract (where the work lands)

| Change | File |
| --- | --- |
| Nav labels + brand fix | `AdaptiveNav.tsx` |
| Hub re-leads with log over projects | `app/(authenticated)/app/HomeScreen.tsx` |
| Section vocabulary + stored-order compat | `constants/proofPageSections.ts`, `b/[handle]/page.tsx` |
| Strip scoring vocab, collapse hero | `FeaturedProofPacket.tsx`, `ui-next/PublicProofSurfaces.tsx` |
| Extend source enum | `packages/schema`, `types/domain.ts` |
| Unified log read-model | new service in `apps/web/src/services/` |
| Discover copy nip | `discover/` surface + landing |
| "proof page" string sweep | repo-wide |

## 8. Strategy override — propagated (done 2026-05-28)

"Work" replacing "proof page" is fully propagated to the locked docs:

- `STRATEGY.md`, `CLAUDE.md`, and `DOMAIN.md` — every in-body "proof
  page" product noun reference rewritten to the "work" noun. Current docs
  may mention "proof page" only to ban or retire the phrase.

## 8a. Positioning line

**Updated 2026-06-09** (follows the 2026-06-08 strategy checkpoint: the
felt pain is the post-ship moment — being seen and believed — not a
logging habit). The hero line is now **"Claim what you shipped."** with a
receipts support line: real commits, real links, and people who saw the
work, in a record the builder's tools keep current. "Work" remains the
product noun; "claim" is the entry verb at the post-ship moment; velocity
remains the progression feature, not the headline. The record positions
*upstream* of resumes and portfolios — they make claims, it holds the
receipts — never as a competing portfolio site. `/gtm` may sharpen
audience, channel, and proof, but it should not return to "public work
page" as the primary promise.

## 9. GTM handoff (for `/gtm`)

The noun is the positioning, so `/product` and `/gtm` share this input:

- **Positioning:** "Show your work velocity."
- **Marketing tense:** future-facing and continuous. Landing copy should
  describe what Buffalo Projects will ship next, not only what exists
  today.
- **Audience:** Buffalo / WNY builders *mid-build* — artifact-agnostic (code, hardware, docs, civic/operator work); not job-hunting. (Updated 2026-06-12; was "Buffalo CS builders.")
- **Inputs:** MCP, GitHub, links, resumes/docs, CLI, manual work, and
  validation.
- **Agent/docs path:** a straight-to-the-point docs page is a valid next
  push option. JSON twin, `/api/mcp`, `/llms.txt`, and `project.md`
  remain capabilities, not the landing headline.
- **Signal that matters:** return-to-log retention, not one-time publish.

The GTM engine should treat work velocity as the product foundation, not
the entire company ceiling. Valid GTM pushes may include event output
pages, Buffalo Problem Bounties, weekly shipped-work artifacts, mentor
asks, and ecosystem intelligence surfaces when they feed builder
activation, project creation, work logging, validation, or opportunity
routing.

Invoke `/gtm` to turn this into audience / channel / threshold. Do not
plan the launch here.

## 10. Evidence that would change this bet

The falsifiable assumption under the whole reframe:

- **Does a Buffalo builder feel the post-ship decay pain?** Spend 30 minutes
  watching how one currently tracks what they shipped (Notion? GitHub?
  nothing?). Any builder type counts — code, hardware, civic, operator.
  If they feel no pain at the moment the work goes invisible, the "rescue
  at the post-ship moment" framing is wrong and the static send-artifact
  framing returns. (Updated 2026-06-12; was "CS student" / "logging pain.")
- **Launch signal:** do builders publish *and return to log again*?
  Retention, not just first publish, validates the log as the object.
