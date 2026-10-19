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

**Assignee / blocked / waiting on**:
Optional fields on an open next move: the Project member who has it, a short reason it cannot move, and whom it waits on (a member, or a named outside party). They feed shared Project status.
_Avoid_: Owner (for the assignee), dependency

**Agent presence**:
One agent session's current report of what it is working on in a Project, kept for 30 minutes after its last report.
_Avoid_: Activity feed, status

**Brief**:
The text every agent session loads at start: goals, parts, ranked next moves, other agents' focus and the authority rules, within about 1.8K tokens.
_Avoid_: Context dump, memory

## Rules

- A goal's number changes only from an observation or an owner's report. Finishing a move or an agent task never changes it.
- Owners and co-owners can change anything in the model. Collaborators can propose next moves and mark a move assigned to them blocked or waiting.
- An assignee or a member wait must name someone on the Project.
- v1 is limited to Projects enrolled through `PROJECT_MODEL_BUILDER_IDS`: a Project is enrolled when its owner or a co-owner is on the list, and then every member reads it and makes the changes their role allows. Connecting a cloud agent still needs the account itself on the list.
