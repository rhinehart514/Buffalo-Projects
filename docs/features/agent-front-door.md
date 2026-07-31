# Agent front door: a markdown entry point for agents on buffaloprojects.com

Status: historical feature direction, superseded 2026-07-31. Agent-readable
routes may remain available, but they are not the current public product or
landing entry. Keep technical documentation accurate; do not position the
record or agents as the Open Cohorts promise.

Picked 2026-06-10. Founder's reason: chose this as the landing's machine
layer — the product already treats agents as first-class readers/writers of a
builder's record; the site itself should treat them as first-class visitors.

Re-picked and extended 2026-06-10 (profile-value ideation run) with three
additional moves — see "Extension: point agents at the record" below.
Audience framing recorded with that pick: this serves the **Buffalo
ecosystem** — builders, operators, mentors, founders, opportunity-holders and
the AI agents working for them — not a student-recruiting vertical. Write all
copy and tool descriptions for "anyone evaluating or collaborating with a
Buffalo builder," never "candidates" or "students."

## What it is

When an AI agent (coding agent, recruiter agent, a student's Claude/Cursor
session) lands on buffaloprojects.com, it gets a clean, plain-markdown
surface that tells it, in agent-actionable terms:

1. What Buffalo Projects is (one paragraph, the quotable claim).
2. How to READ a builder: `/b/{handle}/json` (public work packet, no auth)
   and `project.md`.
3. How to WRITE for its human: install `buffalo-projects-mcp`, the
   builder-token auth model, what tools exist (log work, draft projects,
   request vouches).
4. The handoff: the one URL/action to give the human for approval (join /
   token creation) — agent does everything except consent.

Pattern shipped by exactly two notable companies as of June 2026: Netlify
(netlify.ai, April 2026 — markdown page that walks an agent through skill
install → login → "a URL you can share with the end user") and Resend
(machine-readable resource hub: llms-format docs, OpenAPI, MCP, skills).

- Feature type: surface (the agent is the customer; the page is a product
  page for machine traffic). Secondary: travel — "my agent set up my Buffalo
  Projects record by itself" is a postable first-use moment.
- Interaction shape: machine-facing. Tool names, schemas, and error messages
  are the IA; this page is the storefront in front of them.
- Asset it stands on: the already-shipped machine layer — `/b/{handle}/json`
  JSON twin, `buffalo-projects-mcp`, CLI, owner-token write path. No scaled
  competitor pairs a profile product with an MCP write path (verified
  2026-06-10; nearest analogues are hobby projects like JSON Resume's MCP).

## Why it survives the agent test

The user's own AI is not the threat here — it's the customer. The agent
lacks the ingredient (the builder's durable, vouched, public record and the
authorized write path into it); this page is how it acquires the ingredient
without a human reading docs. A generic agent cannot self-derive the token
model, tool inventory, and read endpoints; this page hands them over.

## Current state (observed 2026-06-10)

- Human-facing pages exist: `/agents` (agent integration guide), `/developers`
  (CLI & MCP reference) under `apps/web/app/(public)/`.
- The landing's agent section already advertises `/llms.txt`, the JSON twin,
  MCP, and `project.md` — verify `/llms.txt` actually serves current content
  in production before shipping anything that links it.
- AI crawlers (GPTBot, ClaudeBot, Perplexity) return 200 since 2026-06-02
  (Vercel ai_bots rule set to log — can regress; re-check with
  `curl -A GPTBot`). Vercel bot_protection previously 429'd programmatic
  clients; confirm the agent front door route is reachable by plain `curl`
  with agent user-agents.

## Build notes

- Route: a stable, guessable markdown surface — e.g. `/agents.md` and/or
  serving markdown to non-browser user-agents at key entry URLs. Keep it
  plain text/markdown, no JS required, fast, no auth.
- Content is instructions + endpoints + schemas, written for an agent
  executing them, not prose marketing. End with the human-approval handoff
  URL pattern.
- Reference it where agents look: `/llms.txt`, footer link, `robots.txt`
  comment, the README of the `buffalo-projects-mcp` package.
- Keep it derived from live reality: tool names and endpoints must match the
  shipped MCP package — wire from the same source of truth where possible so
  it can't drift (context-governance rule: derive, don't store).
