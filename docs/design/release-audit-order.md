# Release UX and UI audit order

September 6, 2026. This is the audit queue, not a completed audit or deployment receipt. It covers the current route tree and human-facing states outside page files. Personal profiles and sharing are in scope; a People directory is not.

Start with shared components, then follow discovery into personal use and organization operations. Review each complete journey before moving on. Fix a shared defect at its owner and recheck affected pages instead of repeating the same local patch.

## Ordered queue

Every row is pending a complete audit. Previous focused tests and screenshots are useful evidence, not blanket approval of a family.

| Order | Audit | Routes and surfaces | What must be resolved |
| --- | --- | --- | --- |
| 1 | Shared foundation and navigation | Map frame; public, authentication, workspace and management layouts; public footer; Explore and You menus; shared fields, buttons, dialogs, popovers, toasts and skeletons | Typography, spacing, color, density, readable contrast, icon meaning, touch targets, focus, overflow and scrolling. Keep orientation across shells. Check whether a region can be removed or combined before styling it. |
| 2 | Discovery on the Map | `/`, `/jobs`, `/events`; search, filters, layers, result list, map markers, inspector, Saved and Explore menu | First visit, finding something, selecting it, saving it and returning. URL/back-button continuity; mobile map/list relationship; unavailable WebGL, missing geography and failed interpretation. Accountless use must remain complete. |
| 3 | Job and Event details and collections | `/jobs/[jobId]`, `/events/[eventId]`, `/jobs/employer/[employer]`, `/jobs/location/[location]`, `/jobs/sector/[sector]` | Legible facts, dates and locations; source authority; missing information or images; past/removed records; clear application/registration destination; return to the same discovery context. |
| 4 | Public Organizations and Spaces | `/organizations`, `/organizations/[slug]`, `/spaces`, `/spaces/[slug]`, `/spaces/469-franklin` | Directory search and empty states, identity, operator, access and availability, related records and next action. Distinguish planning from available services. Review sparse and long records, disputed identity and unpublished records. |
| 5 | Account entry and recovery | `/signin`, `/signup`, `/join`, `/linkedin-complete`; password reset and email verification | New personal account, existing account and organization-only account. Preserve intended destination, explain why verification is needed, recover from failed credentials/provider callbacks, handle duplicate accounts and expired sessions. Check both `/signup` behaviors and token-bearing `/join`. |
| 6 | Personal profiles | `/app/profile`, `/app/profile-preview`, `/b/[handle]`; profile setup and owner toolbar | Name, handle, photo, introduction, skills, save feedback, preview fidelity, copy/open link and private/link/public controls. Compare owner and anonymous views. Verify link replacement and withdrawal, long content, missing photo, upload failure and empty profiles. No Project required; no People directory. |
| 7 | Private Projects | `/app`, `/app/projects/new`, `/app/[projectId]`; New Project modal, editor and record controls | Empty home, first Project, creation choices, editing, attachments, work updates, save/retry, unsaved navigation, switching Projects and deletion. Audit whether the page makes the next useful action obvious without exposing implementation language. |
| 8 | Shared Projects and collaboration | `/b/[handle]/[project]`, `/invite/[token]`; Project publication, preview and collaborator controls; token-invitation entry through `/join` | Owner/co-owner/collaborator/visitor views, explicit sharing and revocation, public versus private content, accept/decline, wrong account, expired/revoked/already-used invitations and return into the right Project. A shared Profile must not publish private work. |
| 9 | Account settings and connections | `/app/settings`: Account, Profile compatibility, Connections, Danger zone; avatar upload and deletion dialog | Separate profile editing from account security; email/password changes and reauthentication; GitHub, Linear, calendar, RSS and webhook/API-key controls actually present. Check connection failure, stale status, revocation, secret display/copy, deletion restrictions and retry. |
| 10 | Organization access and management | `/manage`, `/organizations/[slug]/claim`, `/organizations/[slug]/corrections`, `/manage/organizations/[id]`; admin Stewardship review | Person understands what they can manage, what a claim/correction submission does, and what remains pending. Follow claim → reviewer decision → requester state. Review scoped roles, private saves, source-owned versus authored facts, preview, publication, withdrawal and revision conflicts. |
| 11 | Space operations | `/manage/spaces/[spaceId]`; operator controls, access/capability sections, participation and embed settings | Draft → preview → publish → update → withdraw. Review empty/incomplete access or availability, required operator consent, use-request states actually implemented, role restrictions and loss of permission during editing. Public preview must match the published page. |
| 12 | Working-room interest and Cohorts | `/open-cohort`, `/cohorts/[slug]`, `/manage/cohorts`, `/manage/cohorts/[cohortId]`, `/manage/cohorts/[cohortId]/invitations/[invitationId]`; interest confirmation and unsubscribe | Distinguish interest, invitation, membership and attendance. Review form → confirmation → receipt → unsubscribe, duplicate interest, unpublished summaries, private rosters/meeting links, member roles and invitation expiry/revocation. Do not imply a confirmed Session or operational capability from planning data. |
| 13 | Reading and supporting content | `/about`; `/guides/buffalo-jobs`, `/guides/learn-ai-buffalo`, `/guides/ai-events-buffalo`, `/guides/wny-ai-resources`; `/reports/buffalo-jobs-august-2026`; `/methodology/jobs-and-events`; `/legal/privacy`, `/legal/terms` | Reading hierarchy, prose/table widths, mobile tables, links, dates, source attribution and useful continuation. Identify stale or conflicting public claims and unnecessary repeated sections. Audit each page's real content after approving the shared reading layout. |
| 14 | Admin and specialist trust flows | `/admin`: Cohort, Users, Access, Stewardship, Vouches and Logs; `/vouch/[token]` | Find the relevant record, understand authority, perform only the intended action and see its result. Check no-admin, limited access, confirmations, suspension/deletion, failures, stale data, revocation and witnessed-evidence wording. An API existing does not prove an operator has a usable interface. |
| 15 | Embeds, developer handoffs and off-site presentation | `/developers`, `/cli/login`; `/embed/organizations/[id]`, `/embed/spaces/[id]`, `/embed/cohorts/[id]` and embed client; MCP App profile card; email templates and provider emails; Profile/Project social previews; install metadata | Embedded layout at real host widths, allowed/disallowed origins, consent withdrawal, link targets, resizing and unavailable content. Verify browser-to-CLI authorization and rejection states; render human-facing adapter output. Inspect email subject/body, confirmation/reset/unsubscribe destinations, social-preview privacy and installed-app launch behavior. Preview messages locally; do not send external mail or authorize real integrations to perform this audit. |
| 16 | Global recovery, compatibility and release sweep | Root/group loading, error, global-error and not-found boundaries; consent UI; middleware redirects including `/field`; legacy URLs; six `/design/*` study pages | Recover from network/server failures without losing work or trapping navigation. Check sign-out, expired sessions, browser back/forward, refresh, stale assets and broken deep links. Confirm studies are appropriately isolated and do not become product navigation. Re-run complete public, personal and operator journeys after fixes, then inspect the actual deployed release separately. |

