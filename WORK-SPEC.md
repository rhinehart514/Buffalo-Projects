# WORK-SPEC.md

The redesign contract. Read before implementing the "Work" reframe.

Sits alongside `STRATEGY.md` (the bet), `DOMAIN.md` (data model), and
`CLAUDE.md` (how to work). Where this spec and those docs disagree on the
primary noun, **this spec is the newer decision** — but the override is
not yet propagated (see §8). Get founder sign-off before editing the
locked docs.

## 0. The decision in one paragraph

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
| Landing headline | **Show your work velocity.** |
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

The reframe is a re-ranking of entities that already exist.

```
Your work  (the object)
 └─ log entries          ← ATOMIC UNIT. one shipped thing.
     │                     each carries an ACTOR (see §3)
     ├─ grouped by → projects   ← DEMOTED to a collection/tag
     │                            over entries, not the lead object
     ├─ endorsed by → vouches   ← attach to a project or entry
     └─ visibility: per entry/project (private | link | public)
```

- **The log** = the reverse-chronological stream of entries.
- **The public page** = the readable output of the velocity record: the
  public slice of the log + identity + vouches.
- **A project** survives, demoted: a quiet grouping/filter over entries,
  never the first thing a builder sees. (Resolves prior open question 1.)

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

### 4.0 Landing next-push chooser

The landing timer is a choice surface. It should count down to a
decision point and let people pick which next push Buffalo Projects
should ship, instead of presenting one predetermined artifact.

The surrounding marketing narrative should be future-tense and
continuous: Buffalo Projects will keep shipping public GTM pushes, and
the community can help choose what ships next. Do not make the timer feel
like a one-off launch countdown.

Approved option set:

1. **Link projects to past Buffalo events** - builders attach projects
   to hackathons, showcases, classes, pitch nights, and competitions.
2. **Event organizers validate outcomes** - organizers can confirm
   winners, finalists, demos, prizes, or participation.
3. **Developer and agent docs** - a direct docs page for MCP, GitHub,
   links, resumes/docs, JSON, `project.md`, and agent consumption.

Rules:

- Explain "push" in plain language before using it as a noun.
- Use explicit shipping language: "what should Buffalo Projects ship
  next?", "next public push", and "shipping continuously."
- If votes/selections are not persisted yet, do not fake persistence.
- The chooser must not create a peer feed, popularity leaderboard, or
  generic browse surface.
- The winner becomes the next GTM artifact only after founder approval
  and implementation scope review.

### 4.1 Nav (`AdaptiveNav.tsx`)

- **Logged out:** brand "Buffalo Projects" · "For orgs" (`/discover`) ·
  "For developers" · "Example" · "Sign in" · **[Show your work]**
  (`/join`)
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

### 4.4 Discover (`/discover`) — deferred (done 2026-05-28)

Discover overclaimed ("filter by shipped work, not keywords" while
retrieval is substring matching, `discoverySearchService.ts:536`) against
a near-empty directory, and it's off the pure-outbound critical path. It
is now **deferred for the public-now launch**, mirroring how Programs is
handled — fully reversible, code kept:

- Removed from both navs ("For orgs") and the `/app` hub sidebar.
- Removed from the landing (Org door → three-doors is now two; the
  "Need a builder? Search by what they shipped" section deleted) and from
  the `/in/buffalo` + `/at/[school]` community door grids.
- `/discover` is a noindexed deferral notice; `/app/discover` redirects to
  `/app`; `Disallow: /discover` added to `robots.txt`.
- Public API paused: `/api/discover/{search,parse-query,org/signup}`
  return paused responses. Org-auth `/api/discover/org/*` left intact but
  unreachable (no UI).
- Kept in repo: the `/discover` route group, `DiscoverScreen`,
  `DiscoverSearchScreen`, `discoverySearchService.ts`. Reactivation =
  rewire `/discover/page.tsx`, restore nav/landing entries, unpause API.
- **Do not** rebuild semantic search. Reactivate only with real supply +
  demonstrated org demand (Phase 2 / signal-gated).

### 4.5 Public browse/showcase — deferred (done 2026-05-28)

No public browse or showcase right now. The product is purely outbound:
make your page, send the link. Deferred, reversible, code kept in git:

- The public sample `/example` and the directory pages `/in/buffalo` and
  `/at/[school]` now `redirect("/")`. Original page bodies +
  `DirectoryBuilderCard` preserved in git history.
- `Disallow: /example`, `/in`, `/at` added to `robots.txt`.
- All entry points removed: "See an example" / "See a live example"
  (landing hero both branches, nav desktop+mobile, agents, developers,
  404, discover notice) and "See Buffalo builders" (landing closer).
- Reactivation = restore the page bodies from git, re-add the links,
  drop the robots `Disallow`s.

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
  from the hero (§4.3). Verified on `/b/jacob-rhinehart`.
- [x] Nipped Discover overclaim copy ("filter by shipped work, not
  keywords") to honest plain-English + early-directory framing (§4.4).
- [x] Swept user-facing "proof page" across landing, meta, marketing,
  in-product strings; relabelled the "Journey" section → "Timeline".
- [x] Positioning line locked (§8a): "Show your work — for college
  builders shipping in Buffalo."
- Verification: full `typecheck` + `lint --max-warnings=0` clean; 16
  Vitest tests in touched areas pass; landing, `/example`, and a real
  `/b/[handle]` page rendered and screenshot-checked.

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

- `STRATEGY.md`, `CLAUDE.md`, `DOMAIN.md`, and
  `.movement/context/product-truth.md` — every in-body "proof page"
  prose reference rewritten to the "work" noun, plus a top-of-file
  noun-update note pointing here. Zero stray "proof page" prose remains
  (only the notes' explicit "'proof page' is retired" mentions).

## 8a. Positioning line

The hero/positioning line is now **"Show your work velocity."** The
supporting line should explain Buffalo Projects plainly: it connects
projects, GitHub, links, resumes/docs, MCP/CLI, and validation into a
record of what a builder keeps shipping. `/gtm` may sharpen audience,
channel, and proof, but it should not return to "public work page" as the
primary promise.

## 9. GTM handoff (for `/gtm`)

The noun is the positioning, so `/product` and `/gtm` share this input:

- **Positioning:** "Show your work velocity."
- **Marketing tense:** future-facing and continuous. Landing copy should
  describe what Buffalo Projects will ship next, not only what exists
  today.
- **Audience:** Buffalo CS builders *mid-build* (not job-hunting).
- **Inputs:** MCP, GitHub, links, resumes/docs, CLI, manual work, and
  validation.
- **Agent/docs path:** a straight-to-the-point docs page is a valid next
  push option. JSON twin, `/api/mcp`, `/llms.txt`, and `project.md`
  remain capabilities, not the landing headline.
- **Signal that matters:** return-to-log retention, not one-time publish.

Invoke `/gtm` to turn this into audience / channel / threshold. Do not
plan the launch here.

## 10. Evidence that would change this bet

The falsifiable assumption under the whole reframe:

- **Does a Buffalo CS student feel logging pain?** Spend 30 minutes
  watching how one currently tracks what they shipped (Notion? GitHub?
  nothing?). If they feel no logging pain, the "work log" noun is wrong
  and the static send-artifact framing returns.
- **Launch signal:** do builders publish *and return to log again*?
  Retention, not just first publish, validates the log as the object.
