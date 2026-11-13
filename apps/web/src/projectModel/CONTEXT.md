# Project model

The private, live picture of one Project that its owners and their agents work from. Part of the Work context: it describes a Project and is never published by itself.

## Language

**Project goal**:
A target outcome a Project's owners set, with a current number, a target and a date. Shared by all owners. Not a Saved intention, which is one person's discovery objective.
_Avoid_: Objective, OKR, intention

**Project part**:
An owner-named area of a Project's work, such as product, data, distribution or revenue, with a rough progress read and the gaps behind it. A progress read below 100 never exists without a gap.
_Avoid_: Module, component, area, grade

**Next move**:
A proposed action on a Project that names at least one Project goal. Distinct from a person's private next step.
_Avoid_: Next step, task (for the move itself), todo

**Agent presence**:
One agent session's current report of what it is working on in a Project, kept for 30 minutes after its last report.
_Avoid_: Activity feed, status

**Brief**:
The text every agent session loads at start: goals, parts, ranked next moves, other agents' focus and the authority rules, within about 1.8K tokens.
_Avoid_: Context dump, memory

**Context file**:
The Brief written to `.buffalo/context.md` by `buffalo context --write`, so any agent (Claude Code, Codex, Cursor, a new teammate) can read it without a session hook. Rewritten only when its content hash changes. Carries only what the brief route already returns for the caller's access: never private WorkEntries, message bodies, paths or secrets (secret-shaped strings are redacted).
_Avoid_: Export, dump

## When agents pull

The CLI installs these with `buffalo hooks install` (idempotent; `hooks uninstall` removes them). Nothing is pushed to an agent; each moment pulls the smallest thing that keeps it current.

| Moment                                    | Pulls                                                           | Why                                                                                                                                                                                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SessionStart (also fires after a compact) | `buffalo brief`, within the budget                              | Start with goals, parts, ranked moves and who else is here. Also the baseline for `--since`.                                                                                                                                                                                                                         |
| UserPromptSubmit                          | `buffalo focus`, then `buffalo brief --since auto --model-only` | Report what this session touches; hear only what changed (goal number, a part's progress or state, a new or closed move, a task waiting on a person). Prints nothing when nothing changed, so it costs about 0 tokens. One request, 1.5s timeout, skipped if the last check was under 4s ago, silent on any failure. |
| PreCompact                                | `buffalo context --write --quiet`                               | The file is current before the conversation is summarised, so the summary can point at it.                                                                                                                                                                                                                           |
| PostCompact                               | `buffalo brief`                                                 | Reload the live model once context is trimmed.                                                                                                                                                                                                                                                                       |
| Stop                                      | `buffalo log-session --quiet`                                   | The session's commits join the builder's record.                                                                                                                                                                                                                                                                     |

`brief --since` diffs the live brief against a per-session snapshot in `.buffalo/brief-state.json` (keyed by the session id the focus hook already uses). Without `--model-only` it also reports new agents and overlaps; the hook leaves those to `buffalo focus`. An explicit stamp (`--since 12` for a model revision, or an ISO time) prints one line when the model moved past it. There is no server-side "changes since" read: the brief route is small and already authorised, so the CLI diffs it.

`buffalo context --write` keeps `.buffalo/context-state.json` so the file's "Changed since the previous write" section stays identical until something real changes. Product state appears in the file when the brief response carries a `productState` object (`stage`, optional `summary`, `next`); until the server sends one the section is omitted.

## Rules

- A goal's number changes only from an observation or an owner's report. Finishing a move or an agent task never changes it.
- Owners and co-owners can change anything in the model. Collaborators can only propose next moves.
- v1 is limited to builder ids in `PROJECT_MODEL_BUILDER_IDS`.