## Required checks within every row

These are part of each audit, not a later accessibility or error-state phase.

- **Purpose and composition:** what someone understands first, their primary action, what can be removed or combined, copy clarity, hierarchy and visual coherence with the Map and surrounding product.
- **Real content:** empty, minimal, typical, long and mixed-quality records. Use explicit fictional local fixtures where needed; do not invent public activity to improve a screenshot.
- **Interaction:** mouse, touch, keyboard, focus return, escape/dismissal, back/forward, refresh, deep links and state persistence. Check disabled, pending and repeated actions.
- **States:** loading, empty, success, validation error, server/network failure, retry, unavailable/deleted content and permission changes. Mark a state not applicable only with a reason.
- **Authority:** anonymous, signed-in without a profile, profile owner, relevant resource roles and unauthorized visitor. Test publication, token sharing and revocation from a separate anonymous browser.
- **Responsive and accessibility:** desktop, tablet and narrow mobile; the smallest supported width, browser zoom, reduced motion, long text, image alternatives, semantic headings/landmarks and visible focus. Check scrolling inside editors and previews, not just document overflow.
- **Completion:** the action succeeds, its persisted result is visible after reload, the person understands the outcome and can continue or return. Distinguish a source-site handoff from an action completed by Buffalo Projects.

## How to record results

For each item, retain the route/fixture, actor, viewport, relevant state, screenshot or short interaction recording, exact finding, shared component owner, severity, fix and verification. Track **not reviewed**, **reviewed with findings**, **fixed awaiting verification**, or **verified**. Keep visual judgment separate from functional and accessibility results.

