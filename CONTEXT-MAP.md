# Context map

Where each context's language is written down, and how the contexts on the profile side lean on each other. A context is listed here once it has a `CONTEXT.md`. The [codebase map](docs/architecture/codebase.md) lists every owner, with or without one.

## Contexts

- [Record](apps/web/src/record/CONTEXT.md): the shared grammar of a profile, for people and organizations. Computes Statements; stores nothing.
- [Home](apps/web/src/profile/workspace/CONTEXT.md): the signed-in person's own side of their Record. Composes; stores nothing.
- [Teams](apps/web/src/teams/CONTEXT.md): people who let each other see their work.
- [Project model](apps/web/src/projectModel/CONTEXT.md): the private, live picture of one Project. Part of Work.
- [Agent delegation](apps/web/src/agentDelegation/CONTEXT.md): starting work on an agent a person already pays for.
- [Project engagements](apps/web/src/projectEngagements/CONTEXT.md): one Organization's role in one Project.

Owners Home reads that have no glossary yet: the Grid (`projectImport/`), Exchanges (defined in Record's glossary), Wants, Papers, Doors, Jobs, Events, Work (`projects/`).

## Relationships

- **Grid → Home**: the Grid owns Imported projects, Sharing levels, Site checks and Results. Home reads them and writes back only through the Grid's own routes.
- **Exchanges → Home**: Exchanges owns every dated move between two parties. Send, Open, Going with and an agreement are Home's words for kinds of Exchange.
- **Teams → Home**: Teams owns membership and the Team agent's rules. Home shows a teammate's Imported projects at the level their owner set.
- **Jobs, Events, Doors → Home**: each owns its own source reading. Home sets them beside a project as Calls and Fits and never edits one.
- **Wants, Papers → Home**: each owns what a person said or holds. Home asks and shows.
- **Grid, Exchanges, Wants, Papers → Record**: each computes its own Statements; Record orders and fades them. Home and the public page both read Record.
- **Work ↔ Grid**: a Project may name the repository that is its evidence. That is the only tie between a Project and an Imported project; the two are never the same record.
- **Home → nobody**: no domain owner imports Home. Only routes do.
