# Profile: domain structure

Status: built on branch `profiles/home` on November 13, 2026, not merged or deployed. Jacob set the direction that day: merge the signed-in pages ("Home") and the owner's controls into one thing called the Profile, and follow the domain model throughout. Glossaries: [Profile](../../apps/web/src/profile/CONTEXT.md), [Calls](../../apps/web/src/calls/CONTEXT.md), [Teams](../../apps/web/src/teams/CONTEXT.md), [Record](../../apps/web/src/record/CONTEXT.md). Map: [CONTEXT-MAP.md](../../CONTEXT-MAP.md). Decisions: [ADR 0001](../adr/0001-a-profile-stores-nothing.md), [ADR 0002](../adr/0002-a-project-and-its-evidence.md).

## The shape

A Profile is a projection. It stores nothing and no domain owner imports it; only routes do. Each fact on it is owned by one context, and the Profile reads it through that context's own route.

| What the Profile shows                                             | Owner                                            |
| ------------------------------------------------------------------ | ------------------------------------------------ |
| Imported projects, Sharing level, Site checks, Results, commits    | Grid (`projectImport/`)                          |
| Projects and WorkEntries, and the repository a Project names       | Work (`projects/`)                               |
| Send, Open, questions, agreements, and the words for what one asks | Exchanges (`exchanges/`)                         |
| Calls, Fits, and where each stands                                 | Calls (`calls/`), reading Jobs, Events and Doors |
| Team, members, Agent rules                                         | Teams (`teams/`)                                 |
| Looking for                                                        | Wants (`wants/`)                                 |
| Papers a Door asks for                                             | Papers (`papers/`), Doors (`doors/`)             |
| Statements and their order                                         | Record (`record/`)                               |
| The message that an Exchange needs you                             | Notices (`notices/`)                             |

A new fact goes to the context that owns its evidence, with a test there. The Profile adds a field to its projection and draws it.

## Where the code lives

```
profile/                 the Profile a person works from
  CONTEXT.md
  tableModel.ts          the projection: projects, results, the record
  peopleModel.ts         People
  modelShared.ts         a person as a face, an exchange as a line
  *Screen.tsx, parts.tsx, dock/, Instrument.module.css
  owner.ts, OwnerToolbar, OwnerPrivateGate, PublishPrompt   the owner's controls over what shows
  public/                what someone else opens: the public page and its parts
calls/                   what a Call is and where it stands
notices/                 the message that an Exchange needs you
exchanges/between.ts     what one Exchange asks of its owner, in words
exchanges/sharedProject.ts   what the other side sees of a project sent to them
```

## What changed on November 13

1. **Home and the owner's controls are one folder and one word.** `profile/workspace/` moved up into `profile/`; the public page moved to `profile/public/`. "Home" is gone from code, comments, docs and the three interface strings that said it.
2. **Five contexts joined the boundary check, then two more.** `exchanges`, `teams`, `wants`, `papers`, `doors`, `notices` and `calls` are registered as domain owners in `scripts/check-architecture-boundaries.mjs`. Before, the rules that stop a domain owner importing a surface did not apply to them.
3. **Notices is its own folder.** It was storage inside an application layer, and it imported the Profile's projection to word its message. It now reads Exchanges only.
4. **Calls has an owner.** The rule for what a Call is and where it stands moved out of the Profile's projection into `calls/model.ts`, with what is open to a person (`calls/open.ts`) and the events a project could go to (`calls/events.ts`).
5. **The words for an Exchange belong to Exchanges.** `betweenModel.ts` is `exchanges/between.ts`; the page the other side opens is `exchanges/sharedProject.ts`.
6. **A role lands on a project by its repository.** The matcher carries the repository a Project names; the Profile uses it and falls back to the name only when a Project names none.
7. **Teams has a row in the ownership table and a glossary.**
8. **Settings sits in the Profile's shell.**

The projection went from 1,324 lines to 933.

## Still open

- **The older pages.** `/app/profile` (what the public page shows), `/app/import` (the Grid), `/app/private`, `/app/next`, `/app/build`, `/app/[projectId]` and `/app/actions` still draw the older shell. They belong to Work, the Grid and Opportunity to action; the boundary is real, but a person should not meet it as a second product. Each needs its screen rebuilt from the Profile's parts, not a wrapper.
- **`profile/tableModel.ts` still builds projects, results and the record together.** People and Calls are out; splitting the rest is safe but has not been needed.
- **Routes keep their addresses.** Exchanges, Wants, Papers, Notices and Calls are served under `/api/builder/*`. The CLI calls those addresses, so they stay; the ownership table records who owns each.
- **Names for Jacob.** "Calls" as a section name (two reviewers read it as phone calls), and "Own work" for a person's commits and deploys on a Track (in the glossary only).
