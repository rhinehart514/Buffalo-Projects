# Buffalo Projects V1 Pages

`docs/PRODUCT_IA_UX.md` is the canonical product map. This file is intentionally small so stale route specs do not compete with the v1 IA.

## App Pages

| Route                                 | Page                     | Job                                                                        |
| ------------------------------------- | ------------------------ | -------------------------------------------------------------------------- |
| `/app`                                | Now                      | Command surface: paste work, review project suggestions, see the next move |
| `/app/projects`                       | Projects                 | Manage project objects                                                     |
| `/app/projects/new`                   | Add Project              | Create or import the first project object                                  |
| `/app/projects/[projectId]`           | Project Workshop         | Strengthen a single project project object                                 |
| `/app/projects/[projectId]/[section]` | Project Workshop Section | Deep link into a project workshop mode                                     |
| `/app/sources`                        | Sources                  | Connect MCP/work/evidence sources and source health                        |
| `/app/use`                            | Use                      | Package project for recruiters, vouches, opportunities, cohorts, and sends |
| `/app/signals`                        | Signals                  | Show viewer feedback and recommend the next project action                 |
| `/app/settings`                       | Settings                 | Account, privacy, notifications, and preferences                           |

## Removed App Pages

Standalone capture, audit, share, signal, source, profile, opportunity,
and cohort app pages should not be rebuilt as top-level authenticated pages.

## Page Rule

Every authenticated page must answer at least one of:

1. What project changed?
2. What project is missing?
3. Where can this project be used?
4. What signal came back?

If a page cannot answer one of those, it does not belong in v1.
