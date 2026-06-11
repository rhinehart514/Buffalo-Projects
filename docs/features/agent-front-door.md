# Agent front door: a markdown entry point for agents on buffaloprojects.com

Picked 2026-06-10. Founder's reason: chose this as the landing's machine
layer — the product already treats agents as first-class readers/writers of a
builder's record; the site itself should treat them as first-class visitors.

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

## Proof plan (done = proven)

- `curl https://buffaloprojects.com/agents.md` (and with `-A GPTBot`,
  `-A ClaudeBot`) returns 200 with the markdown in production.
- End-to-end agent run: a fresh Claude Code session pointed only at
  buffaloprojects.com (no other context) successfully reads a builder's JSON
  twin and reaches the correct human-approval handoff for write access,
  following only what the page says. Transcript kept as evidence.
- Every endpoint/tool named on the page verified live the day it ships.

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
