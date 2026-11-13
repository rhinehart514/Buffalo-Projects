# Home: domain structure

Status: proposed on November 13, 2026, on branch `profiles/home`. Nothing here is decided until Jacob says so; the open decisions are at the end. Glossaries: [Home](../../apps/web/src/profile/workspace/CONTEXT.md), [Teams](../../apps/web/src/teams/CONTEXT.md), [Record](../../apps/web/src/record/CONTEXT.md). Map: [CONTEXT-MAP.md](../../CONTEXT-MAP.md).

## The shape that already holds

Home is a projection. It stores nothing and no domain owner imports it; only routes do (checked November 13: every import of `@/profile/` outside the folder is under `app/`). Each fact on a Home screen is owned by one context, and Home reads it through that context's own route.

| What Home shows                                                        | Owner                                | Home's part                        |
| ---------------------------------------------------------------------- | ------------------------------------ | ---------------------------------- |
| Imported projects, Sharing level, Site checks, Results, commits by day | Grid (`projectImport/`)              | Rows, Tracks, the one-project page |
| Send, Open, questions, agreements, Going with                          | Exchanges (`exchanges/`)             | People, the lines in each panel    |
| Team, members, Agent rules                                             | Teams (`teams/`)                     | Team screen, teammates' rows       |
| Looking for                                                            | Wants (`wants/`)                     | The question on Projects           |
| Papers a Door asks for                                                 | Papers (`papers/`), Doors (`doors/`) | Checks on a Call                   |
| Open roles and Fits                                                    | Jobs (`jobs/`)                       | Calls, the Fits column             |
| Events coming up                                                       | Events (`events/`)                   | Calls, the lane on Tracks          |
| Statements and their order                                             | Record (`record/`)                   | What the record stands behind      |

This is the structure to keep. A new fact goes to the context that owns its evidence, with a test there; Home adds a field to its projection and draws it. The commits on Tracks were added this way: the count is the Grid's, `tableModel.ts` aligns it to today, `Tracks.tsx` draws it.

## Where the code departs from it

Found by reading the code on November 13. Each has the file that shows it.

1. **Five contexts were in no boundary set.** `exchanges`, `teams`, `wants`, `papers` and `doors` were in neither `WEB_DOMAIN_OWNERS` nor `WEB_APPLICATION_LAYERS` in `scripts/check-architecture-boundaries.mjs`, so the rules that stop a domain owner importing a surface or a composition root did not apply to them. Fixed in this change: all five are registered as domain owners and the check passes.
2. **Teams has no row in the ownership table** in `docs/architecture/codebase.md`. Fixed in this change.
3. **`profile/` is declared an application layer but holds storage and another context's rules.** `profile/noticeStore.ts` writes Firestore. `profile/notices.ts` is the Notices context. `profile/callEvents.ts` ranks Events. `profile/sharedProject.ts` is what the other side of an Exchange sees. An application layer should hold none of these.
4. **Calls has no owner.** A Call is assembled inside `tableModel.ts` from job matches, events and Doors, and served by two routes under another name (`/api/builder/calls`, `/api/builder/opportunities`). The rule for what counts as a Call, and what state it is in, lives in a projection.
5. **A Project and an Imported project are joined by their names.** `tableModel.ts` matches a role to an Imported project by comparing the Project's title with the repository's name. The Work schema already has the real tie, `evidenceBindings.githubRepo`. Two projects with one name, or a renamed one, break the join silently.
6. **One projection serves five screens.** `tableModel.ts` is 1,324 lines and builds Projects, one project, People, Calls and Team at once. A change to Calls re-reads the rules for People.
7. **Home's routes sit under a name that is not theirs.** Exchanges, Wants, Papers, Notices and Calls are all served from `/api/builder/*`.
8. **Two apps for one person.** Home draws its own shell. The Work context's pages (`/app/[projectId]`, `/app/private`, `/app/next`, `/app/build`), the Grid page (`/app/import`), `/app/profile` and `/app/actions` still sit in the older shell with a different navigation. The boundary between Home and Work is real; showing it to the person as two products is not.

## Target structure

No new context is invented for 3, 6 and 7; they are moves inside what exists.

- **Notices becomes its own folder** (`notices/`): rules, store and the cron's entry. It already has its own row in the ownership table.
- **`sharedProject.ts` moves to Exchanges**, beside the page it serves (`exchanges/ui`).
- **`callEvents.ts` moves to Events** as a read Events offers ("events a project could be brought to").
- **`profile/` keeps two things only**: the public Record pages and Home (`profile/workspace/`).
- **Home's projection splits by screen**: one file per screen's model (projects, one project, people, calls, team), over a small shared core (people, tones, time). Same exports, same tests, no behaviour change.
- **Routes keep their addresses.** Renaming `/api/builder/*` breaks the CLI and MCP clients for a naming gain; the ownership table records who owns each instead.

Items 4, 5 and 8 need a decision first.

## Order of work

1. Done in this change: glossaries, the context map, the five registrations, the Teams row.
2. Move Notices, `sharedProject` and `callEvents` to their owners. Mechanical; tests move with them.
3. Split `tableModel.ts` by screen.
4. After decision A: replace the name join with the repository tie.
5. After decision B: give Calls an owner.
6. After decision C: one shell.

## Open decisions

**A. Is a Project the thing a person sees, with the Imported project as its evidence?** Today Home shows Imported projects and the older pages show Projects, and a person with both sees their work twice under one word. Proposed: yes. The person sees Projects; a repository or address is the evidence behind one; Home lists a Project when it has a record and the bare evidence when it does not. Scenario to settle it: Jacob imports `puckcast` from GitHub and also has a Project called "Puckcast" with private WorkEntries. Is that one row on Home or two? If one, which name, and which Sharing level wins: the Imported project's `team` or the Project's own publication?

**B. Who owns a Call?** Proposed: a small `calls/` context that owns the kinds (role, event, Door), the state of each for one person (not going, going, ready, needs papers, applied) and the Fit, reading Jobs, Events and Doors. The alternative is to leave Calls as a view and keep the rules in Home's projection. The name is also open: two reviewers read "Calls" as phone calls.

**C. One shell, and what happens to the older pages.** Proposed: Settings is already in Home's shell (this change). The Grid's page folds into Projects. `/app/profile` becomes the place a person sets what their public Record shows. The Work pages either move into the one-project page or stay behind it; that follows from A.

**D. "Own work".** A word was needed for the owner's commits and deploys on a Track. It is in Home's glossary as a proposal and appears nowhere in the interface.
