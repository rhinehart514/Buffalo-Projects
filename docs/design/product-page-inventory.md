# Pages around the map

Working design inventory, September 6, 2026. Grounded in the current `apps/web/app` route tree and existing components. This organizes design work; it does not establish deployment or adopt new product behavior.

The existing map remains the discovery experience. The work around it is to make the pages people open, return to, and manage feel like the same product.

The ordered, state-by-state audit queue is [release-audit-order.md](release-audit-order.md).

## Product map

```mermaid
flowchart TD
  M[Map: browse, search, filter, save]
  M --> J[Job detail]
  M --> E[Event detail]
  M --> O[Organizations: directory and detail]
  M --> S[Spaces: directory and detail]
  J --> X[Employer application site]
  E --> Y[Organizer registration site]
  O --- S
  O --- J
  O --- E
  S --- E
  S --> Z[Operator website and participation]
  C[Cohort summary and working-room interest]
  W[Your work: private Projects]
  W --> P[Public profile and shared Project]
  A[Account and invitations] --> W
  A --> G[Manage organizations, spaces, cohorts]
  G -. authorized publication .-> O
  G -. authorized publication .-> S
  G -. authorized publication .-> C
```

Lines describe existing page relationships or source-owned destinations, not automatic participation. Your work is shown separately because an end-to-end connection between map saves, personal Projects, and intention-based assistance is not established by this inventory.

## Page and layout inventory

| Area | Existing routes | What the page needs to make clear | Layout and components to design together |
| --- | --- | --- | --- |
| Map | `/`, `/jobs`, `/events` | What is available, where it is, and what is selected | Existing map, search, layer selection, results, inspector, saved state, Explore menu |
| Organization directory | `/organizations` | Which organization to open | Directory heading, search, result count, linked rows, no-results recovery |
| Organization detail | `/organizations/[slug]` | Who it is, its public information, related activity and spaces | Identity header, description, website links, connected lists, source/correction information |
| Space directory | `/spaces` | Which place to explore | Directory heading, place rows, location/operator metadata, truthful empty state |
| Space detail | `/spaces/[slug]`, `/spaces/469-franklin` | What is offered, access conditions, operator, and next action | Place header, capabilities, access/availability facts, related events, operator links; explicit planning state for 469 |
| Job detail | `/jobs/[jobId]` | The opening, terms, source, and application destination | Detail header, source imagery when present, facts, application action, related organization |
| Event detail | `/events/[eventId]` | What, when, where, and how to participate | Detail header, date/time, venue, organizer, source registration action |
| Job collections | `/jobs/employer/[employer]`, `/jobs/location/[location]`, `/jobs/sector/[sector]` | Openings within one meaningful group | Collection heading, context, result list, route back to map |
| Working-room interest | `/open-cohort` | The actual offer and what registering interest means | Reading layout, current status, interest form, validation and confirmation |
| Cohort summary | `/cohorts/[slug]` | What a group deliberately shares publicly | Summary header, purpose, published information; no private roster or meeting links |
| Your work | `/app`, `/app/projects/new`, `/app/[projectId]` | What the person is working on and how to continue | Project list, creation form, project workspace, editing and save feedback |
| Your profile | `/app/profile` | Personal details, private preview, and owner-controlled sharing | Dedicated profile editor; explicit setup for accounts without a profile; no People directory |
| Public work | `/b/[handle]`, `/b/[handle]/[project]`, `/app/profile-preview` | The person and work they chose to share | Profile header, public project presentation, preview fidelity |
| Management home | `/manage`, `/manage/cohorts` | What the person can access or operate | Resource list, access/status cues, clear continuation, no-access state |
| Resource editing | `/manage/organizations/[id]`, `/manage/spaces/[spaceId]`, `/manage/cohorts/[cohortId]` | What can change, what is private, and what is public | Editor header, section navigation, fields, private save, public preview, publication feedback, permission states |
| Access and invitations | `/invite/[token]`, `/manage/cohorts/[cohortId]/invitations/[invitationId]`, Organization claim routes | Who is requesting or granting access, to what, and on which terms | Focused form, invitation summary, accept/decline or request action, expired/revoked state |
| Corrections | `/organizations/[slug]/corrections` | What needs correcting and what happens after submission | Contextual form, validation, receipt |
| Account | `/signin`, `/signup`, `/join`, `/linkedin-complete`, `/app/settings` | How to enter, recover, or change the account | Auth form, return destination, settings sections, privacy and account controls |
| Supporting content | `/about`, four `/guides/*` pages, `/methodology/jobs-and-events`, `/reports/buffalo-jobs-august-2026`, `/legal/privacy`, `/legal/terms`, `/developers` | The specific information the reader came for | Reading layout, hierarchy, inline links, tables/code where needed, shared navigation/footer |
| Specialist flows | `/vouch/[token]`, `/cli/login`, `/admin` | Complete a specific trust, authorization, or operator task | Focused forms and operational layouts; separate audit coverage |

`/field` redirects to `/`; it does not need a separate design. Saved items are a map state, not a separate page in the inspected route tree. Design labs are internal studies and do not belong in product navigation.

## Shared design work

Use the existing UI primitives and owned page layouts as the starting point.

1. **Navigation:** map frame, public navigation, private navigation, breadcrumbs/back links, footer. Each should preserve orientation when moving between map and page.
2. **Directories and collections:** heading, search/filter area, count, rows, supporting metadata, empty/loading/error states. Organization and Space rows need different facts but compatible spacing and interaction.
3. **Details:** title, description, source-owned imagery, facts, one appropriate primary action, related content, source context. Jobs, Events, Spaces, and Organizations keep their distinct information.
4. **Forms and editors:** labels, input/select/textarea, validation, section spacing, save state, preview, explicit consequential action. Account forms and operator editing share controls, not necessarily a layout.
5. **Personal work:** project navigation, creation, editing, public preview, and return state. Keep this separate from adding an unimplemented intention/matching workflow.
6. **Reading:** title, introduction, prose width, section rhythm, lists, tables, links, footer.

Existing foundations include `Button`, `Field`, `Input`, `Select`, `Textarea`, `Dialog`, `Popover`, `EmptyState`, `Skeleton`, `PageShell`, `PageHeader`, and public detail components. Inventory their rendered states before adding equivalents.

## What can consolidate

- One public navigation treatment across directories, details, and reading pages; the map retains its own spatial controls.
- One directory/search grammar, with domain-specific rows.
- Shared job/event detail composition, with domain-specific facts and actions.
- Shared operator editing conventions across Organization, Space, and Cohort.
- Shared public/preview rendering wherever the same published content is being reviewed.
- Shared reading and focused-form layouts for supporting routes.

This is layout/component consolidation. It does not merge Organization and Space, remove Jobs or Events, or treat every destination as a new primary navigation item.

## Page review sheet

For each route family, record: current screenshot; chosen layout; reused components; needed component states; desktop and narrow render; keyboard/focus order; reduced-motion behavior; consequential loading, empty, error, success and permission states; and the working next action/return path.

Review the complete family set above. The map supplies the visual reference; it is not replaced by a new landing-page proposal.
