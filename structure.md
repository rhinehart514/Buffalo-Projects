# structure.md — Buffalo Projects

The decided spine (hand-set, persisted) over the current map (auto-derived, rewritten each run).
Constrained by `MISSION.md` and `POSITIONING.md` above. Peer to STRATEGY.md / WORK-SPEC.md.
Last refreshed from the live product: 2026-06-11. Session refinement appended 2026-06-12 (see below).

## Decided spine

**Central call:** Buffalo Projects is centered on **the builder's
self-filling record** — the page a builder sends (a 3-second human
verdict) that *fills itself* from their work and shows what changed over
time. Person-anchored as the home object, but a **record, not a curated
profile**: it populates from the work; it is not hand-assembled. (Set
2026-06-11, sharpening the prior "work velocity" call of 2026-05-29 to
re-anchor the home object on the builder's record per the committed
mission and positioning. Founder: "1 to start, 2 to make it easier for
everyone.")

The atomic unit *beneath* the record is the **work log entry** — the
substrate that makes the record fill itself and stay readable by both
people and agents. The category research (2026-06-11) found no live
product combines a person as home object + a self-filling log as the
proof layer + projects as containers; this central call is that
un-shipped combination.

**The standing discipline (watch-item):** the record must never slide
into a *curated profile*. The moment a builder hand-assembles it like a
LinkedIn/Peerlist page, the differentiation (fills itself, agent-readable,
un-fakeable) collapses. Owner controls exist (reorder/hide blocks,
themes via OwnerToolbar) — these are *presentation* of a record that
fills itself, not manual authorship of claims. Hold that line in features
and UX.

**Core nouns (emphasis ranking — *kinds* are canonical in `DOMAIN.md`
§"Object model").** This list ranks what the product leads with; it does
**not** decide what is a stored thing. Each entry is tagged with its kind
so the old conflation (ranking a view and two fields next to real objects)
does not return. The home *object* is `Builder`; the home *view* is the
Record. Where this ranking and the DOMAIN.md object model disagree on
*kind*, DOMAIN.md wins.

- **Record** *(view of `Builder` + public work + vouches)* — the
  builder's self-filling, sendable page (`/b/[handle]`). The product's
  home **view**: a 3-second human verdict up top, the exhaustive machine
  version in its JSON twin. (The home *object* it renders is `Builder`.)
- **Work log entry** *(object: `WorkEntry`)* — the atomic unit: one
  shipped thing, carrying an *actor* and a *source*. What fills the
  record. (Founder's "2".)
- **Actor** *(attribute of `WorkEntry`)* — who/what produced an entry
  (human, CLI, MCP, agent): a first-class, *visible* field — but a field,
  not a thing. Matches the shipped production standard (one data model,
  every write carries an actor — Linear/Notion, research 2026-06-11).
- **Source / provenance** *(attribute of `WorkEntry`)* — where an entry
  came from (github_commit, github_release, manual, mcp, cli, agent): the
  proof anchor that makes an entry un-fakeable. Carries the "proof" value
  without making proof the center.
- **Project** — **the unit of meaning** (elevated 2026-06-12 from the prior
  "demoted grouping/tag"): the first-class middle layer between the record
  (person/home) and the work-log entry (atomic substrate). A project clusters
  entries, carries the builder's framing + evidence (`evidenceBindings`) +
  assets, and is what gets curated, sent, and matched. Already rich + co-ownable
  in the data model (`applicationAssets`, `pageConfig`, `coOwnerIds`) — the
  "demoted tag" framing was stale. Person > project > entry.
- **Vouch** — **DEFINED 2026-06-13: a named witness attesting to a specific
  piece of work** (provenance, not endorsement) — the un-fakeable proof layer
  for work that can't self-evidence (esp. non-code). Scoped to an
  entry/project; strengthens routing (a witnessed project applies stronger).
  **Validation = validate the WITNESS, not the work:** the witness actively
  confirms (the builder can't self-create it) + is identifiable (own
  record/identity) + states how they know; weight = standing + relationship;
  collusion handled by transparency (reader judges), never enforcement. A
  **backer** is a high-standing witness whose vouch carries more weight /
  opens doors (this resolves the "mentor surfaces after established" role).
  Still a core noun, not the center; **BUILD still deferred** (needs the
  witness to act + real work + mentors present → gated on builder mass). The
  near-term moat stays the agent-readable record (see the 2026-06-12 section);
  vouch is the deeper post-adoption provenance layer — now defined, ready to
  build when mass exists.

**Main loop:** ship → **catch** (the rescue moment — paste, or auto-capture,
before the work goes cold) → the record **fills itself** (entries
aggregate with actor + source) → **show** (send the verdict page) →
**validate** (vouch) → **opportunity** → back to ship. The rescue/catch
step is foregrounded per the committed mission ("caught at the moment it
would go cold").

**Review/approve step (agent-era, required):** agent-drafted work enters
as a *draft* an owner keeps or discards (state: draft → kept | discarded;
OwnerPrivateGate on `/b/[handle]`; account is the keep-gate). Matches
shipped best practice (agent writes → human approves — Linear/Notion).

**Two audiences, one surface, one set of nouns** (supersedes the prior
"two front doors / two homes" framing — resolved by the 2026-06-15
"record is the app" decision below; there are not two homes):
- **Human side** — one record surface, flipped between *tend* and *read*
  by a Preview toggle, not two addresses. `/join` (paste-first
  claim/rescue) is the way in; the authenticated record is where the owner
  tends it in place (workspace + OwnerToolbar, no `/edit` route); the same
  record reads publicly at `/b/[handle]` (and `/b/[handle]/[project]` for a
  project opened in place). What you *tend* is what you *send*. (Route note:
  `/app*` and `/b/[handle]` are mid-collapse onto this one surface — see
  the migration status under the 2026-06-15 section; until it lands, the
  old sibling routes still exist in the tree.)
- **Agent side** — the JSON twin `/b/[handle]/json`, the
  `buffalo-projects-mcp` package (~23 tools, read + write), the CLI. For
  the agent, this surface *is* the structure. (Per-record JSON twins are
  barely shipped anywhere else — this is ahead of the field, not following
  it.)

**Agent-era pieces — carried, and one dropped:**
- Carried: work the product did on its own as a first-class noun (the
  actor + source + draft state); human side + agent side sharing nouns;
  the review/approve step.
- **Dropped: billing by outcome.** Nothing is priced or charged; no run
  or verified-result is sold yet. Add only when a metered unit exists.

## 2026-06-12 session refinement — the moat, the record's three jobs, build 1

A head-of-product / head-of-project working session (founder steering,
answering as a user) refined the spine. These decisions sit on top of the
Decided spine above; where they sharpen it, they win.

**The record's three jobs — ranked by what carries adoption, then retention:**

1. **Generate (inward) — the wedge.** Dump scattered raw work (repos,
   links, files, text, a pointed-at site) and the product *synthesizes a
   structured profile + projects out of it*. The intelligence is the
   **inward synthesis of the input, NOT outward artifact export** — a
   resume-PDF generator was explicitly rejected as the commodity the
   category dies on (ChatGPT's GitHub connector ships it free). Works at
   N=1, no ecosystem needed: this is the single-player utility that earns
   adoption and is the honest dogfood. Specced as Build 1 in
   `SYNTHESIS-SESSION.md`.
2. **Route — the payoff.** The record matches the builder to fresh Buffalo
   opportunities (scarce, explained, freshness-gated). **Unlocks on record
   maturity** (days/updates/density) — a thin record gets an honest "keep
   shipping, routing unlocks" rather than bad matches. Supply is staged:
   seed (today's curated 35 opps + 93 rooms) → live ingestion
   (`LiveOpportunitySource`, currently returns `[]` by design) →
   community-sourced.
3. **Connect (cohort) — DEFINED 2026-06-13, deployed when needed.** A small
   (4–6), bounded, **matcher-formed** group of builders (the same engine that
   routes builder→opportunity also routes builder→builder — "our tech"). Core
   long-term purpose = **shared opportunity pursuit** (builders matched because
   they're going for the same Buffalo programs/grants, pursuing them together —
   co-applicants + mutual motivation; the Route-native cut, not a generic
   social feature); accountability-to-ship and find-people-to-build-with kept
   open since deferred. It is a **retention trigger held in reserve** —
   deployed when retention becomes the binding constraint, not built
   speculatively. Bounded, NEVER a social network/directory/feed (the
   un-Polywork discipline). Needs builder density for the matcher.

**The moat is the agent-readable record, not the vouch.** Pressure-tested
against the professional-record graveyard (Polywork shut Jan 2025; Read.cv
acqui-hired + wound down Jan 2025) and the commoditization of generation
(ChatGPT GitHub connector, May 2025): each layer is weak alone. Founder's
call — **vouch is friction (needs a second party) and is deferred** to
post-adoption as the deeper provenance moat; the near-term moat is the
**agent-readable record that agents read AND write** (the `/json` twin +
MCP), defended on persistence + integration + low friction. Caveat held
consciously: this is a *convenience* moat, not an *un-fakeability* moat —
provenance comes off the bench once there are users worth defending, and
mentors joining (below) may un-defer it sooner.

**Retention is external, not builder revisits.** The graveyard proves
builders won't return to maintain a record. Retention = agents reading the
record on a cadence + auto-logging (self-fill) + the episodic opportunity
payoff. Accept low frequency; win by staying warm passively and being
*read*, not by daily active use.

**Tone north star: wholesome.** The crowd is left-skewed (mostly
early-stage). Being early must feel like chapter one, not the bottom of a
ladder — no status ranking, no quality scoring; thinness reads as early,
not empty; the empty state is a nudge, not an apology. A humble expert who
under-rates themselves is treated by the *weight of their work*, not their
modesty. (Ties together the existing no-quality-scoring and no-filler
rules under one word.)

**Inside IA = object-first; the record IS the app (2026-06-15, sharpens the
2026-06-12 "project-centric workspace" call).** The entire authenticated
inside is built around **one object: the builder's record**. What you *tend*
is what you *send* — tend-mode and read-mode are the **same surface**, flipped
by a Preview toggle, not two addresses (`/app` vs `/b/[handle]`) with two
layouts. This kills the prior **two-homes defect**. Projects, Work (the
self-fill log), Sources, and Vouches become **sections of** the record, not
sibling nav destinations; a project opens **in place**. **Sources are
promoted out of Settings** to a first-class section (they are the literal
mechanism of "fills itself"). The left rail becomes a **jump-rail of the
record's sections** + Preview/Publish, not a list of destinations. The IA stays
**adaptive / progressive** (sections reveal as the record matures), and
**Opportunities is a quiet earned lens**, never a peer nav item (mission
demotes it downstream). Decided via `/design` (founder picked "record is the
app" over a list+detail workspace and an agent-activity inbox); the prior
audit scored today's `/app` FIX (no nameable center / grid-of-equals). Spec +
Mobbin grounding + build sequence: `docs/design/inside-ia-record-is-the-app.md`.
The `VT_RECORD` continuity between `/app` and `/b/[handle]` is already wired, so
collapsing them is a finishing move, not a rebuild.

**Migration status (be honest in the doc, not aspirational): IN PROGRESS,
not landed.** The decision above is committed, and the new record-surface
components exist (`WorkspaceShell`, `RecordModeToggle`, `RecordPreview`,
`FeaturedRecord`, `RecordSources`). But the old sibling routes are still in
the tree — `(authenticated)/app/[projectId]`, `/app/projects`,
`/app/opportunities`, `/app/settings`. So *two IAs coexist right now*: the
new one-surface model is being built alongside the old destination model.
Until the sibling routes are folded into sections of the one record
surface (project opens in place; Sources/Work/Vouches become sections; the
rail becomes a jump-rail), treat "one surface" as the target, not the
shipped state. This is the one genuinely in-flight build in this doc —
everything else here is decided.

**Pointer:** Build 1 (the synthesis session) and its synthesis engine are
specced in `SYNTHESIS-SESSION.md`.

## Current map (auto-derived 2026-06-11 — do not trust as stored truth)

**Loop as actually built:** ship → `/join` paste extracts work
anonymously → account creation is the keep-gate → entries land
private+empty by default → owner publishes per-entry/project → public
slice renders on `/b/[handle]`, mirrored to `/json`. Validation (vouch
request) and opportunity legs exist in schema but are not yet exercised
by real users.

**Storage reality (converged 2026-06-11):** the `WorkEntry` is the single
stored shape. A milestone-grade update is a work entry carrying an optional
`narrative` (shipped/learned/next) plus metric/evidence — there is no
separate milestone store in the live read/write paths. `getWorkLog`
(`workLogService`) reads work entries only; the record page, JSON twin, hub
work log, landing strip, scoring, and MCP discovery all consume it.
`WorkEntry` has a full Zod schema; `WorkEntrySource`
(`github_commit | github_release | manual | mcp | cli | agent`) is the one
source enum. Verified: 732 unit tests + typecheck + screenshots. The old
`milestones` / `submissions` collections + their API routes still exist as
**orphaned dead code** (nothing reads them) pending a deletion pass.

**Surface map:** see status.html IA tree. Public (b/[handle], design,
agents, mentors, developers, vouch, invite, legal) · auth (join, signup,
signin) · authenticated hub (app, settings, projects, import, admin) ·
gtm (events — a severed temporary asset, own headerless route).

**Drift flags (live product vs decided call):**
1. **Dogfood gate one-click-from-open** — `/b/jacobrhinehart/json` = HTTP
   200 (live, GitHub linked); real projects exist but are private, so the
   central call ("a record that fills itself and gets sent") has zero
   *public* instances. The structure is built but unexercised in public.
   Prior "404" readings used the wrong handle (`jacob-rhinehart`, hyphen).
   The binding constraint is one visibility toggle, not a build.
2. **~~MCP-handshake step in `/join` fabricated~~ — RESOLVED 2026-06-11.**
   Verified against the live code: `/join` is now `work → account` only,
   with no fabricated MCP step. The agent handshake is introduced honestly
   on the hub instead — `JoinAccountStep` → `signUp` sets
   `onboardingCompleted: false`, so a paste-first builder lands on `/app`
   and `OnboardingTour` card 3 ("Your AI tools will log work for you")
   links to the real MCP key + CLI + GitHub in `settings#sources`. No
   fabrication remains. (Was drift flag #2; kept here as a closed record.)
3. **~~Central-call term drift~~ RESOLVED (2026-06-12/14)** — WORK-SPEC §0
   now re-anchors the home object to the builder's *record* (not "work"
   abstractly), and "work-velocity record" is retired as *public* copy
   (undiscoverable — POSITIONING.md) while kept as internal vocabulary. The
   re-anchoring is propagated. (Kept here as a closed record.)
4. **~~Audience drift~~ RESOLVED + PROPAGATED (2026-06-12)** — audience
   updated to the whole Buffalo / WNY builder ecosystem (artifact-agnostic:
   code, hardware, civic/operator, docs) in STRATEGY.md §Audience,
   WORK-SPEC §0/§9/§10, and gtm-context.md ICP + Personas. Routing reframe
   (record routes builder to matching opportunities — single-player-first,
   aggregated public supply) added to STRATEGY.md §6 and gtm-context.md.
