# MCP + CLI Roadmap — the self-filling, agent-readable record

Status: historical roadmap, superseded 2026-07-31. MCP and CLI remain
implemented code surfaces, but the self-filling record is not the current
public offer or a current roadmap priority. Do not execute the roadmap below
without a new decision based on needs observed in real Open Cohorts sessions.

Status: proposed 2026-06-11 via `/features` (brainstorm → roadmap mode).
Owner decisions captured inline. Constrained by `MISSION.md`,
`POSITIONING.md`, `structure.md`. This document is written to be read by a
build agent with no memory of the session that produced it.

---

## The frame

The MCP server and CLI are not a side surface. They **are** the leg of
the loop that the mission and positioning sell: a record that *fills
itself* from a builder's terminal, GitHub, and AI tools, and is readable
by agents. If these surfaces don't auto-fill, the central differentiator
is not delivered.

**The highest-leverage input metric on this leg:** the fraction of a
builder's real shipped work that lands in the record **without them being
asked to type a command** (the *self-filling rate*), plus *time-to-first
auto-captured entry*. The dogfood-blocking metric that sits in front of
everything: **one real builder published, non-empty, in production**
(today `/b/[handle]/json` returns empty — the GTM machine is gated on
this).

**The load-bearing finding (observed, not assumed):** today the record
self-fills **only for code-on-GitHub builders**. Every non-git path is
manual. The CLI has no watcher/hook; `buffalo capture` requires git
(`apps/cli/src/index.ts:2045`) and only writes to local `project.md`
without ever POSTing to the hosted record; the MCP `log_milestone` tool
returns edited markdown but does not persist; GitHub ingestion is
web-only and unexposed to CLI/MCP. So "fills itself" is currently a
manual chore dressed as automation.

**The frontier verdict (researched 2026-06-11, sources in the session
ledger):**
- *Survivors auto-aggregate finished artifacts and backfill on connect*
  (Peerlist ~150K). *Manual-timeline products died of cold-start*
  (Polywork, Read.cv). Build for backfill; never ship an empty page.
- *Auto-captured volume is a discredited signal* (the GitHub
  contribution graph is openly gamed and mocked). Do not build a denser
  activity counter; capture *finished, filterable* things and show
  provenance.
- *The durable write pattern is suggestion-first, auto-apply earned
  per-source over time* (Linear Agent), with **draft → preview → approve
  → commit** and per-write "always ask" defaults (Notion MCP). Raw
  session→publish produces low-signal noise; the careful tools keep
  sessions as a *draft source*, never an auto-publish.
- *MCP auth standard is browser OAuth 2.1 + PKCE* (servers are OAuth
  resource servers; PKCE mandatory Nov 2025). The device-authorization
  grant is **not** the MCP default. Env tokens are legitimate **only** for
  the local stdio/CLI path.
- *Expose a readable record as BOTH an MCP resource and a read tool* —
  resources are spec-correct but unevenly supported by clients; tools are
  universally honored. Mark reads `readOnlyHint: true`.
- *Tool-description quality drives mid-task tool selection* (empirical,
  856 tools). Rewriting `buffalo_*` descriptions is a cheap, high-leverage
  win.
- *Provenance has no industry standard yet* (GitHub/VS Code shipped
  auto-co-author, misattributed humans, reverted May 2026). Buffalo's
  visible actor+source-per-entry model is **ahead of the field** — lean
  into it as a defining norm, not a footnote.

---

## Decided shapes (founder calls, 2026-06-11)

- **Capture default:** auto-log captured entries into the **private**
  record; owner prunes; the publish step stays the human gate. (This
  relocates "human approves" from capture-time to publish-time, which
  preserves the un-fakeable keep-gate while maximizing the fills-itself
  feeling.)
- **Refinement forced by research — per-source trust ramp:** raw commits
  and AI-session summaries land as **drafts**; high-signal finished
  artifacts (tagged releases, merged PRs) may **auto-log**. The builder
  can promote a source from draft→auto as confidence builds. This is the
  survivor pattern; do not ship a single global auto/manual toggle.
- **Noise guard:** layered — per-repo opt-in (a repo is enabled at
  `buffalo init`/connect) + commit filtering (skip merge/chore/wip/typo,
  bundle bursts) + a confidence threshold reusing existing capture
  scoring.
