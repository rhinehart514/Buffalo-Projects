# Cohorts inside Buffalo Projects

> **Retired November 15, 2026 (ADR 0006).** The `/manage/cohorts` workspace, joining a Cohort, invitation acceptance and `scripts/verify-cohort-integration.ts` were deleted with `/manage`. Public Cohort pages stay read-only, and the Cohort domain code still feeds public pages, the calendar and the MCP. Everything below describes the system as deployed on September 10, 2026; a Cohort will run through a Team if it returns.

Deployed to https://buffaloprojects.com on September 10, 2026. Vercel deployment: `dpl_3ZJYJsgP1vujku5Z1RwzcUk8cm2K`. The production build and staged launch checks passed before promotion. No outbound messages were sent or scheduled by this work.

## Product architecture

A cohort is a continuing group with its own participation, shared context, and sessions. Its useful result can survive a meeting in two distinct places: material deliberately shared with the group, and a participant’s own private project/work record. Participation does not require a public builder profile.

The existing `cohortsV2` model remains the source of participation and lifecycle. Sessions remain its meetings. Public session announcements adapt into the existing Events/Map/calendar projections; they do not create a second attendance or registration system. An organization can associate a group only through its existing publishing authority. A Space operator retains authority over access and requested times.

Multiple cohort instances can serve the same audience. “Startup people” and “Business leaders” describe BP intake interests, not singleton groups or global templates. Each group has independent members, timing, invitations, work, and publication.

### Integration models considered

| Model | Useful capability | Decision |
| --- | --- | --- |
| Recurring Events | Familiar discovery and dated sessions | Reuse as public projections. An event alone cannot preserve participation or private work. |
| Space or organization program | Hosts can operate groups with a place and institutional context | Support associations with separate authority. Neither association grants roster or project access. |
| Project collaboration group | Conversations can produce durable project progress | Share selected text and save personal next steps. Do not make membership a project permission. |
| Continuing group with sessions | Membership, return visits, private contributions, independent hosts | Recommended core, using the repository’s existing cohort model. |

## Working experience

- Discovery: the Map’s cohort introduction lists published groups; organization pages list authorized affiliated groups. Public summaries explain the group and display explicitly published upcoming sessions. Published sessions join Map search, event inspectors and the ICS feed. Without an approved public Space association, a session is discoverable without an invented map location.
- Joining: audience signup activates communication immediately after explicit consent. Signup provisions an unverified Firebase Auth account when the address has no account; it does not send a confirmation email, issue a session, or change an existing account. Optional planning details remain protected by the one-time browser receipt. Previously issued confirmation links still work for older pending records. Administrators can prepare an address-bound invitation into one group they convene. A signed-in visitor can request to join a particular public group, update or withdraw that request, and await a host invitation. A request is not membership; no invitation action sends email automatically.
- Before a session: conveners and facilitators can schedule physical, external or LiveKit meetings. Physical sessions have location and agenda fields and need no fabricated video URL. Hosts can review requests, issue invitations and manage participants.
- During a session: no required screen, recording or logging. Participants may bring an ask, progress, resource or decision to the group.
- After a session: shared contributions stay in the group. Project owners can review the exact title, text and optional link before sharing. Participants with a builder work record can save their own next step privately through existing WorkEntries. Home surfaces their groups and next session.
- Returning: the next scheduled, unexpired meeting is derived from the current schedule; completed and cancelled sessions do not remain the next meeting. Hosts can edit sessions, pause/resume a group, publish or withdraw announcements, and close a group deliberately.

## Code seams

| Responsibility | Primary code |
| --- | --- |
| Lifecycle, scheduling, participant grants and invitation resolution | `apps/web/src/cohorts/{contracts,repository,capabilities,projections}.ts` |
| Reviewed private group contributions, withdrawal and export | `apps/web/src/cohorts/work.ts`; `app/api/manage/cohorts/[cohortId]/{work,export}` |
| Explicit public announcements and accepted Space validation | `apps/web/src/cohorts/sessions.ts`; `app/api/manage/cohorts/[cohortId]/sessions` |
| Public join requests, host review, own-request withdrawal | `apps/web/app/api/manage/cohorts/[cohortId]/requests/route.ts` |
| Cohort operating experience | `apps/web/app/(authenticated)/manage/cohorts/[cohortId]/screen.tsx`; `src/cohorts/{CohortSessions,CohortWorkPanel,ParticipantActions}.tsx` |
| Home and project continuity | `src/cohorts/CohortConnections.tsx`; `src/profile/ProjectScreen.tsx` |
| Interest placement | `src/cohorts/InterestInvitation.tsx`; `app/(authenticated)/admin/tabs/InterestsSection.tsx` |
| Sign-ups from 469franklin.com | `app/api/cohort-interest/469-franklin/route.ts`: 469 Franklin's members service posts name, email and the consent box server to server with `COHORT_INTEREST_469_FRANKLIN_SECRET`; stored with source `469_franklin` and confirmed by the same email as the site's own form |
| Discovery composition | `src/composition/publicMap.ts`; `src/queries/buffaloNow.ts`; `src/map/data.ts`; `app/api/map/search` |
| Public group/organization/Space surfaces and calendar | `src/cohorts/{PublicCohortList,JoinCohort}.tsx`; public cohort and organization pages; `spaces/spaceConnections.ts`; `app/(utilities)/events` |

