# structure.md — Buffalo Projects

The decided spine (hand-set, persisted) over the current map (auto-derived, rewritten each run).
Constrained by `MISSION.md` and `POSITIONING.md` above. Peer to STRATEGY.md / WORK-SPEC.md.
Last refreshed from the live product: 2026-06-11.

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

**Core nouns (decided ranking):**
- **Record** — the home object: a builder's self-filling, sendable page
  (`/b/[handle]`). The 3-second human verdict up top; the exhaustive
  machine version is its JSON twin.
- **Work log entry** — the atomic unit: one shipped thing, carrying an
  *actor* and a *source*. What fills the record. (Founder's "2".)
- **Actor** — who/what produced an entry (human, CLI, MCP, agent): a
  first-class, *visible* field. Matches the shipped production standard
  (one data model, every write carries an actor — Linear/Notion, research
  2026-06-11).
- **Source / provenance** — where an entry came from (github_commit,
  github_release, manual, mcp, cli, agent): the proof anchor that makes an
  entry un-fakeable. Carries the "proof" value without making proof the
  center.
- **Project** — a grouping/tag over entries, *not* the lead object
  (deliberately demoted; kept demoted).
- **Vouch** — on-the-record validation attached to an entry or project.
  Carried in the body per the mission; a core noun, not the center — but
  flagged in MISSION.md as the live tension (the gauntlet's candidate for
  the un-copyable core).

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

**Two front doors, one set of nouns:**
- **Human side** — `/join` (paste-first claim/rescue), the hub (`/app`),
  the record `/b/[handle]`, `/b/[handle]/[project]`, `/b/[handle]/edit`.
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
1. **Dogfood gate closed** — `/b/jacob-rhinehart/json` = HTTP 404. The
   central call ("a record that fills itself and gets sent") has zero real
   instances in production. The structure is built but unexercised. This
   is the binding constraint for the whole stack.
2. **~~MCP-handshake step in `/join` fabricated~~ — RESOLVED 2026-06-11.**
   Verified against the live code: `/join` is now `work → account` only,
   with no fabricated MCP step. The agent handshake is introduced honestly
   on the hub instead — `JoinAccountStep` → `signUp` sets
   `onboardingCompleted: false`, so a paste-first builder lands on `/app`
   and `OnboardingTour` card 3 ("Your AI tools will log work for you")
   links to the real MCP key + CLI + GitHub in `settings#sources`. No
   fabrication remains. (Was drift flag #2; kept here as a closed record.)
3. **Central-call term drift** — WORK-SPEC §0 still centers on "work
   velocity." Now (a) re-anchored: the home object is the builder's
   *record*, not "work" abstractly; and (b) "work-velocity record" is dead
   as *public* copy (undiscoverable — POSITIONING.md), though fine as
   internal vocabulary. Propagate the re-anchoring to WORK-SPEC.
4. **~~Audience drift~~ RESOLVED + PROPAGATED (2026-06-12)** — audience
   updated to the whole Buffalo / WNY builder ecosystem (artifact-agnostic:
   code, hardware, civic/operator, docs) in STRATEGY.md §Audience,
   WORK-SPEC §0/§9/§10, and gtm-context.md ICP + Personas. Routing reframe
   (record routes builder to matching opportunities — single-player-first,
   aggregated public supply) added to STRATEGY.md §6 and gtm-context.md.
