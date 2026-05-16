# Buffalo Projects Launch Page Audit

Last updated: 2026-05-06

## Launch Frame

First launch should prove one product loop without pretending every future surface is finished:

```text
Visitor understands project page -> starts with one artifact -> creates account/profile -> adds/imports work -> publishes /b/[handle] -> requests vouch -> shares project -> browses/applies to opportunities
```

Primary value proposition:

> Your work is the resume. Everything else is theater. Buffalo turns scattered projects, logs, and witnesses into one project page people can inspect, trust, and share.

Do not cut:

- Artifact-first entry through `/join`.
- Public project page at `/b/[handle]`.
- Project creation/import, project visibility, and share/vouch links.
- Opportunities browse/save/apply paths.
- Privacy/legal, auth guards, and admin/operator access boundaries.

Can remain intentionally thin for launch:

- Partner/employer/university marketing pages; legacy URLs already redirect to active surfaces.
- Cohort depth beyond join/info pages and authenticated cohort hub.
- Optional integrations that are warning-only in production env verification.
- Deep B2B partner APIs that are role-gated and not linked from launch navigation.

## Page-by-Page Status

| Page                        | Launch Job                              | First-Launch Value Prop                                                       | Status                                    | Keep / Fix                                                                               |
| --------------------------- | --------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `/`                         | Convert cold visitor.                   | Work is the resume; one project page replaces stale portfolio/resume theater. | Ready after copy alignment.               | Keep hero, example project page, value props, steps, cohort CTA, footer.                 |
| `/home`                     | Compressed landing for shared contexts. | Same project-page promise in less scroll.                                     | Ready after shared hero copy alignment.   | Keep hero + three-up value + minimal footer.                                             |
| `/how-it-works`             | Explain the project system.             | Create project, strengthen project, use project.                              | Ready.                                    | CTA points to `/join`; avoid expanding into full curriculum.                             |
| `/example`                  | Show page anatomy and live example.     | A project page makes work easier to trust.                                    | Ready.                                    | Keep as replacement for removed `/builders` gallery until real builder directory exists. |
| `/cohorts`                  | Explain cohort layer.                   | Cohorts accelerate project, not a separate community feed.                    | Ready enough.                             | Keep join CTA; do not block launch on richer cohort marketing.                           |
| `/opportunities`            | Public opportunity discovery.           | Opportunities match what builders can prove.                                  | Ready enough.                             | Keep filters/search/sort and empty/error states.                                         |
| `/opportunities/[id]`       | Let a visitor inspect and apply/save.   | Project page link becomes application material.                               | Launch-critical.                          | Verify apply panel works signed-in and anonymous redirects safely.                       |
| `/join`                     | Artifact-first onboarding.              | Start with one credible artifact before account setup.                        | Launch-critical.                          | Keep parser preview, account creation, handle claim, and redirect to app/project work.   |
| `/signup`                   | Direct account creation.                | Claim a handle and project page.                                              | Ready.                                    | Secondary path; keep for auth redirects and users who skip artifact-first entry.         |
| `/signin`                   | Existing-user entry.                    | Return to project cockpit.                                                    | Ready.                                    | Keep redirect param behavior.                                                            |
| `/linkedin-complete`        | Finish OAuth profile.                   | Use LinkedIn to speed identity setup.                                         | Ready enough.                             | Optional polish; not a launch blocker if email signup works.                             |
| `/invite/[token]`           | Accept project collaboration invite.    | Team work contributes to project project.                                     | Ready enough.                             | Keep auth redirect and expired/invalid states.                                           |
| `/vouch/[token]`            | Collect witnessed project.              | A real witness can validate the work without joining first.                   | Launch-critical.                          | Keep expired/redeemed handling and one-submit behavior.                                  |
| `/b/[handle]`               | Public builder project page.            | A reviewer can inspect identity, work, evidence, activity, and vouches.       | Launch-critical.                          | Keep privacy filtering, owner empty states, JSON-LD, share/QR, section hiding.           |
| `/b/[handle]/[project]`     | Public project project page.            | One project has artifacts, statements, timeline, and validation.              | Launch-critical for shared project links. | Keep token-gated link-only access and no private metadata leaks.                         |
| `/b/[handle]/edit`          | Owner public page editor.               | Builder controls public narrative without code.                               | Ready enough.                             | Keep, but do not make it primary nav; app profile/settings are safer for first pass.     |
| `/app`                      | Authenticated cockpit.                  | Shows what project needs next.                                                | Launch-critical.                          | Keep project, vouch, opportunity, and profile nudges focused.                            |
| `/app/projects`             | Manage artifacts.                       | Add/import work people can inspect.                                           | Launch-critical.                          | Keep visibility controls, vouch request, public project links.                           |
| `/app/projects/new`         | Create first/next project.              | Convert a repo/live URL/manual description into project.                      | Launch-critical.                          | Keep manual path so no repo is required.                                                 |
| `/app/projects/[projectId]` | Strengthen project project.             | Add context, links, stage, roles, privacy, and collaborators.                 | Launch-critical.                          | Keep privacy defaults private for imports.                                               |
| `/app/log`                  | Record progress.                        | Momentum becomes inspectable history.                                         | Ready.                                    | Keep autosave and evidence links.                                                        |
| `/app/profile`              | Edit identity.                          | Human layer on top of artifacts.                                              | Launch-critical.                          | Keep one-liner/bio/handle/vouch policy.                                                  |
| `/app/project`              | Project readiness hub.                  | Shows public page strength and next steps.                                    | Launch-critical.                          | Keep direct open/share flows.                                                            |
| `/app/integrations`         | Connect evidence sources.               | GitHub and external sources reduce manual upkeep.                             | Ready enough.                             | GitHub/badges are core; Square/Instagram/Substack can remain optional.                   |
| `/app/opportunities`        | Authenticated matching/saving.          | Matches follow the skills visible in project.                                 | Launch-critical.                          | Keep saved tab and empty state prompting skills.                                         |
| `/app/analytics`            | Show project-page attention.            | Builders can see project being viewed.                                        | Ready enough.                             | Zero-count state must not feel broken.                                                   |
| `/app/cohort`               | Cohort member hub.                      | Pods/events/resources strengthen project.                                     | Ready enough.                             | Cohort-only depth can be thin for launch.                                                |
| `/app/settings`             | Account, privacy, notifications.        | Builder controls account and public exposure.                                 | Launch-critical.                          | Keep privacy/danger zone; settings is support surface, not conversion surface.           |
| `/admin`                    | Internal operations.                    | Manage builders, applications, opportunities.                                 | Internal launch-critical.                 | Must remain role-gated; normal builders should not reach it.                             |
| `/operator`                 | Partner/operator surface.               | Browse builders/interactions when role-gated.                                 | Not launch navigation.                    | Keep hidden/gated; do not market in first launch.                                        |
| `/legal/privacy`            | Trust and compliance.                   | Clear public/private data expectations.                                       | Ready.                                    | Keep readable, no marketing.                                                             |
| `/legal/terms`              | Usage rules.                            | Free product, user-owned content, platform license to display.                | Ready.                                    | Keep readable, no marketing.                                                             |
| `/offline`, `404`, `error`  | Failure states.                         | Product does not go blank under failure.                                      | Ready enough.                             | Keep FocusShell-style recovery actions.                                                  |

