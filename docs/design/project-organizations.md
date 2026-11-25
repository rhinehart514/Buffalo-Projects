# Projects and Organizations

Status: built on branch `feat/project-organizations` (October 7, 2026), not merged or deployed. Widened on November 24, 2026 on `participation-foundation`: the other side can be a person, there is a fifth role (contributor), and every role can finish through the site. Where this page says Organization for the other side, read person or Organization. Glossary: [`apps/web/src/projectEngagements/CONTEXT.md`](../../apps/web/src/projectEngagements/CONTEXT.md).

## Why

Projects and Organizations were separate systems. Nothing in Projects, WorkEntries, Asks, Exhibits, weekly outputs or build cycles referred to an Organization. An Organization's `project` Offering could only link out to a URL: a builder who volunteered left no record, and nobody could say "this was built for us."

A Buffalo Projects profile is worth having when someone with something the holder wants looks at it. An organization account is worth having when it gets real work done and finds people who can do it. Each **project engagement** gives both sides a dated line backed by the other side's consent: "Built for Broadway Business Hub" on the builder's Project, and the same Project credited on the Organization's page.

The Requester role is the main reason the Projects side exists: it pushes people to build. An organization's brief supplies a real problem, a deadline and someone waiting for the result.

## What it does

One record says what one Organization is to one Project:

| Role      | Organization's wording | Public credit wording | Credited when                           |
| --------- | ---------------------- | --------------------- | --------------------------------------- |
| Requester | We asked for this      | Built for             | The Organization accepts delivered work |
| Host      | We supported this      | Supported by          | Confirmed by the other side             |
| User      | We use this            | Used by               | Confirmed by the other side             |
| Attester  | We confirm this        | Confirmed by          | Confirmed by the other side             |

```mermaid
stateDiagram-v2
    [*] --> proposed: one side proposes
    proposed --> active: other side confirms
    proposed --> declined: other side declines
    proposed --> withdrawn: proposer withdraws
    active --> delivered: builder delivers (Requester only)
    delivered --> active: Organization asks for changes (note required)
    delivered --> accepted: Organization accepts
    active --> ended: either side ends
    declined --> proposed: propose again
    withdrawn --> proposed: propose again
    ended --> proposed: propose again
```

Accepted work is final. Either side can still hide its public credit.

## Flows

**A builder takes on a brief.**

1. An Organization steward publishes a `project` Offering. The public Organization page shows "Take this on with a Buffalo Projects project."
2. The link opens `/app/connect/{organization}?offering={id}`. The builder picks a Project or starts one titled from the brief, adds a note and chooses whether to allow public credit.
3. The Organization's **Projects** tab lists the proposal under "Needs your decision." The steward confirms or declines.
4. Both sides post updates. The builder delivers with a note and a link. The Organization accepts the work or sends it back with a note.
5. Once accepted, and if both sides opted in, "Built for {Organization}" appears on the Project page and the Project appears on the Organization page.

**An Organization recognizes existing work.** A steward pastes a public project link (`/b/{handle}/{project}`) into **Connect a project** and chooses User, Host or Attester. The builder confirms or declines from the Project workspace.

**A builder asks for recognition.** "Connect your project" on a stewarded Organization's page lets a builder ask it to confirm a Host, User or Attester role.

## Authority

- **The Project's owners:** acting and reading need Project edit authority (owner or co-owner). Collaborators can neither read nor act.
- **The other side:** a person acts for themself while their account is active and they hold no owner or co-owner grant on that Project. An Organization is acted for by its grant holders (ADR 0005, 0006), with a verified email to write. `projectEngagements/authority.ts` replaces the Organization-only check.
- **Person parties:** a person proposes from a public Project's open, approved ask, or the owner names them by handle. Either way the other side confirms. A person's brief is their own published need ask; an Organization's is a published project Offering.
- **Organization side:** acting needs the `publish` operation, which owners and stewards hold, plus a verified email. Listing needs `read`.
- **Who can reach whom:**
  - Builders can only propose to public, stewarded Organizations, so a person can answer.
  - Organizations can only reach public Projects, found from their link.
  - Briefs must be published, open `project` Offerings that are not past their deadline. The brief is copied into the record as it was published.
- **Visibility:**
  - Engagement contents (the Project title, notes, updates and delivery) are visible only to the people acting for each side.
  - Nothing exposes WorkEntries, a private Project's content or an Organization's private records.
  - Every public read rechecks both sides' current visibility.
- **Storage:** records live in the top-level `projectEngagements` collection. The deny-all Firestore rules cover it, and access is through server routes only.

## Modules and routes

- **Domain:** `apps/web/src/projectEngagements/`, with `contracts.ts`, a pure state machine in `core.ts`, and Firestore transactions in `service.ts`.
- **Builder API:** `GET`/`POST /api/building/engagements`. `GET` with `ownerId` and `projectId` lists one Project's engagements.
- **Organization API:** `GET`/`POST /api/organizations/[id]/engagements` (ADR 0007): the Organization page's team lists engagements and sends any command in `organizationEngagementCommandSchema` (propose by project link, confirm, decline, withdraw, accept, ask for changes, update, end, take a credit back). Every call goes through `executeOrganizationEngagement` and its grant check. The old `/api/manage/organizations/[id]/engagements` was deleted with `/manage` on November 15, 2026 (ADR 0006).
- **Builder API:** also `GET ?as=party` for what names the signed-in builder, and the commands `propose_from_ask`, `accept` and `request_changes`. A session is required; agent keys cannot write engagements.
- **Screens:**
  - Builder: the Organizations panel in the Project workspace, and `/app/connect/[organization]`.
  - Organization: on its own public page, for grant holders only (`profile/OrganizationCredits.tsx`): "N builders say they worked with you" with Decline and Confirm, and Confirmed credits with Take back.
  - Public: credits on Organization and Project pages, each signed twice ("Said by <builder> · Confirmed by <Organization> · date"). On a builder's own page its owner also sees "Waiting for <Organization>" and can withdraw or take back (`profile/public/components/OwnCredits.tsx`); nobody else sees a credit before both sides signed it.

## Not built yet

- Notifications. Neither side is emailed when the other acts; each sees the change on its next visit.
- Sharing the Project model (goals, parts, next moves) with a Requester.
- Engagement writes through any MCP. Acting toward another party waits for `/network-mcp` OAuth. Reads of confirmed credits are public (`list_project_credits`, `list_builder_credits`); an owner's private proposals are not yet read through the builder MCP.
- Payment, stipends and contracts. Engagements record agreement about work, not money.
- Buffalo Projects' own Organization posting briefs. That is a production data step that needs owner authorization.

## Verification

Recorded in the PR for this branch: domain, route and component tests; typecheck; lint; anti-slop; and a local emulator and browser journey where available.

## Profile JSON

`/b/[handle]/json` keeps `organizationCredits` and `trustGraph.creditedByOrganization` exactly as before; the role enum gains `contributor`. Beside them, additively:

- `personCredits[]`: credits from other people on this builder's projects. `{ id, role, label, trust: "confirmed_by_person" | "accepted_by_person", person: { name, url }, project: { title, pageUrl }, creditedAt }`.
- `creditsOnOthersProjects[]`: what this builder is credited for on other builders' projects. `{ id, role, label, trust: "confirmed_by_project_builder", projectBuilder, project, creditedAt }`, with the label worded from this builder's side ("Helped make").
- `trustGraph.creditedByPerson` and `trustGraph.creditedOnOthersProjects`: counts of those lists.

Every line is signed by both sides and rechecked on each read. `/api/organizations/[id]` keeps its `organizationCredits` shape.
