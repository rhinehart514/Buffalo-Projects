# Project model and agent tasks

Status: built on branch `feat/project-model` (October 5, 2026), not merged or deployed. Scope is Jacob, Marshall, and Noah and their own Projects. Map: [#159](https://github.com/rhinehart514/Buffalo-Projects/issues/159). Design board: board 12 in `output/buffalo-projects.pen`.

## What it does

Every Project carries a small, live model of itself: 1 to 3 goals with real numbers, the parts of the project with their gaps, and ranked next moves. Every agent session loads it in about 2K tokens. Any next move can be handed to an owner's own agent (Claude Code routine, Cursor, Copilot, Jules) on that owner's account and at that owner's cost. The result comes back as a draft for the owner to accept.

Buffalo Projects never runs an agent of its own and never pays for agent compute. It holds the model, starts work on an owner's agent when that owner says so, and keeps the record of which moves moved which numbers.

## "Fully within the user"

- Every record lives under the Project's owner: `builders/{ownerId}/projects/{projectId}/…`. Agent credentials live under the person who granted them: `builders/{uid}/agentConnections/{id}`. Nothing is top-level or public.
- Firestore rules already deny every client read and write (`firestore.rules:10-11`). All access goes through server routes that call `requireProjectAccess` (`apps/web/src/building/store.ts:142`).
- Nothing in this spec publishes anything. There is no public projection of a goal, part, move, or task.
- v1 is limited to an allowlist in `PROJECT_MODEL_BUILDER_IDS`: builder uids or `github:<login>` entries matched against the GitHub account a builder connected. A Project is enrolled when its owner or a co-owner is on the list; every member of an enrolled Project can then read it and make the changes their role allows. Connecting a cloud agent still requires the account itself on the list. Unset means off for everyone; everyone else sees no change.

## Where it fits

- **Product:** inside the Work context, as the private side of a Project. Goals, parts, next moves and presence live in `apps/web/src/projectModel/` (glossary in its `CONTEXT.md`). Publication is unchanged: an owner can still turn a met goal into an Exhibit or a gap into an Ask through the existing approvals.
- **New context:** agent delegation (`apps/web/src/agentDelegation/`, glossary in its `CONTEXT.md`) is the one place Buffalo Projects acts outward for someone, and only through a connection that person made.
- **App:** the Project's Goals view inside the existing workspace. No new top-level navigation.
- **Roadmap:** an internal extension serving #46 Weekly production as the team's factory, noted under "Possibilities kept open" in `docs/roadmap/README.md`. Accepted agent work becomes the WorkEntries a weekly output references; it is not a shipment by itself.
- **`PRODUCT_MODEL.md`:** stays the canonical ledger for this repo. Buffalo Projects' own Project model should be generated from its coverage section rather than hand-maintained, so the two never drift. Not built yet.
- **Root `CONTEXT.md` and `CONTEXT-MAP.md`:** they exist only in the uncommitted refactor on local `main`, not on `origin/main`. Add the Work and Delegation entries there when that refactor lands.

## Terms

These are the working answers to the domain questions from October 5. They go into `CONTEXT.md` once Jacob confirms them.

- **Project goal**: a target outcome the Project's owners set, with a current number, a target, and a date. Not a Saved intention.
- **Project part**: an owner-named area of the Project's work (product, data, distribution, revenue…) with a rough progress read and its gaps. A progress read never exists without at least one gap, unless it is 100.
- **Next move**: a proposed action on a Project that names at least one Project goal. Distinct from a person's private next step (`apps/web/src/next-steps`).
- **Agent connection**: one person's revocable permission for Buffalo Projects to start one agent on that person's account. Outbound. Not a Connector, which is inbound.
- **Agent task**: one next move sent to one agent through one agent connection, with a status and a returned result.
- The returned pull request is an **Artifact**. The record of the agent's work is a **Review draft** (an existing term) authored by the connection owner, which becomes a normal WorkEntry when accepted.
- A goal's number changes only from a new observation or an owner's Self-reported outcome. An agent task records which goal it was *for*, never that the goal *moved*.

## Modules

Four modules. Each follows the existing `contracts.ts` (zod) + `core.ts` (pure) + `service.ts` (server, revisioned store) pattern used by `projectAsks/`.

### 1. `projectModel/`: the model and the brief

The deep one. Callers learn three functions; ranking, budget-fitting, invariants, and revision control stay inside.

```ts
readProjectModel(actorId, project: ProjectReference): Promise<ProjectModel>        // read access
changeProjectModel(actorId, project, expectedRevision, changes: ModelChange[]): Promise<ProjectModel>
renderBrief(input: { model; presence; openTasks }, budgetChars?: number): string   // pure, default 7,000 chars ≈ 1.8K tokens
```

```ts
type ModelChange =
  | { kind: "setGoal"; goal: ProjectGoalInput }          // max 3 goals
  | { kind: "observeGoal"; goalId; value: number; observedAt; source: "owner" | "observation" }
  | { kind: "removeGoal"; goalId }
  | { kind: "setPart"; part: ProjectPartInput }          // progress requires gaps
  | { kind: "removePart"; partId }
  | { kind: "proposeMove"; move: NextMoveInput }          // must name ≥1 goal
  | { kind: "closeMove"; moveId; outcome: "done" | "dropped" }
  | { kind: "setAmbition"; text }                         // ≤ 600 chars, the standing "what this could become"
```

- Storage: one document, `builders/{ownerId}/projects/{projectId}/model/current`, with a `revision`. One document keeps the session-start read to one fetch.
- Authority: owners and co-owners can make any change. Collaborators can only `proposeMove`. This reuses `requireProjectAccess` "edit" and "read".
- `renderBrief` fills the budget in order: goals, then parts (top gap only), then up to 3 next moves, then other agents' focus, then rules and links. It drops from the bottom, never truncates mid-line, and ends with `More: buffalo get parts|moves|tasks`.
- The whole interface is the test surface. Core tests: budget never exceeded, a goalless move rejected, a part with progress and no gap rejected, a 4th goal rejected, a revision conflict rejected.

### 2. `agentPresence/`: what the other agents are on

```ts
reportFocus(actorId, project, focus: { sessionId; agent: "claude-code" | "codex" | "cursor" | string; summary; paths: string[]; partId?; goalIds? }): Promise<PresenceView>
readPresence(actorId, project): Promise<PresenceView>   // { sessions, overlaps }
```

- Storage: `…/projects/{projectId}/presence/{sessionId}`, expiring 30 minutes after the last report.
- `overlaps` comes from a pure `detectOverlaps(sessions)` that compares path prefixes, so `apps/web/src/jobs` overlaps `apps/web/src/jobs/report.ts`.
- `reportFocus` returns the view, so the hook gets "who else is here" in the same call as its own report.
- Polling only. The research found no cross-account push that works in Claude Code today.

### 3. `agentConnections/`: one person's link to their agent

```ts
connectAgent(actorId, input: { runner: RunnerKind; label; credential: string; repos: string[] }): Promise<AgentConnectionSummary>
revokeAgent(actorId, connectionId): Promise<void>
listAgentConnections(actorId): Promise<AgentConnectionSummary[]>   // never returns the credential
```

- Storage: `builders/{uid}/agentConnections/{id}`, with the credential encrypted using `encryptToken` from `@/auth/tokenEncryption` (the same scheme as the Linear token).
- Only its owner can use a connection. Co-owners see its label and nothing else.
- `repos` limits which repositories the connection can start work in. A task against any other repo fails before calling the runner.

### 4. `agentTasks/`: handing a move to an agent

```ts
requestAgentTask(actorId, input: { project; moveId; connectionId?; note? }): Promise<AgentTask>
decideAgentTask(actorId, taskId, expectedRevision, decision: "start" | "cancel" | "accept" | "reject"): Promise<AgentTask>
syncAgentTask(taskId): Promise<AgentTask>        // called by runner webhook or a poll; idempotent
listAgentTasks(actorId, project): Promise<AgentTask[]>
```

Lifecycle: `proposed → started → running → returned → accepted | rejected`, with `failed` and `cancelled` possible from any open state.

- If the actor owns the connection, `requestAgentTask` starts the task immediately. Otherwise the task waits as `proposed`, and only the connection's owner can `start` it. That is the "Prompts waiting" panel; no separate prompt object exists.
- The prompt sent to the agent is built inside the module: the move, why it matters, the goal it serves, the repo, and the rule "open a draft PR, do not merge, do not deploy."
- `returned` writes a Review draft through the existing WorkEntry store (`source: "agent"`, `agentDrafted: true`, `sourceRef: runner + external id`, artifact = PR URL). `accept` confirms it and closes the move as done. The goal number is not touched.
- Storage: `…/projects/{projectId}/agentTasks/{taskId}`, revisioned, with an append-only `history`.

The seam is the runner port. It is a real seam because at least two adapters ship (a fake for tests plus one real runner), with more to follow:

```ts
interface AgentRunner {
  kind: RunnerKind;
  start(credential: string, spec: { repo: string; prompt: string; title: string }): Promise<{ externalId: string; url?: string }>;
  poll(credential: string, externalId: string): Promise<{ state: "running" | "returned" | "failed"; artifactUrl?: string; summary?: string }>;
}
```

| Adapter | How it starts work | Who pays | Status of the platform |
| --- | --- | --- | --- |
| `fake` | in memory | nobody | for tests |
| `claude-routine` | `POST /v1/claude_code/routines/{id}/fire` with the routine's token | the owner's Claude plan | research preview, 30 fires/hour/routine |
| `cursor-cloud` | `POST /v1/agents` with the owner's API key | the owner's Cursor account | public beta, no webhooks, poll only |
| `github-agent-task` | `POST /agents/repos/{owner}/{repo}/tasks` with a GitHub App user token | the owner's Copilot plan | preview; needs Copilot Business or Enterprise |
| `jules` | Jules v1alpha sessions API with the owner's key | the owner | alpha |

The `claude-routine` adapter needs the owner to create one routine whose saved prompt says to act on the text it receives. The fired text arrives labeled as untrusted (routines docs).

## Where people and agents touch it

All of these are adapters over the four modules, with no logic of their own.

- **Session start**: `buffalo brief` replaces what `buffalo context` prints today in the existing SessionStart hook (`apps/cli/src/recordCommands.ts:97`, `:471`). It reads the Project id from `.buffalo/state.json` (`apps/cli/src/cliWorkspace.ts:157`). Codex gets the same command through its SessionStart hook.
- **Every prompt**: a new `UserPromptSubmit` hook runs `buffalo focus`. It reports this session's focus and prints only what changed since the last turn: a new overlap, a task that returned, or a new proposed task for you. It prints nothing when nothing changed. Codex support for this hook is unconfirmed.
- **CLI**: `buffalo goal observe <goal> <n>`, `buffalo move add|done`, `buffalo task request <move>`, `buffalo task list`.
- **Local MCP** (`apps/mcp`): `project_model_read`, `project_model_change`, `agent_task_request`, `agent_task_list`. Writes happen as explicit tool calls, because end-of-session hooks get 1.5 to 3 seconds.
- **Web**: board 12 becomes the Project's Goals tab inside the existing workspace (`apps/web/app/(authenticated)/app/components/ProjectWorkspace.tsx`).
- **Correction:** an earlier note said MCP `update_project` sent `PATCH` to a route without one. That was wrong: the route exports `PUT as PATCH`. The tool now sends `PUT`, the canonical method, with a test.

## Real data, not samples

- A Project with no model gets a brief that tells the owner's agent to build it from the repository and the owner: parts with evidence and real gaps, 1 to 3 goals whose numbers only the owner supplies, and next moves tied to them. Nothing is seeded.
- `buffalo model import-ledger [PRODUCT_MODEL.md]` turns a Latent ledger's coverage areas into parts, keeping the ledger's state and its "Next check" as the gap, with no invented percentage. Buffalo Projects' own model starts this way.

## Build order

Each step is usable by the three of us on its own.

1. **`projectModel` + `buffalo brief`.** Hand-write models for Buffalo Projects, Rodent Radar, Medication Diary, NoPunt, and Puckcast. Every session in those repos starts with goals, parts, and next moves. Check: a fresh session in each repo names the top next move without being told.
2. **`agentPresence` + `buffalo focus`.** Check: two sessions open on the same folder see each other's focus within one prompt.
3. **`agentConnections` + `agentTasks` with `fake` and `claude-routine`.** Check: Jacob hands a Buffalo Projects move to his own routine, a draft PR comes back, and it shows up as a Review draft. Marshall proposes a task on Jacob's connection; it waits until Jacob starts it.
4. **Goals tab on the web.** Board 12, wired to the same four modules.
5. **More runners** (`cursor-cloud`, `github-agent-task`, `jules`), as each of us actually connects one.

## Tests

- Pure core tests for `renderBrief`, the model's rules, `detectOverlaps`, the task lifecycle, and prompt building.
- Service tests on the Firestore emulator, following `building/store.test.ts`: revision conflicts, authority (collaborator limits, connection-owner-only start, repo scope), and expiry of presence entries.
- `agentTasks` tests run against the `fake` runner. Each real adapter gets one contract test that runs only when its credential is set in the environment.

## Still open

- Confirm the terms above, especially whether a goal can be private to one owner, and connection-owner-only starts.
- Which agent plans each of us has. `github-agent-task` is useless without Copilot Business or Enterprise, and `claude-routine` needs Pro or higher.
- Who owns Rodent Radar, Medication Diary, NoPunt, and Puckcast, and who co-owns each.
- Where goal numbers come from automatically (Stripe, analytics, signup counts). v1 accepts owner-entered observations only.
- Whether `renderBrief` at about 1.8K tokens actually changes what an agent does next. Test it with and without the brief on the same task in step 1.