- **Actor visibility:** loud on agent/CLI-written entries (provenance is
  the proof, and the un-copyable differentiator), quiet/assumed on
  human-written entries. Surface source on the record itself, not only in
  the JSON twin.
- **Connect:** one command does browser OAuth **and** prints the
  ready-to-paste MCP config block. Auth primitive is **OAuth 2.1 + PKCE**
  (corrected from an earlier "device flow" assumption per the spec).
  Env-token path remains only for local stdio/CLI.
- **Backfill on connect:** scan existing repos and seed the record so a
  new builder has a full, sendable page immediately; the builder **picks
  which projects** to include. Backfill is **filtered** (releases / merged
  PRs / meaningful commits), never a raw dump of every commit.
- **Agent-read scope:** the builder's own authed agent sees the **full**
  record (drafts included); any other agent sees the **published** slice —
  mirrors the human `OwnerPrivateGate` exactly.
- **Removed (kills, see ledger):** `check_density`, `lint_section`,
  `compare_to_examples`, `suggest_next_proof` — they score/rank a
  builder's work, which violates the standing "no quality scoring of a
  builder's work" rule.
- **`buffalo publish`:** add terminal visibility control + a guided
  `buffalo onboard` path (zero → live published page in one session).

---

## The phased roadmap

Each phase is gated: you cannot dogfood without Phase 1; Phase 2's
"for everyone" only matters once Phase 1 proves the loop on one builder;
Phase 3's get-found only pays once there is a self-filling thing worth
finding.

### Phase 1 — Builder #1 live and self-filling (the dogfood unblock)

The smallest set that gets one real builder to a full, sendable,
self-filled, published page — and proves auto-capture going forward.
Directly attacks the binding GTM constraint (18 days slipped).

Scope:
1. **`buffalo connect`** — browser OAuth 2.1 + PKCE login; on success,
   prints the ready-to-paste MCP server config block. One command wires
   both surfaces. Replaces the manual `BUFFALO_TOKEN` paste for the remote
   path; env token retained only for local stdio.
2. **Backfill on connect** — scan approved repos, surface **filtered**
   finished artifacts (releases, merged PRs, meaningful commits), let the
   builder pick projects, seed the private record. Page is full
   immediately.
3. **`buffalo publish`** — flip a project/record to public/link from the
   terminal. Completes the loop without a web trip.
4. **Wire the half-built capture path** — `buffalo capture` (or a renamed
   `buffalo sync`) must POST accepted proposals to the hosted
   `/api/builder/work-entries`, not only edit local `project.md`. Fix the
   MCP `log_milestone` no-persist gap (either persist or clearly mark it a
   preview-only helper and route through `save_work`).
5. **Git post-commit hook (opt-in per repo)** — installed at
   `buffalo init`/connect; each qualifying commit queues a draft entry.
   Proves "fills itself going forward" for a code builder.
6. **Critical-path QoL** — human-readable errors across CLI + MCP
   (today a firewall 429 reads as an auth failure; only `auth_status`
   diagnoses it), and cross-platform `buffalo preview` (today macOS-only,
   silent-fails on Linux/Windows).

Proof of life (done = proven):
- A real builder's `/b/[handle]` is published and non-empty **and** the
  JSON twin returns 200 with content (the single artifact that unblocks
  GTM).
- After connect, a new qualifying commit appears as a draft entry within
  the day, carrying a visible CLI/commit source.

### Phase 2 — Self-filling for *every* builder, not just GitHub

Makes the differentiator true to the mission. Without this, the product
is "self-filling for CS students with GitHub," which contradicts
committed positioning and the artifact-agnostic moat.

Scope:
1. **A no-git capture path** — at minimum one of: batch entry
   (`buffalo log --batch <file>` / a batch work-entries endpoint so an
   agent or operator can deposit many entries in one approved step);
   **AI-session capture** (parse local Claude Code session logs at
   `~/.claude/projects/**/*.jsonl` into draft entries — works without git
   and fits the AI-coding ICP directly); and/or a doc-folder scan for
   operators (timestamps + "shipped" language in markdown/csv/docs,
   tagged as a local source). The bar: a hardware/civic/operator builder's
   record can fill itself, not only a coder's.