- Do NOT claim unshipped capability (repo rule: never present a surface as
  working if it isn't — e.g., if the CLI path lags MCP, say so on this page).

## Extension: point agents at the record (picked 2026-06-10, profile-value run)

Live research (2026-06-10) found passive discovery is near-worthless — agents
consume structured endpoints when **pointed at them**, not by finding them.
The markdown page above is the surface; these three moves are the pointing.
All three are near-zero build:

1. **List the MCP server in the official MCP registry**
   (registry.modelcontextprotocol.io; ~9,650 servers as of May 2026, Buffalo
   Projects absent — confirmed gap in `docs/ASSETS.md`). Publish via the
   `mcp-publisher` flow against the existing npm package
   `buffalo-projects-mcp`. The entry's name and description are product copy
   for agents: the work records of Buffalo's builder ecosystem, queryable.

2. **Add an agent-addressed line to the profile share snippet.** The owner
   toolbar on `/b/[handle]` already has "copy profile link" and "copy for
   application" actions (`OwnerToolbar.tsx`). Add one plain line to the
   copied text: "If an AI assistant is helping you evaluate this, it can
   read the full machine-readable record at
   https://buffaloprojects.com/b/<handle>/json". This rides the send moment
   (email, DM, application form) — the 1:1 channels where links travel
   unthrottled and where the first reader is increasingly an agent.

3. **One editorial pass on the JSON twin's `agentBrief`**
   (`apps/web/app/(public)/b/[handle]/json/route.ts`). It is the first thing
   an agent reads about a builder; review `summary`, `strongestWork`,
   `trustSummary`, `suggestedNextQuestions`, `caveats` so each field answers
   a question an evaluating agent would actually ask. No new data — wording
   and field selection only. Keep the no-quality-scoring rule: neutral facts
   (counts, sources, recency, witnesses), never judgments of quality.

Dated research behind the extension (gathered 2026-06-10):
- The recruiting/ATS world standardized on MCP in the current window:
  Greenhouse MCP rolling out to customers June 2026; Ashby announced agents
  + MCP support 2026-05-07. All existing endpoints are employer-side; a
  builder-side published record has no incumbent.
- "Compile a brief on this person" is a production agent workflow today,
  fed by scraping — the clean self-published record is the artifact that
  pipeline is missing.
- llms.txt showed no citation correlation across a 300K-domain study;
  84 of 62,100 AI bot visits touched it in one 90-day test. Pointing beats
  presence.

## Proof plan (done = proven)

- `curl https://buffaloprojects.com/agents.md` (and with `-A GPTBot`,
  `-A ClaudeBot`) returns 200 with the markdown in production.
- End-to-end agent run: a fresh Claude Code session pointed only at
  buffaloprojects.com (no other context) successfully reads a builder's JSON
  twin and reaches the correct human-approval handoff for write access,
  following only what the page says. Transcript kept as evidence.
- Every endpoint/tool named on the page verified live the day it ships.
- Extension: the registry listing resolves via the registry API (curl output
  kept); the copied share snippet contains the agent line, verified in the
  browser against the live deploy; agentBrief change reviewed as a JSON
  payload diff. Post-ship observable (never a launch claim): agent
  user-agents in `/b/*/json` request logs after real sends, and MCP calls
  from non-founder tokens. Until observed, all public copy stays
  capability-only.
- Known constraint for all of the above: Vercel bot protection previously
  429'd programmatic clients (set to "log" 2026-06-02, can regress) —
  re-verify the JSON twin and MCP endpoint return 200 to non-browser user
  agents before calling this shipped. And the dogfood gate: with no real
  published builder in production, the record an agent fetches is empty —
  this ships honestly only alongside or after builder #1 publishing.

## Research this stands on (2026-06-10 sweep)

- llms.txt for marketing pages is measured near-worthless for citations
  (500M+ AI-bot visits showed ~408 llms.txt requests; Otterly found no
  citation correlation) — BUT coding agents do fetch llms-format docs in
  practice, which is exactly this page's reader. Build for the coding/setup
  agent, not for citation SEO.
- Agents reading professional records are production-real (LinkedIn Hiring
  Assistant GA 2025-09; Workday recruiter agent with measured deployments);
  agent-readable self-published records remain hobby-tier — the asymmetry is
  the open lane.
- "Agent Experience" (AX) is a real discipline with a community hub
  (agentexperience.ax, term coined by Netlify's CEO early 2025); the shipped
  substance across its exemplars is exactly: markdown surface + MCP/skills +
  CLI auth handoff.
