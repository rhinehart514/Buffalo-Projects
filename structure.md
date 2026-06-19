# structure.md — Buffalo Projects

The decided spine (hand-set, persisted) over the current map (auto-derived, rewritten each run).
Constrained by `MISSION.md` and `POSITIONING.md` above. Peer to STRATEGY.md / WORK-SPEC.md.
Last refreshed from the live product: 2026-06-11. Re-centered to cohort-first 2026-06-19 (see below); pre-cohort session refinements kept as the earned-vision layer.

## Decided spine

**Central call:** Buffalo Projects is centered on **the build-together
cohort** — a small group (4–6) of Buffalo builders matched on what
you're stuck on and what you want to learn next, meeting on a rhythm,
with a weekly speaker who's done it. The cohort is the engine. Events are
the door that fills it; the speaker is the draw that pulls people in; the
**record is the substrate** — the proof you leave with, not the center.
(Re-committed 2026-06-19, locked by the founder, sharpening the prior
"self-filling record" call of 2026-06-11/15. The center moves from the
page a builder *sends* to the room a builder *builds in*: a profile you
maintain dies; a group you build in compounds.)

The atomic substrate *beneath* the cohort is the **work log entry** —
what fills the record so the proof you leave with stays readable by both
people and agents. The record still matters; it is demoted from the home
object to the substrate the cohort runs on and the thing each builder
walks away holding.

**Posture — additive, not a competitor (hard constraint).** Buffalo
Projects is a **not-for-profit** connective layer, not another community
org and not a rival to the ones that exist. We point builders *to*
existing orgs and events, and **partner** where someone already does a
piece well: matched-group facilitation (GoodGrowth.ai), events
(BootSector and the hackathons), speakers (43North alumni and operators
who built here). More is better; nothing we build should step on a
partner's toes. This constrains structure: the cohort engine is allowed
to be the *layer over* existing events, not a walled garden that competes
with them.

**The standing discipline (watch-item):** the cohort must be **formed by
the matcher, never a self-serve social network/directory/feed** (the
un-Polywork discipline). The moment it becomes a place to follow people
or browse a roster, it stops being "4–6 builders matched on what you're
stuck on" and becomes the thing the graveyard proves people abandon.
Bounded, matched, earned by shipped work and showing up — never by
followers, likes, or vanity metrics. Hold that line in features and UX.

**Core nouns (emphasis ranking — *kinds* are canonical in `DOMAIN.md`
§"Object model").** This list ranks what the product leads with; it does
**not** decide what is a stored thing. Each entry is tagged with its kind.
The home *experience* is the **Cohort**; the **Record** is now a section
of a builder and the proof they leave with. Where this ranking and the
DOMAIN.md object model disagree on *kind*, DOMAIN.md wins.

- **Cohort** *(the engine — matcher-formed group of `Builder`s)* — a
  small (4–6), bounded group matched on what each builder is stuck on and
  wants to learn next, meeting on a rhythm with a weekly speaker. The
  product's center. (Build state: DEFINED, deployed when needed — see the
  homework on partner-vs-build; the matcher needs builder density.)
- **Speaker** *(the draw)* — a weekly guest who's done it (43North alumni,
  operators who built here). What pulls builders to the door and gives the
  cohort someone in the room who's been where they're going.
- **Event** *(the door)* — how the cohort fills. Often someone else's
  event we route builders to and layer onto, not one we own end-to-end
  (see the additive posture).
- **Record** *(view of `Builder` + public work + vouches — the
  substrate/proof)* — the builder's self-filling, sendable page
  (`/b/[handle]`): a 3-second human verdict up top, the exhaustive machine
  version in its JSON twin. **Demoted from the center to the proof you
  leave with** and a shareable asset (every published record advertises
  the cohort). It still has to fill itself and stay agent-readable — that
  is what makes it the un-fakeable thing a builder walks away with.
- **Work log entry** *(object: `WorkEntry`)* — the atomic unit: one
  shipped thing, carrying an *actor* and a *source*. What fills the record.