2. **Per-source trust ramp** — promote a source from draft→auto; releases
   auto, raw commits/sessions stay drafts by default.
3. **Layered noise guards** — per-repo opt-in + filtering + threshold,
   with sane defaults.
4. **Agent convention (MCP)** — a skill/prompt convention so an AI
   co-pilot calls `save_work` at task end with `actor=agent` and visible
   provenance ("your co-pilot logs as it builds"). Honors the per-write
   "always ask"/draft default.
5. **Execute the kills** — remove `check_density`, `lint_section`,
   `compare_to_examples`, `suggest_next_proof`; leave the surface lean.

Proof of life:
- A builder with no new commits (or no git at all) gets a self-filled
  record from a non-git source.
- Across the first handful of dogfood builders, a majority of entries
  arrive without a manual command (self-filling rate > 50%).

### Phase 3 — The record as an agent-readable primitive (read + get found)

Turns the record into something any agent reads as context, and makes the
whole thing discoverable. Pays only once Phases 1–2 make it real.

Scope:
1. **Expose the record as an MCP resource** (`buffalo://builder/{handle}`)
   **and** keep read tools (`get_velocity`, `get_project`, a record read)
   marked `readOnlyHint: true` — dual surface, because resources are
   unevenly supported but tools always fire. Owner-authed agent sees the
   full record; others see the published slice.
2. **Rewrite all `buffalo_*` tool descriptions** to the empirical
   best-practice shape: front-load purpose, verb+resource, when-to-use
   cues, explicit workflow order ("call preview before save"), and
   cross-pointers between overlapping tools. Cheap; directly raises
   mid-task selection accuracy.
3. **Annotate writes honestly** — `destructiveHint: false`,
   `idempotentHint: true` on the idempotent aggregation tools; reads
   `readOnlyHint: true`.
4. **Distribution-at-birth** — list the server in the official MCP
   Registry + aggregators (PulseMCP, Smithery, mcp.so); make the
   `buffalo-projects` npm README a working 3-command quickstart
   (connect → backfill → publish); founder publishes their own
   auto-filled record with a real "I connected my terminal and it filled
   itself" post (the dogfood is the distribution).
5. **Agent-ready surfacing** — align the record with the agent-ready web
   stack already forming (llms.txt / `.well-known` / the existing JSON
   twin) so the record is found by agents picking tools mid-task.

Proof of life:
- An agent in a fresh session reads a builder's record as context without
  being handed the URL.
- The server appears in at least one registry; first inbound traceable to
  the README or the founder post.

---

## Kills (ledger)

Removed because they score/rank a builder's work, violating the standing
"no quality scoring of a builder's work" rule (the scanner ranks by
neutral signals; enrichment is builder-driven):
- `buffalo_check_density` — returns a 0–100 density score across rubric
  dimensions.
- `buffalo_lint_section` — same scoring, scoped to one section.
- `buffalo_compare_to_examples` — returns a comparative `projectScore`
  against high-density examples.
- `buffalo_suggest_next_proof` — ranks a builder's "proof gaps" by
  severity and prescribes next moves (the density tools wearing a
  different hat).

Kept and not killed (different in kind — builder-pull synthesis, not an
unbidden grade): `build_resume_brief`, `build_evidence_graph`. Revisit
only if they drift toward prescriptive scoring.

---

## Resolved: non-git capture is in scope (founder call, 2026-06-11)

The non-git capture path in Phase 2 is the point where the roadmap either
honors the artifact-agnostic mission or quietly narrows the product to
code builders. **Decided: build the non-git path.** The record must
self-fill for operators, hardware, and civic builders, not only
code-on-GitHub builders — committed positioning and the artifact-agnostic
moat hold. Phase 2 keeps AI-session capture, batch entry, and doc-folder
scan in scope; narrowing the wedge to "code builders with GitHub" is
explicitly rejected.

## Next session

Roadmap is the deliverable for this pass; no build started. When build
resumes, Phase 1 (the dogfood unblock) is the entry point and benefits
from a build-ready spec first (the OAuth 2.1 + PKCE flow, the backfill
filter rules, the hook install, the capture→hosted wiring).