## Value Props By Audience

| Audience                         | Message                                                           | Page Evidence                                                |
| -------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------ |
| Student builder                  | Your project page builds from real work, not resume claims.       | `/`, `/join`, `/app/projects`, `/b/[handle]`                 |
| Reviewer / mentor / collaborator | Inspect artifacts, timeline, activity, and witnesses in one link. | `/b/[handle]`, `/b/[handle]/[project]`, `/example`           |
| Cohort participant               | Ship weekly, get witnessed, leave with a usable public record.    | `/cohorts`, `/app/cohort`, `/app/log`                        |
| Opportunity owner                | Evaluate people by demonstrated work and evidence.                | `/opportunities`, `/app/opportunities`, public project pages |

## Verification Map

Minimum gates before launch candidate:

- `npm run check`: typecheck, lint, launch-surface guard.
- `npm run verify:launch-surface`: verifies removed B2B stubs and required redirects.
- `npm run build:skip-verify`: confirms Next route tree builds.
- Public E2E subset: `tests/public-pages.next.spec.ts`, `tests/navigation-and-redirects.next.spec.ts`, `tests/auth-guard.next.spec.ts`, `tests/builder-project-page.next.spec.ts`.
- Manual QA: new account, artifact-first join, project privacy, link-only/public project page, vouch token redeem, opportunity save/apply, analytics zero state, admin/operator denial for normal builder.
