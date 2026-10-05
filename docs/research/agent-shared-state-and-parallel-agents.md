# Agent shared state and parallel agents: what existing tools already do

Research for [#160](https://github.com/rhinehart514/Buffalo-Projects/issues/160), under the map [#159](https://github.com/rhinehart514/Buffalo-Projects/issues/159). Checked against first-party docs on 2026-10-05. Claims I could not confirm in a primary source are marked **[unverified]**.

## The answer

Every major agent tool now does **one person, many agents** well. None of them does **three people, three vendors, three machines, one project**.

- Claude Code cross-session messaging reaches only *your own* sessions on the same claude.ai account. Claude Code Projects (shared memory across parallel cloud threads) belongs to one user and cannot be shared. Agent teams live inside one session on one machine.
- Codex memories are local files under `~/.codex/memories/`, per user.
- GitHub Copilot Memory is the closest thing to cross-person agent state: repository facts shared with every user of that repo. But only Copilot's own agents read it, and unused facts expire after 28 days.
- Mitosis gives multiplayer memory over MCP for $39/month (5 seats). It is a general knowledge graph. It has no goals, parts, gaps, or next moves.

That gap is what the Project model fills. The plumbing to deliver it already exists, and it removes most of what we feared we'd have to build:

1. **Loading state needs no per-vendor integration.** Claude Code and Codex both have a `SessionStart` hook that runs a shell command and injects its output before the first prompt. Claude Code caps that at **10,000 characters**. Codex defaults to **2,500 tokens**. Both match our ~2K-token budget. One `buffalo project context` CLI command, shipped as a hook in a plugin for each tool, covers loading.
2. **Live awareness of other people's agents works by polling at each prompt, not by push.** A `UserPromptSubmit` command hook can inject "what changed since your last turn" (Claude Code confirmed, Codex likely). Push options are either research-preview (Channels) or not implemented by the clients (MCP resource subscriptions).
3. **Writes stay as explicit MCP tool calls** (`log_work`, plus new decision, goal-number, and part-state tools). End-of-session hooks get 1.5 s in Claude Code and 1–3 s in Codex, which is too short for a reliable network write.
4. **Prompt hand-off between people is ours to build.** The vendor features that carry a prompt to another agent are all single-account. Our server can store "next prompt for Marshall's agent" and inject it at his next `SessionStart`.

## Per tool

### Claude Code: hooks (SessionStart, UserPromptSubmit, Stop)

- **Who can authorize:** any user. Hooks go in `~/.claude/settings.json`, project `.claude/settings.json`, or a plugin. No admin required.
- **What it exposes:** `SessionStart` fires on `startup`, `resume`, `clear`, `compact`, and `fork`. Stdout or `hookSpecificOutput.additionalContext` gets injected before the first prompt. Strings over 10,000 chars are saved to a file, and Claude sees the path plus a 2,000-char preview. Handler types for SessionStart: `command` and `mcp_tool` only.
- **Catch:** `mcp_tool` SessionStart hooks are **skipped at launch** (including `--continue`/`--resume`) because MCP servers are not connected yet. They only run after `/clear` or compaction. **So loading at launch has to be a `command` hook (our CLI), not our MCP server.**
- `UserPromptSubmit` can inject `additionalContext` alongside each prompt. It times out at 30 s by default, and output is discarded on timeout. `SessionEnd` hooks share a 1.5 s budget. Other hook events include `Stop`, `PostToolUse`, `TaskCreated`/`TaskCompleted`, and `TeammateIdle`. Hook types overall are `command`, `http`, `mcp_tool`, `prompt`, and `agent`.
- **Runs automatically:** yes, on every session, cloud sessions included. `$CLAUDE_CODE_REMOTE` is `"true"` there, and a repo-committed `.claude/settings.json` gets cloned with the repo.
- **Cost:** free. Only the injected tokens count.
- **Removes from our build:** custom loaders per agent; asking owners to say "load the project" each session. Compaction re-fires the hook (`source: compact`), so state survives compaction for free.

Source: [Claude Code hooks](https://code.claude.com/docs/en/hooks)

### Claude Code: agent teams

- **Who:** any user, by setting `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`. Experimental and off by default.
- **What:** one lead session spawns teammates. They share a task list (`~/.claude/tasks/{team}/`, with file-locked claiming and dependencies) and JSON mailboxes (`~/.claude/teams/{team}/inboxes/`).
- **Limits:** one team per session, scoped to that session. No nested teams. In-process teammates are not restored on `/resume`. All state is on local disk, so nothing crosses machines or people.
- **Cost:** token use scales linearly with teammates.
- **Removes from our build:** nothing for cross-person state. It shows the shape worth copying: task states pending, in progress, completed, plus dependencies and claim locking.

Source: [Agent teams](https://code.claude.com/docs/en/agent-teams)

### Claude Code: cross-session messaging

- **Who:** on by default from v2.1.224. To reach other machines or cloud sessions, a claude.ai login and Remote Control are required.
- **What:** `ListAgents` and `SendMessage` pass plain text between **your own** sessions. Same machine goes over a Unix socket. Other machines and cloud go through Anthropic servers. Incoming messages can't approve permissions or change config. Senders can ask to be notified when a session goes idle (same machine only, 12 h expiry). Each session exposes `CLAUDE_CODE_MESSAGING_SOCKET` and `CLAUDE_CODE_MESSAGING_TOKEN`, so a local script or hook can post into it.
- **Limits:** scoped to one claude.ai account. Jacob's agents cannot message Marshall's. It doesn't work across Codex. A container and its host can't reach each other.
- **Removes from our build:** coordination among one owner's own Claude sessions, e.g. Jacob's 4 local agents. For more than one owner, it doesn't help. **[unverified]** We could relay a Buffalo event into a local session by having our CLI write to `CLAUDE_CODE_MESSAGING_SOCKET`. The docs describe posting to *your own* session's socket from child processes. A separate daemon posting to it would be held or refused depending on `crossSessionInbound`.

Source: [Cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging)

### Claude Code: cloud sessions, routines, Projects, Channels

- **Cloud sessions** (Pro, Max, Team, Enterprise): run on Anthropic VMs and keep going after the laptop closes. `claude -p "msg" --cloud <session-id>` queues a message into a running cloud session from any machine logged into the *same account*. Sessions can be shared read-only with Team visibility (Team/Enterprise) or Public visibility (Pro/Max), but the recipient's view doesn't update live. No separate compute charge; it counts toward plan limits. [Docs](https://code.claude.com/docs/en/claude-code-on-the-web)
- **Routines** (research preview, all paid plans): a saved prompt plus repos plus connectors, triggered by schedule (minimum 1 h), API `POST /fire` with a bearer token, or GitHub PR/release events. They run unattended with every included connector, writes included. They belong to one account, can't be shared, and act as you. Caps: 100 scheduled runs per hour per account, 30 API or Run-now fires per hour per routine. **Removes:** our own scheduler for a "nightly Project model refresh" agent. Each owner could point a routine at the Buffalo MCP connector. [Docs](https://code.claude.com/docs/en/routines)
- **Projects** (public beta, Pro/Max only, not Team/Enterprise): one conversation that starts parallel cloud threads sharing **project instructions (up to 16,000 chars)** and **project memory**, i.e. files indexed by `MEMORY.md`, read at thread start, opened on demand. Up to 200 new threads/day. **"A project belongs to one user. You can't share a project or its threads with another user."** **Removes:** nothing for multi-owner work. Its "small index, details fetched on demand" memory is the same structure as our ~2K-token load with detail behind links. That is a design signal worth noting. [Docs](https://code.claude.com/docs/en/claude-projects)
- **Channels** (research preview): an MCP server with the `claude/channel` capability pushes events into a *running* local session. It needs `--channels` at launch. Only allowlisted plugins can be channels; a custom one needs `--dangerously-load-development-channels`. It is blocked by default on Team/Enterprise orgs. Servers on MCP revision 2026-07-28 can't be channels. **Removes:** in principle, push of "Noah's agent just changed goal X" into Jacob's open session. Today it's too fragile to depend on for three people. [Docs](https://code.claude.com/docs/en/channels), [MCP doc](https://code.claude.com/docs/en/mcp)

### Codex (OpenAI)

- **Hooks** (stable): `~/.codex/hooks.json`, `config.toml`, repo `.codex/`, or bundled in a plugin. Events: `SessionStart` (`startup`, `resume`, `clear`, `compact`), `UserPromptSubmit`, `Pre`/`PostToolUse`, `PermissionRequest`, `Pre`/`PostCompact`, `Subagent*`, `Stop`, `Interrupt`, `SessionEnd`. Handlers are `command` and MCP tool; prompt and agent handlers are parsed but skipped. `additionalContext` defaults to a **2,500-token** threshold (`additionalContextLimit`), above which the full text goes to disk with a preview. `SessionEnd` and `Interrupt` default to a 1 s timeout, max 3 s. Codex also documents that SessionStart hooks can run before an MCP server is ready, the same catch as Claude Code. Any user can configure these. [Docs](https://learn.chatgpt.com/docs/hooks)
- **Memories:** off by default. Generated in the background into `~/.codex/memories/` from idle chats. Local and per user; the docs say to keep required team guidance in `AGENTS.md`. [Docs](https://learn.chatgpt.com/docs/customization/memories)
- **Codex Cloud:** tasks run from a published environment, and Enterprise workspaces can share an environment so colleagues start their own tasks from it. The environment is shared; task state is not. [Docs](https://learn.chatgpt.com/docs/cloud), [Environments](https://learn.chatgpt.com/docs/environments/cloud-environments)
- **Remote:** steer tasks on your own connected computer from your phone. Single account. [Docs](https://learn.chatgpt.com/docs/remote)
- **"Dots"** (ChatGPT): a persistent assistant that splits assigned work across parallel background agents and threads, keeps tasks running between conversations, and can schedule recurring checks. It is per user. [Docs](https://learn.chatgpt.com/docs/dots/tasks-and-memory)
- **Cost:** included in ChatGPT Plus, Pro, Business, and Enterprise usage limits, plus credits. [Pricing](https://learn.chatgpt.com/docs/pricing)
- **Removes from our build:** the same as Claude Code. One CLI command serves both vendors' SessionStart hooks. Codex hooks can be shipped in a plugin.

### Cursor: cloud (background) agents and Automations

- **Cloud agents:** started from web, desktop, iOS, Slack, GitHub/Bitbucket `@cursor`, Linear `@cursor`, or the API. "Visible to members of the Cursor team they were started under." They use team-configured MCP servers (HTTP or stdio, OAuth) and run `.cursor/hooks.json`. Billed at API pricing for the selected model. The API requires a paid plan; Free keys get the headless CLI only. [Cloud agents](https://cursor.com/docs/cloud-agent), [API](https://cursor.com/docs/background-agent/api/overview)
- **Automations:** triggers include schedule, GitHub/GitLab/Bitbucket, Slack, webhooks, Linear, Sentry, and PagerDuty. They run as cloud agents and have **persistent memories across runs, on by default**. Admins pick visibility (private / view / edit). "Run as: Service account" bills the team pool. [Docs](https://cursor.com/docs/automations)
- **Removes from our build:** if an owner works in Cursor, our MCP server plugs in as a team MCP server with no extra work. Automation memory is per automation, not a project model.

### Linear agents and Linear MCP

- **Agent platform** (Developer Preview): agents are app users. Mentioning or delegating an issue creates an Agent Session, and webhooks deliver `AgentSessionEvent` with `promptContext`. The agent must emit a "thought" within 10 s. **Only workspace admins can install agents.** Agents are free to build and don't count as billable users. [Docs](https://linear.app/developers/agents)
- **Linear MCP:** `https://mcp.linear.app/mcp`, per-user OAuth 2.1, with a `/readonly` variant. Find, create, and update issues, projects, and comments. [Docs](https://linear.app/docs/mcp)
- **Removes from our build:** issue-level hand-off ("assign this issue to an agent") if a team already lives in Linear. #159 keeps replacing trackers out of scope. A Buffalo "next move" could link out to a Linear or GitHub issue rather than duplicate it.

### GitHub: Copilot cloud agent, Agent HQ third-party agents, Copilot Memory

- **Third-party agents (Claude, Codex) on GitHub:** available on Copilot Pro, Pro+, and Max, plus Business and Enterprise. Assign from the Agents tab, an issue, or `@AGENT` in a PR comment. Costs Actions minutes and AI credits, no extra charge within included amounts. Individuals self-enable; orgs need admin policy. [Docs](https://docs.github.com/en/copilot/concepts/agents/about-third-party-coding-agents)
- **Copilot cloud agent:** 59-minute maximum session. Supports custom instructions, MCP, and Copilot Spaces. [Docs](https://docs.github.com/en/copilot/concepts/agents/coding-agent/about-coding-agent)
- **Copilot Memory** (public preview): **repository-level facts shared with every user who has Copilot Memory in that repo**, plus per-user preferences. Unused entries are deleted after 28 days. On by default for individual plans; admin policy for orgs. Read only by Copilot's cloud agent, code review, CLI, and autofix. [Docs](https://docs.github.com/en/copilot/concepts/agents/copilot-memory)
- **Removes from our build:** nothing directly. Claude Code and Codex sessions don't read Copilot Memory. It confirms the market direction: shared, repo-scoped agent memory that decays when unused.

### MCP itself: resources, subscriptions, notifications (spec revision 2026-07-28)

- The spec has `resources/list`, `resources/read`, templates, `notifications/resources/list_changed`, and per-resource change subscriptions via `subscriptions/listen` → `notifications/resources/updated`. The list must not vary per connection, but may vary by the caller's authorization. [Spec](https://modelcontextprotocol.io/specification/latest/server/resources)
- **Claude Code support:** resources show up as `@server:uri` mentions and through list/read tools Claude Code adds automatically. It handles `list_changed` (refreshes tools, prompts, and resources in interactive sessions; only tools under `-p` and the SDK). The v2 runtime keeps a notification stream open but backs off for about 6 h after repeated drops, which is common on serverless hosts like ours. MCP prompts show up as `/server:prompt` commands. The docs **do not mention acting on `notifications/resources/updated`**. Treat per-resource subscriptions as **unsupported in Claude Code [unverified absence]**. [Docs](https://code.claude.com/docs/en/mcp)
- **Removes from our build:** we can expose the Project model as an MCP **resource** (`buffalo://project/{id}`) and a **prompt** (`/buffalo:project`) for free discovery. We should not design around subscriptions for live updates.

### Mitosis (Cortex)

- **What:** a memory graph over a user's email, chat, docs, GitHub, and more, plus facts agents save. "One memory, many people writing to it." Answers carry source receipts. Reached over MCP (streamable HTTP at `/api/mcp`), REST, an SDK, and the `mi` CLI. [Cortex](https://mitosislabs.ai/cortex), [MCP docs](https://mitosislabs.ai/developers/mcp/overview)
- **Who:** any user self-serves an API key. 7-day trial.
- **Cost** (from Mitosis's `get_pricing` tool, 2026-10-05): Solo $7.99/mo for 1 seat and 100 credits; **Team $39/mo for 5 seats and 600 credits**; Scale $149; Business $499. Usage is metered at cost-plus, with 1.3× overage.
- **Runs automatically:** connectors ingest continuously. Agents still have to call it.
- **Third-party listings** describe "team memory, agent Q&A, tasks, and file claims" for coding agents **[unverified; not on Mitosis's own Cortex page]**.
- **Removes from our build:** possibly the "explorations and decisions" recall layer, since Jacob already has Mitosis connected in this session. It doesn't remove the Project model itself. Mitosis has no notion of goals with current numbers, parts with gaps, or next moves tied to goals, and it would add a paid dependency per owner. #159 requires asking before adding one.

## Comparison

| Tool | Crosses people? | Crosses vendors? | Ordinary user can turn on? | Automatic? | Cost |
|---|---|---|---|---|---|
| Claude Code SessionStart / UserPromptSubmit hooks | n/a (delivery only) | Same pattern in Codex | Yes | Yes, every session | Free |
| Claude Code agent teams | No (one session, one machine) | No | Yes (experimental flag) | Within the session | Tokens × teammates |
| Claude Code cross-session messaging | No (one account) | No | Yes (default on) | Yes | Usage per message |
| Claude Code Projects memory | No ("belongs to one user") | No | Pro/Max, beta rollout | Yes | Plan limits |
| Claude Code routines | No (per account) | No | Yes | Scheduled / API / GitHub | Plan limits |
| Claude Code Channels | No | No | Pro/Max yes; Team/Ent admin | Push while session open | Free, preview |
| Codex hooks / memories | Memories no (local) | n/a | Yes | Yes | Plan |
| Cursor automations memory | Team visibility | No | Admin sets visibility | Yes | API pricing |
| Linear agents | Yes (workspace) | Any agent vendor | **Admin only** | Webhook-driven | Free to build |
| Copilot Memory | **Yes (repo-wide)** | No (Copilot only) | Individual default; org admin | Yes, 28-day decay | Copilot plan |
| MCP resource subscriptions | Server-defined | Yes in principle | n/a | Not implemented in Claude Code [unverified] | Free |
| Mitosis Cortex | **Yes (multiplayer)** | Yes (any MCP client) | Yes | Ingest yes; reads on call | $39/mo for 5 seats |

## What this means for #159

- **Loading (hard requirement: ~2K tokens, no setup):** one CLI subcommand that prints the compact model, installed as a `command` SessionStart hook in both a Claude Code plugin and a Codex plugin. Both vendors' context caps sit right at our budget, so the cap enforces itself. Keep `get_project` on the MCP server for on-demand detail and for `/clear` and compaction.
- **Awareness of parallel agents:** a `UserPromptSubmit` hook that calls our API for changes since the session's last cursor and injects only the delta, roughly 0–200 tokens per turn. It must answer in well under 30 s, or its output is discarded. Optional extra: Channels push for Pro/Max owners who opt in, once the feature leaves preview.
- **Writes:** explicit MCP tools, not end-of-session hooks. End-of-session budgets are 1.5 s (Claude) and 1–3 s (Codex).
- **Prompt hand-off between owners:** server-side "next prompts" addressed to an owner or agent, injected at that owner's next SessionStart. Nothing in the vendor stacks carries a prompt across accounts.
- **Authentication across machines** (open in #159): every cross-person path above ends at a per-user credential. Our CLI's existing login plus Project co-owner/collaborator roles already fit; nothing external replaces them.

## Still unproven

- Whether Codex's `UserPromptSubmit` accepts `hookSpecificOutput.additionalContext` the way Claude Code's does. The docs list it among events with shared JSON output fields, but I didn't see an example.
- Whether Claude Code acts on `notifications/resources/updated` anywhere. Its docs mention only `list_changed`.
- Mitosis's coding-agent "tasks and file claims" features.
- Channels' general-availability timing.
