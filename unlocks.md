# unlocks.md — Buffalo Projects (project-page-centered, codebase-mode)

**Run:** `/unlock` · 2026-06-02 · artifact = `/Users/laneyfraass/Buffalo-Projects` (codebase-mode, project-page lens)

**SUBSTRATE:**
- `apps/web/.../ProjectDetailScreen.tsx` — PRESENT (work-log `SourceFilter`, GitHub sync, evidence rails)
- `apps/mcp/src/{index.ts,smoke.ts}` — PRESENT (server is two files; tool internals INFERRED from the live tool surface)
- live `buffalo-projects-mcp` tool surface — PRESENT (23 tools observed, all builder-facing)
- `firestore.indexes.json` — PRESENT (queried collections = data actually used)
- `apps/web/.env.example` — PRESENT (integration/permission surface)
- `apps/web/package.json` — PRESENT (deps)
- `.claude/settings.local.json` — PRESENT (no `hooks` block)
- `~/ai-dev-context/plays.md`, `facts.md` — PRESENT (novelty gate + perishable windows)
- `agentActions` write-site — MISSING in `.ts`/`.tsx` (indexed but writer not located → any reference downgraded to `[inference]`)

**Router-note:** `continue` — artifact-grounded reconnaissance, not a list of pre-held ideas.

**Returning 2 unlocks, not 5.** One candidate cut for failing the novelty gate (see end). Signal over padding.

---

## 1. Package the buffalo MCP as a *plugin* with a SessionEnd hook, so the builder's real Claude Code session auto-fills the project work-log's `agent`/`cli` lane as passive, hard-to-fake proof-of-work

1. **The move** — Add a Claude Code plugin manifest + a `SessionEnd`/`PostToolUse` hook around the existing `apps/mcp` server. On session end the hook summarizes the session (tool calls + `git diff` in the builder's repo) and writes a work-log entry tagged `source: "agent"` (or `"cli"`) through the path `buffalo_save_work` already uses.
2. **Opens** — A *new evidence class*: passively-captured, timestamped proof-of-work emitted by the build loop itself, instead of self-reported milestones. This is the **real connection signal** the join flow currently fabricates — work that happened is logged because it happened, not because someone clicked "log."
3. **Why it may not be on your radar** — The repo ships **zero Claude Code hooks** (no `PreToolUse`/`PostToolUse`/`SessionEnd`/`MessageDisplay` anywhere outside `node_modules`) and **no plugin manifest** — `apps/mcp/src` is just `index.ts` + `smoke.ts`. Hooks are a *separate primitive* from MCP tools: the MCP captures **explicit** tool calls; the **session lifecycle** is an entirely unwired surface. The work-log was already designed to receive it — the source enum is there, the producer isn't.
4. **First step (this week)** — Add `apps/mcp/.claude-plugin/plugin.json` (or a sibling plugin pkg) declaring a `SessionEnd` hook → POST a summarized entry to the existing save-work route with `source:"agent"`. The project page already renders that lane (`ProjectDetailScreen.tsx:261`). Packaging as a plugin *also* makes the tools auto-surface via **context-aware discovery (v2.1.157)** when a builder is coding in their repo — the second move off the same root.
5. **Grounding cite** — `ProjectDetailScreen.tsx:261` (`SourceFilter = "all" | "github" | "mcp" | "cli" | "manual" | "agent"`) + `ProjectDetailScreen.tsx:34` (`import { describeActor, type LogActorKind } from "../lib/workLog"`) + live MCP surface (all builder-facing, no session capture) + **named primitive: `SessionEnd`/`PostToolUse` hooks** (absent — verified zero hooks in repo) and **context-aware discovery v2.1.157** (`plays.md:16,66`).

> **Doctrine guard:** this is *capture*, not scoring. It must never grade the work (per the no-quality-scoring rule) — only record that it occurred, with attribution.

---

## 2. Mirror the employer side of the funnel into the MCP primitive, turning the already-built `builderSearchIndex` into a Claude-discoverable, directory-listed citation surface for the recruiting category

1. **The move** — Add employer-facing MCP tools (e.g. `buffalo_find_builders`, `buffalo_request_intro`) reading `builderSearchIndex` (honoring `discoveryEnabled` + `allowedOrgTypes`) and writing `contactRequests` — then list that server in MCP directories.
2. **Opens** — A **new distribution channel + LLM-citation surface**: an employer asking Claude "find CS builders who've shipped real projects in X" can reach Buffalo from inside their own agent (AI-search converts ~5–9× organic per `plays.md:15`). It's also a second consumer of search data you already collect.
3. **Why it may not be on your radar** — All **23** shipped buffalo MCP tools are builder-facing (manage *my* projects/work/vouch); **none** serve the employer. Yet the complete employer dataset is already built and indexed — `builderSearchIndex`, `searchQueries`, `searchImpressions`, `savedBuilders`, `contactRequests`, `employerMatches`. The data half exists behind a web-only UI; the *other half of the marketplace has no Claude surface*. (Novelty type: tactic-unknown — you know "primitive = distribution"; the untapped side is the employer one.)
4. **First step (this week)** — Ship one read-only `buffalo_find_builders` tool over `builderSearchIndex`, gated on `discoveryEnabled`/`allowedOrgTypes`; list on 3–5 MCP directories. Keep writes (`request_intro`→`contactRequests`) behind consent.
5. **Grounding cite** — live MCP tool surface (23 builder-only tools) + `firestore.indexes.json:360-375` (`builderSearchIndex`: `discoveryEnabled`, `allowedOrgTypes`, `proofDensityScore`), `:395-408` (`contactRequests`), `:291-297` (`employerMatches`) + **named primitive: MCP directory listing / context-aware discovery**.

> **Doctrine guard:** rank discovery by **neutral signals + the builder's own consent fields** (`allowedOrgTypes`, `discoveryEnabled`), never re-rank by a quality rubric — `proofDensityScore` is in the index but the no-quality-scoring rule means the tool must not present it as a merit ranking. **Product candidate — the employer-side MCP as a distribution wedge is worth handing to `/pick` to score.**

---

## Cut (named, per discipline)

- **Surface the already-wired operator-evidence channels (Square / Twilio SMS / inbound-email / Instagram / GBP) on the project page.** The work-log `SourceFilter` (`ProjectDetailScreen.tsx:261`) has no operator source, and `.env.example:193-236` shows those webhooks wired for "non-tech builders." **Cut reason:** you built both the webhooks *and* the work-log — surfacing them is sequencing on your own roadmap (fails gate 1, novelty-to-this-user), and it improves an existing surface for a segment rather than opening a new capability (gate 2, floor not ceiling). It's real work to do — just `/pick`/`/gtm` work, not a latent unlock.

*To surface more unlocks, the binding constraint is depth on one subsystem: a full read of `apps/mcp/src/index.ts` (tool internals) + the work-log writer + the employer web flow would let me test deeper primitive grafts than the index/enum-level grounding allows here.*
