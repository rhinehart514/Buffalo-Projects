# Context map

Where each context's language is written down, and how the contexts on the profile side lean on each other. A context is listed here once it has a `CONTEXT.md`. The [codebase map](docs/architecture/codebase.md) lists every owner, with or without one.

## Contexts

- [Record](apps/web/src/record/CONTEXT.md): the shared grammar of a profile, for people and organizations. Computes Statements; stores nothing.
- [Profile](apps/web/src/profile/CONTEXT.md): one person's place: what they work from and what they chose to show. Composes; stores nothing.
- [Background](apps/web/src/background/CONTEXT.md): what a person has done and can do, in their own lines. Private to them.
- [Calls](apps/web/src/calls/CONTEXT.md): what in Buffalo a person's work could go to, and where each stands for them.
- [Teams](apps/web/src/teams/CONTEXT.md): people who let each other see their work.
- [Project model](apps/web/src/projectModel/CONTEXT.md): the private, live picture of one Project. Part of Work.
- [Project asks](apps/web/src/projectAsks/CONTEXT.md): what a Project's owner says it needs or offers, approved by its exact words. Part of Work.
- [Agent delegation](apps/web/src/agentDelegation/CONTEXT.md): starting work on an agent a person already pays for.
- [Project engagements](apps/web/src/projectEngagements/CONTEXT.md): one person's or Organization's role in one Project, confirmed by both sides.
- [Grid](apps/web/src/projectImport/CONTEXT.md): the projects a builder brings in, the checks run on them, and where each Project stands (its Stage). Part of Work.
- [Connections](apps/web/src/connections/CONTEXT.md): outside systems a person lets read their numbers. Read-only.
- [Agent skills](apps/web/src/agentSkills/CONTEXT.md): what a person's agents can run, by name and description only. Not a person's skills.

Owners the Profile reads that have no glossary yet: Exchanges (defined in Record's glossary), Notices, Wants, Papers, Doors, Jobs, Events, Work (`projects/`).

## Relationships

- **Grid → Profile**: the Grid owns Imported projects, Sharing levels, Site checks, Results and commits by day. The Profile reads them and writes back only through the Grid's own routes.
- **Work → Profile**: Work owns Projects and WorkEntries. The Grid stores the id of the Project each Imported project is (`projectImport/workProject.ts`); that stored id is the only tie between a Project and an Imported project.
- **Exchanges → Profile**: Exchanges owns every dated move between two parties, and the words for what one asks of its owner. Send, Open and an agreement are the Profile's words for kinds of Exchange.
- **Exchanges → Notices**: Notices tells a person when an Exchange needs them, in Exchanges' words. It reads nothing from the Profile. That includes a response to an ask on a Project the person owns or co-owns.
- **Project asks, Exchanges, Profile**: a response to a Project's ask is an Exchange kept on the Work Project, so every owner and co-owner reads it. Project asks decides when an ask takes responses; Exchanges stores them and the Profile lists them under the ask, with the Project's pending invites beside them, read-only.
- **Jobs, Events, Doors → Calls → Profile**: each source owns its own reading. Calls decides what a Call is and where it stands for one person. The Profile shows it.
- **Teams → Profile**: Teams owns membership and the Team agent's rules. The Profile shows a teammate's projects at the level their owner set.
- **Wants, Papers → Profile**: each owns what a person said or holds. The Profile asks and shows.
- **Wants, Background → Calls**: Wants order and choose the Calls; Background's Past roles and lines are read against published roles for the owner only.
- **Grid, Exchanges, Wants, Papers → Record**: each computes its own Statements; Record orders and fades them. The Profile and its Public page both read Record.
- **Connections → Grid**: a Connection posts Results through the Grid's own write path; the Grid owns them and decides who sees them.
- **Grid → Profile, Teams**: A Project's Stage is computed by the Grid from its own evidence and the owner's Exchanges; the Profile and Team show it and never set it.
- **Grid, Agent delegation → Agent skills**: an Agent skill's last run and how it went are read from the Grid's Results and from hand-offs; Agent skills stores only names and descriptions.
- **Profile → nobody**: no domain owner imports the Profile. Only routes do.