Privacy leaks, unauthorized actions, lost work, broken entry or publication paths, and inaccessible essential controls block release immediately. Broken navigation, misleading status and unusable mobile layouts follow. Composition and copy issues still need a decision; a passing build does not close them.

Existing receipts are in [page-polish-verification.md](page-polish-verification.md). They establish focused coverage of several families. They do not close any row's full audit automatically.

## Coverage boundary

The inspected route tree contains 56 `page.tsx` files: 49 non-study page entries, six design-study pages and the `/field` redirect. Dynamic routes represent families with multiple content and permission states, not one screenshot. All 56 are assigned below. The queue also includes HTML handlers, overlays, emails, social images and adapter views that a page-file count misses.

JSON APIs, ingestion jobs and other infrastructure do not need visual audits by themselves. Their user-visible errors, authorization outcomes and representations belong to the journeys above; backend correctness has its own tests. This queue does not authorize publication, production data changes, external mail or new product features.

### Page-file assignment

| Order | Route | Source |
| --- | --- | --- |
| 2 | `/` | [page.tsx](../../apps/web/app/(map)/page.tsx) |
| 2 | `/events` | [page.tsx](../../apps/web/app/(map)/events/page.tsx) |
| 2 | `/jobs` | [page.tsx](../../apps/web/app/(map)/jobs/page.tsx) |
| 3 | `/events/[eventId]` | [page.tsx](../../apps/web/app/(utilities)/events/[eventId]/page.tsx) |
| 3 | `/jobs/[jobId]` | [page.tsx](../../apps/web/app/(utilities)/jobs/[jobId]/page.tsx) |
| 3 | `/jobs/employer/[employer]` | [page.tsx](../../apps/web/app/(utilities)/jobs/employer/[employer]/page.tsx) |
| 3 | `/jobs/location/[location]` | [page.tsx](../../apps/web/app/(utilities)/jobs/location/[location]/page.tsx) |
| 3 | `/jobs/sector/[sector]` | [page.tsx](../../apps/web/app/(utilities)/jobs/sector/[sector]/page.tsx) |
| 4 | `/organizations` | [page.tsx](../../apps/web/app/(public)/organizations/page.tsx) |
| 4 | `/organizations/[slug]` | [page.tsx](../../apps/web/app/(public)/organizations/[slug]/page.tsx) |
| 4 | `/spaces` | [page.tsx](../../apps/web/app/(public)/spaces/page.tsx) |
| 4 | `/spaces/469-franklin` | [page.tsx](../../apps/web/app/(public)/spaces/469-franklin/page.tsx) |
| 4 | `/spaces/[slug]` | [page.tsx](../../apps/web/app/(public)/spaces/[slug]/page.tsx) |
| 5 | `/join` | [page.tsx](../../apps/web/app/(auth)/join/page.tsx) |
| 5 | `/linkedin-complete` | [page.tsx](../../apps/web/app/(auth)/linkedin-complete/page.tsx) |
| 5 | `/signin` | [page.tsx](../../apps/web/app/(auth)/signin/page.tsx) |
| 5 | `/signup` | [page.tsx](../../apps/web/app/(auth)/signup/page.tsx) |
| 6 | `/app/profile` | [page.tsx](../../apps/web/app/(authenticated)/app/profile/page.tsx) |
| 6 | `/app/profile-preview` | [page.tsx](../../apps/web/app/(authenticated)/app/profile-preview/page.tsx) |
| 6 | `/b/[handle]` | [page.tsx](../../apps/web/app/(public)/b/[handle]/page.tsx) |
| 7 | `/app` | [page.tsx](../../apps/web/app/(authenticated)/app/page.tsx) |
| 7 | `/app/[projectId]` | [page.tsx](../../apps/web/app/(authenticated)/app/[projectId]/page.tsx) |
| 7 | `/app/projects/new` | [page.tsx](../../apps/web/app/(authenticated)/app/projects/new/page.tsx) |
| 8 | `/b/[handle]/[project]` | [page.tsx](../../apps/web/app/(public)/b/[handle]/[project]/page.tsx) |
| 8 | `/invite/[token]` | [page.tsx](../../apps/web/app/(public)/invite/[token]/page.tsx) |
| 9 | `/app/settings` | [page.tsx](../../apps/web/app/(authenticated)/app/settings/page.tsx) |
| 10 | `/manage` | [page.tsx](../../apps/web/app/(authenticated)/manage/page.tsx) |
| 10 | `/manage/organizations/[id]` | [page.tsx](../../apps/web/app/(authenticated)/manage/organizations/[id]/page.tsx) |
| 10 | `/organizations/[slug]/claim` | [page.tsx](../../apps/web/app/(public)/organizations/[slug]/claim/page.tsx) |
| 10 | `/organizations/[slug]/corrections` | [page.tsx](../../apps/web/app/(public)/organizations/[slug]/corrections/page.tsx) |
| 11 | `/manage/spaces/[spaceId]` | [page.tsx](../../apps/web/app/(authenticated)/manage/spaces/[spaceId]/page.tsx) |
| 12 | `/cohorts/[slug]` | [page.tsx](../../apps/web/app/(public)/cohorts/[slug]/page.tsx) |
| 12 | `/manage/cohorts` | [page.tsx](../../apps/web/app/(authenticated)/manage/cohorts/page.tsx) |
| 12 | `/manage/cohorts/[cohortId]` | [page.tsx](../../apps/web/app/(authenticated)/manage/cohorts/[cohortId]/page.tsx) |
| 12 | `/manage/cohorts/[cohortId]/invitations/[invitationId]` | [page.tsx](../../apps/web/app/(authenticated)/manage/cohorts/[cohortId]/invitations/[invitationId]/page.tsx) |
| 12 | `/open-cohort` | [page.tsx](../../apps/web/app/(public)/open-cohort/page.tsx) |
| 13 | `/about` | [page.tsx](../../apps/web/app/(public)/about/page.tsx) |
| 13 | `/guides/ai-events-buffalo` | [page.tsx](../../apps/web/app/(public)/guides/ai-events-buffalo/page.tsx) |
| 13 | `/guides/buffalo-jobs` | [page.tsx](../../apps/web/app/(public)/guides/buffalo-jobs/page.tsx) |
| 13 | `/guides/learn-ai-buffalo` | [page.tsx](../../apps/web/app/(public)/guides/learn-ai-buffalo/page.tsx) |
| 13 | `/guides/wny-ai-resources` | [page.tsx](../../apps/web/app/(public)/guides/wny-ai-resources/page.tsx) |
| 13 | `/legal/privacy` | [page.tsx](../../apps/web/app/(public)/legal/privacy/page.tsx) |
| 13 | `/legal/terms` | [page.tsx](../../apps/web/app/(public)/legal/terms/page.tsx) |
| 13 | `/methodology/jobs-and-events` | [page.tsx](../../apps/web/app/(public)/methodology/jobs-and-events/page.tsx) |
| 13 | `/reports/buffalo-jobs-august-2026` | [page.tsx](../../apps/web/app/(public)/reports/buffalo-jobs-august-2026/page.tsx) |
| 14 | `/admin` | [page.tsx](../../apps/web/app/(authenticated)/admin/page.tsx) |
| 14 | `/vouch/[token]` | [page.tsx](../../apps/web/app/(public)/vouch/[token]/page.tsx) |
| 15 | `/cli/login` | [page.tsx](../../apps/web/app/cli/login/page.tsx) |
| 15 | `/developers` | [page.tsx](../../apps/web/app/(public)/developers/page.tsx) |
| 16 | `/design/frontier-lab` | [page.tsx](../../apps/web/app/(public)/design/frontier-lab/page.tsx) |
| 16 | `/design/layout-lab` | [page.tsx](../../apps/web/app/(public)/design/layout-lab/page.tsx) |
| 16 | `/design/layout-lab/city-field` | [page.tsx](../../apps/web/app/(public)/design/layout-lab/city-field/page.tsx) |
| 16 | `/design/layout-lab/living-score` | [page.tsx](../../apps/web/app/(public)/design/layout-lab/living-score/page.tsx) |
| 16 | `/design/layout-lab/object-theater` | [page.tsx](../../apps/web/app/(public)/design/layout-lab/object-theater/page.tsx) |
| 16 | `/design/network-launch` | [page.tsx](../../apps/web/app/(public)/design/network-launch/page.tsx) |
| 16 | `/field` | [page.tsx](../../apps/web/app/(map)/field/page.tsx) |