The structural additions are three cohort child records: `work`, `joinRequests`, and `sessionPublications`, plus minimal contribution-withdrawal receipts. Meetings gain optional physical location and agenda fields. Existing records remain readable; private/export projection versions are 2.1.0. Server routes continue to enforce access; direct client Firestore access remains denied.

## Boundaries enforced

- Group membership never publishes a profile or exposes an underlying project. Only reviewed contribution text and deliberately supplied links are shared. A supplied link retains its own destination’s permissions.
- Convener-only roster addresses come from accepted invitations. Other participants do not receive invitation addresses or the complete roster.
- Private work is absent from public summaries, session projections, Map and calendar. Exports follow role boundaries. Authors can withdraw their own contribution even after leaving through the authenticated withdrawal endpoint; they cannot continue reading the group. Withdrawal removes stored contribution material and prevents retry resurrection; it cannot retract copies already exported by authorized readers.
- Public session descriptions and registration links require a separate publication action. Editing public session facts withdraws the announcement until a convener republishes it. Completing or cancelling also removes publication.
- A Space name/location enters a public session only through a currently accepted request for this group covering that session. A private typed location is not a reservation or a public venue claim. Withdrawn/expired Space access invalidates that association.
- Affiliation requires organization publishing authority, not merely knowing its ID. Affiliation does not grant organization staff private group access.
- Organization awareness and recruiting are separate capabilities. No private cohort discussion or inferred participant score is fed into jobs, recruiting or recommendations.

## Verification

- `pnpm --filter @buffalo/web check`: passed typecheck, zero-warning lint, style lint, launch-surface verification, design-system ratchet and runtime archive tests.
- Focused cohort/route/Map/calendar suite: 49 tests across 12 files passed, including permission, lifecycle, withdrawal, publication and Space-association cases.
- Existing 469 Franklin page tests: all four passed after updating the multiple-group copy.
- `scripts/verify-cohort-integration.ts`: 11 end-to-end route checks passed against isolated Firebase emulators and the local Next server. Covers invitations/acceptance, private work, publication, organization authority, session rescheduling, Map inspector, calendar timing, join requests, export and private project continuity.
- T3 collaborative browser review covered host and participant views, public summary, Home without a builder profile, project sharing, Map cohort discovery, affiliated organization, interest intake, admin placement through invitation creation, Spaces and launch copy. Closing the project-sharing dialog returned focus to its trigger. Narrow-screen checks included 320px and 360px; desktop checks used 1280px. Mobile sharing uses a bounded, scrollable dialog. Test records are labeled local fixtures; no real Space reservation is implied.

Run the HTTP smoke only with the Firebase emulators running and `pnpm --filter @buffalo/web dev:emulator --port 3010`:

```sh
pnpm --filter @buffalo/web exec cross-env FIRESTORE_EMULATOR_HOST=localhost:8180 FIREBASE_AUTH_EMULATOR_HOST=localhost:9099 tsx scripts/verify-cohort-integration.ts
```

The script refuses non-emulator targets and leaves inspectable local fixtures. It does not clear existing emulator data or send email.

## Launch requirements and remaining judgment

BP launch copy states October 13, 2026 for cohorts, late September for open houses to use 469 Franklin, and October 6 for details to registrants. Exact open-house times and actual group/session assignments still need host decisions. The October 6 send is not scheduled by this implementation. The application is deployed. Production group setup, invitation delivery and email operations remain separate launch actions.

The intake-to-invitation flow deliberately lets hosts assign people to separate groups; automatic matching and mandatory cohort templates are not implemented. Public session registration currently links to the host’s chosen destination; group membership and session registration are not silently treated as the same action.

The higher-upside direction is evidence of useful work: a participant-controlled trail of what changed, what help was useful, and what they chose to publish. That could improve discovery, host learning and voluntary recruiting later. It requires explicit participant-facing controls and a separate public evidence model; private discussions are not that dataset.

The September 10 copy follow-up clarifies that October 13 is the first start date. The Map introduction and both signup pages invite people to register for updates about groups on other days as dates are confirmed. Six existing signup-form tests passed; deployed copy was checked on both signup routes and the mobile Map introduction.