- **Actor** *(attribute of `WorkEntry`)* — who/what produced an entry
  (human, CLI, MCP, agent): a first-class, *visible* field — but a field,
  not a thing. Matches the shipped production standard (one data model,
  every write carries an actor — Linear/Notion, research 2026-06-11).
- **Source / provenance** *(attribute of `WorkEntry`)* — where an entry
  came from (github_commit, github_release, manual, mcp, cli, agent): the
  proof anchor that makes an entry un-fakeable. Carries the "proof" value
  without making proof the center.
- **Project** — the unit of meaning: the first-class middle layer between
  the builder and the work-log entry. A project clusters entries, carries
  the builder's framing + evidence (`evidenceBindings`) + assets, and is
  what gets curated, sent, and matched. Rich + co-ownable in the data
  model (`applicationAssets`, `pageConfig`, `coOwnerIds`). Builder >
  project > entry.
- **Vouch** — a named witness attesting to a specific piece of work
  (provenance, not endorsement) — the un-fakeable proof layer for work
  that can't self-evidence (esp. non-code). Scoped to an entry/project.
  **Validation = validate the WITNESS, not the work:** the witness
  actively confirms (the builder can't self-create it) + is identifiable
  (own record/identity) + states how they know; weight = standing +
  relationship; collusion handled by transparency (reader judges), never
  enforcement. A **backer** is a high-standing witness whose vouch carries
  more weight / opens doors. A core noun, not the center; **BUILD still
  deferred** (needs the witness to act + real work + mentors present →
  gated on builder mass).

**Main loop (re-centered 2026-06-19):**

**event (the door)** → **matched cohort of 4–6 (the engine)** → **weekly
speaker (the draw)** → **work seen + record fills itself (the proof you
leave with)** → **a line into real Buffalo opportunities** → **talent
stays in Buffalo** → back to the next event.

The record-internal loop (ship → catch before the work goes cold → the
record fills itself with actor + source → show → validate via vouch)
still runs — but it now runs *inside* the cohort step, as how a builder's
work gets seen and how they walk away with proof. It is the substrate
under the main loop, not the main loop itself.

**Review/approve step (agent-era, required):** agent-drafted work enters
as a *draft* an owner keeps or discards (state: draft → kept | discarded;
OwnerPrivateGate on `/b/[handle]`; account is the keep-gate). Matches
shipped best practice (agent writes → human approves — Linear/Notion).

**Two audiences, one record surface, one set of nouns** (this governs the
*record* substrate, not the cohort engine — the cohort is the live room,
the record is what each builder tends and sends):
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

**Multi-engine, engines accrete.** Events (door), cohort (engine),
speaker (draw), record (substrate/proof), the dataset (the scene's
memory). Light one engine first; the rest accrete. The cohort is the one
to light first because it is the center; the record is already the most
built, so it serves as the proof layer the first cohort leaves with while
the cohort engine is stood up.

**Agent-era pieces — carried, and one dropped:**
- Carried: work the product did on its own as a first-class attribute (the
  actor + source + draft state); human side + agent side sharing nouns;
  the review/approve step.
- **Dropped: billing by outcome.** Not-for-profit — nothing is priced or
  charged. (This is now a mission-level commitment, not a deferral.)

## The earned vision — the execution / record layer (NOT the present pitch)

The deep record-as-execution-layer work below was the prior center. Under
the locked cohort-first mission it is **demoted to the earned vision**:
where the record substrate goes once the cohort engine is running and
builders have enough mass that an agent-readable, self-filling proof layer
compounds. It is what we grow *into*, not what we lead with. Kept here
because it is real, researched, and largely built — it is the substrate
the cohort already runs on, and the honest dogfood.

**The record's three jobs — ranked by what carries adoption, then
retention (these are jobs of the *substrate*, in service of the cohort):**

1. **Generate (inward) — the single-player utility.** Dump scattered raw
   work (repos, links, files, text, a pointed-at site) and the product
   *synthesizes a structured profile + projects out of it*. The
   intelligence is the **inward synthesis of the input, NOT outward
   artifact export** — a resume-PDF generator was explicitly rejected as
   the commodity the category dies on (ChatGPT's GitHub connector ships it
   free). Works at N=1, no ecosystem needed: this is the honest dogfood
   and the proof a builder leaves a cohort with. Specced as Build 1 in
   `SYNTHESIS-SESSION.md`.
2. **Route — the payoff.** The record matches the builder to fresh Buffalo
   opportunities (scarce, explained, freshness-gated) — the **"line into
   real opportunities"** step of the main loop. **Unlocks on record
   maturity** (days/updates/density) — a thin record gets an honest "keep
   shipping, routing unlocks" rather than bad matches. Supply is staged:
   seed (today's curated 35 opps + 93 rooms) → live ingestion
   (`LiveOpportunitySource`, currently returns `[]` by design) →
   community-sourced.
3. **Connect (the cohort) — now the center, not job #3.** Re-centered
   2026-06-19: the matched group is no longer a retention trigger held in
   reserve — it is the product's engine. The same matcher that routes
   builder→opportunity also routes builder→builder ("our tech"). The
   long-term purpose stays **building and learning together** (matched on
   what you're stuck on + what you want to learn next), with shared
   opportunity pursuit (co-applicants going for the same Buffalo
   programs/grants) as one strong native cut. Still **bounded, NEVER a
   social network/directory/feed**. Still needs builder density for the
   matcher — which is why the record substrate (jobs 1–2) earns the
   adoption that fills the first cohorts.

**The record substrate's moat is that it's agent-readable, not the
vouch.** Pressure-tested against the professional-record graveyard
(Polywork shut Jan 2025; Read.cv acqui-hired + wound down Jan 2025) and
the commoditization of generation (ChatGPT GitHub connector, May 2025):
each layer is weak alone. Founder's call — **vouch is friction (needs a
second party) and is deferred** to post-adoption as the deeper provenance
moat; the near-term substrate moat is the **agent-readable record that
agents read AND write** (the `/json` twin + MCP), defended on persistence
+ integration + low friction. Caveat held consciously: this is a
*convenience* moat, not an *un-fakeability* moat. (The deeper point under
cohort-first: the record is the substrate, the **cohort and the room are
the felt thing** — belonging is manufactured by building together, not by
a card. The moat that matters most is the scene, not the page.)

**Record retention is external, not builder revisits.** The graveyard
proves builders won't return to maintain a record. Record retention =
agents reading it on a cadence + auto-logging (self-fill) + the episodic
opportunity payoff. (Cohort retention is a different thing — that comes
from the room, the rhythm, and the weekly speaker, not from the record.)

**Tone north star: wholesome.** The crowd is left-skewed (mostly
early-stage). Being early must feel like chapter one, not the bottom of a
ladder — no status ranking, no quality scoring; thinness reads as early,
not empty; the empty state is a nudge, not an apology. A humble expert who
under-rates themselves is treated by the *weight of their work*, not their
modesty.

**Inside IA = object-first; the record IS the app (record-substrate IA;
2026-06-15).** The authenticated record surface is built around **one
object: the builder's record**. What you *tend* is what you *send* —
tend-mode and read-mode are the **same surface**, flipped by a Preview
toggle, not two addresses (`/app` vs `/b/[handle]`). Projects, Work (the
self-fill log), Sources, and Vouches are **sections of** the record, not
sibling nav destinations; a project opens **in place**. **Sources are
promoted out of Settings** to a first-class section. The left rail is a
**jump-rail of the record's sections** + Preview/Publish. The IA stays
**adaptive / progressive** (sections reveal as the record matures), and
**Opportunities is a quiet earned lens**, never a peer nav item. Spec +
Mobbin grounding + build sequence: `docs/design/inside-ia-record-is-the-app.md`.
(Note: this is the IA of the *record substrate*. The cohort engine's own
surface — the room, the speaker schedule, the matched group — is not yet
designed; it is the next IA to build now that the cohort is the center.)

**Migration status (be honest, not aspirational): IN PROGRESS, not
landed.** The record-surface decision is committed and the new components
exist (`WorkspaceShell`, `RecordModeToggle`, `RecordPreview`,
`FeaturedRecord`, `RecordSources`). But the old sibling routes are still
in the tree — `(authenticated)/app/[projectId]`, `/app/projects`,
`/app/opportunities`, `/app/settings`. So *two record IAs coexist right
now*. Until the sibling routes fold into sections of the one record
surface, treat "one surface" as the target, not the shipped state.

**Pointer:** Build 1 (the synthesis session) and its synthesis engine are
specced in `SYNTHESIS-SESSION.md`.

## Current map (auto-derived 2026-06-11 — do not trust as stored truth)

**Loop as actually built:** ship → `/join` paste extracts work
anonymously → account creation is the keep-gate → entries land
private+empty by default → owner publishes per-entry/project → public
slice renders on `/b/[handle]`, mirrored to `/json`. Validation (vouch
request) and opportunity legs exist in schema but are not yet exercised
by real users. **The cohort engine is not yet built** — it is the
committed center but exists only as the matcher concept + the deferred
"Connect" job; no cohort has been formed or run.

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
gtm (events — a severed temporary asset, own headerless route). (The
cohort/room/speaker surfaces do not exist yet.)

**Drift flags (live product vs decided call):**
1. **Cohort engine unbuilt vs cohort-first mission** — the locked center
   (the matched 4–6 cohort + weekly speaker) has **no live surface or
   running instance**; the product as built is still the record substrate.
   This is the headline gap: the mission re-centered 2026-06-19, the build
   has not followed yet. Not a defect to hide — the honest state is "record
   substrate is built and mature; the cohort engine it serves is the next
   thing to build."
2. **Dogfood gate one-click-from-open** — `/b/jacobrhinehart/json` = HTTP
   200 (live, GitHub linked); real projects exist but are private, so the
   record substrate has zero *public* instances. The structure is built but
   unexercised in public. The binding constraint is one visibility toggle,
   not a build.
3. **~~MCP-handshake step in `/join` fabricated~~ — RESOLVED 2026-06-11.**
   Verified against the live code: `/join` is now `work → account` only,
   with no fabricated MCP step. The agent handshake is introduced honestly
   on the hub instead — `JoinAccountStep` → `signUp` sets
   `onboardingCompleted: false`, so a paste-first builder lands on `/app`
   and `OnboardingTour` card 3 ("Your AI tools will log work for you")
   links to the real MCP key + CLI + GitHub in `settings#sources`. No
   fabrication remains. (Kept here as a closed record.)
4. **~~Central-call term drift~~ RESOLVED (2026-06-12/14)** — WORK-SPEC §0
   now re-anchors the home object to the builder's *record* (not "work"
   abstractly), and "work-velocity record" is retired as *public* copy
   (undiscoverable — POSITIONING.md) while kept as internal vocabulary.
   (Kept here as a closed record. NOTE: the cohort-first re-center of
   2026-06-19 supersedes "record is the central call" — propagating this to
   WORK-SPEC/STRATEGY/POSITIONING is a pending sweep.)
5. **~~Audience drift~~ RESOLVED + PROPAGATED (2026-06-12)** — audience
   updated to the whole Buffalo / WNY builder ecosystem (artifact-agnostic:
   code, hardware, civic/operator, docs) in STRATEGY.md §Audience,
   WORK-SPEC §0/§9/§10, and gtm-context.md ICP + Personas. (Recent grads
   are now named the wedge in MISSION.md; the broader ecosystem stays the
   ceiling — consistent.) Routing reframe added to STRATEGY.md §6 and
   gtm-context.md.
