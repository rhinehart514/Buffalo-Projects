# Organization, Space, and Cohort network build specification

**Status:** Approved specification; initial implementation is in progress.

**Decision owner:** Jacob

**Architecture owner:** [ADR 0010](../adr/0010-build-sovereign-organizations-spaces-and-cohorts.md)
**Last audited:** 2026-09-02

**Targeted documentation reconciliation:** 2026-09-05. Claim intake, review,
management identity, authorized embed settings, and route responsibilities were checked against current
source. This does not revalidate the full specification or its release gates.

### Implementation boundary

The current worktree has the first versioned Organization, Space, and Cohort
contracts, pure policies, server repositories, projections, public reads, and
management route seams. It also has the account-only management identity path,
the public read-only network MCP additions, dedicated embed responses, and the
network migration dry-run. Organization claim intake and status, the admin
review API, transactional steward grants, and authored-fact preview and
publication are also implemented. Those artifacts prove local capability and focused
contract behavior only. They do not prove a production deployment, a verified
Organization steward, an operator-approved or active Space, a public Cohort,
a production embed configuration, a configured OAuth provider, self-hosted exit,
or outside adoption.

The build remains gated on the named Vercel best-practices review. That skill
was unavailable during this audit; Context7 findings recorded below are not a
substitute for the review.

## 1. Outcome

Build open technology through which Buffalo's Organizations can maintain and
distribute authoritative public information, operate Spaces, and convene or
support portable Cohorts while Buffalo Projects compiles the source-backed
Map, Jobs, Events, and related public Intelligence into a useful independent
network.

The first end-to-end proof is intentionally continuity-led:

1. Buffalo Projects already knows an Organization from current public Sources,
   and a person can inspect that result without registration.
2. People who choose to continue together can form a private Cohort without a
   Builder profile, Project declaration, application, or inferred membership.
3. The Cohort can remain virtual while its participants choose a next gathering
   and share only the minimum context needed for a Space request.
4. A Space operator can accept, change, decline, or withdraw a request without
   Buffalo Projects promising access, schedule, capacity, equipment, safety, or
   participation.
5. An authorized Organization can correct its own fields, connect a Source,
   and reuse the same source-attributed public result through an embed.
6. Owners can export their authored records and permitted private context or
   move to a compatible self-hosted installation.

This proves maintained distribution and independent operation. It does not by
itself prove adoption, improved organizational Capacity, a functioning Cohort,
Space usefulness, revenue, or regional Advantage.

## 2. Non-negotiable product rules

1. **Begin with a result, not registration.** A person first sees what Buffalo
   Projects already knows about an Organization, Space, Event, or Job.
2. **Only people and approved systems authenticate.** There is no shared
   Organization login and no required public profile.
3. **Authority is resource-specific.** Organization stewardship does not imply
   Space management, Cohort access, source ownership, or Buffalo Projects
   administration.
4. **Source observations and owner-authored information remain distinguishable.**
   A claimant cannot rewrite independent source history.
5. **Jobs and Events retain their domain semantics.** No universal activity,
   opportunity, program, or listing object is introduced.
6. **Places and Spaces remain different.** A location becomes a Space only
   through operator authority. An Organization never receives a fictional
   headquarters pin merely to render on the Map.
7. **Cohorts emerge through intentional continuation.** An interest form,
   Event attendance, email address, or algorithmic match does not silently
   create membership.
8. **Cohorts are private by default.** Purpose, roster, meeting links, notes,
   work, and relationships publish only through separate explicit choices.
9. **Space operators retain operational control.** Buffalo Projects cannot
   promise access, schedule, capacity, equipment, safety, or acceptance for an
   independently operated Space.
10. **Open source includes exit.** The schema, server behavior, permissions,
    export, import, embeds, and MCP contracts must be usable without Buffalo
    Projects hosting.
11. **Hosted network admission is separate.** Running compatible software does
    not automatically publish into Buffalo Projects or earn preferred Map,
    Jobs, or Events treatment.
12. **Individuals remain free.** Organization payment cannot buy participant
    data, private Cohort context, hidden ranking, or authority over another
    owner.

### 2.1 Actor outcomes

| Actor                    | First useful result                                                                                                        | Reason to return                                                                         | What Buffalo Projects must not require or take                                                                     |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Person exploring Buffalo | Understand a real Organization and its current Jobs, Events, Spaces, or public participation routes.                       | A source changes, a useful opening appears, or a relationship they chose continues.      | Account, public profile, inferred membership, or private work.                                                     |
| Organization steward     | Find the existing source-backed Organization, correct an owned fact once, and reuse the result on the Organization's site. | Connected Sources, public activity, and Space or Cohort operations need attention.       | Reconstructing an empty profile, surrendering canonical identity, or accepting Buffalo Projects as decision owner. |
| Space manager            | Publish current access and availability and receive a minimally sufficient Cohort request.                                 | A request, schedule, capability, or operating condition changes.                         | Buffalo Projects deciding access, importing attendee dossiers, or controlling unrelated Events.                    |
| Cohort convener          | Give a group a private place to continue and request physical space when useful.                                           | The next gathering, decision, shared responsibility, or chosen change arrives.           | Builder handles, Project declarations, applications, or transfer of participant relationships.                     |
| Cohort participant       | Join deliberately, see only the information needed to participate, and leave cleanly.                                      | The group has something worth continuing.                                                | Public identity, marketing consent, ambient recording, or loss of owned work.                                      |
| Buffalo Projects         | Improve maintained local identity, source quality, reusable Capability, and direct public usefulness.                      | Real corrections, repeated operation, outside composition, and changed local conditions. | Ownership of Organizations, audiences, private Cohorts, source decisions, or operator authority.                   |

### 2.2 Organization value and economics

The Organization promise is **maintain once, operate independently, and use
the result wherever people already look**. Buffalo Projects should remove
duplicate publication and coordination work across an Organization's site,
the Map, Jobs, Events, Spaces, Cohorts, feeds, embeds, and agents.

An Organization may be a Source, public subject, contributor, user, customer,
distributor, partner, and competitor on different surfaces at the same time.
No account-wide relationship label should replace those exact relationships.

Organization payment may support managed hosting, integrations, source
maintenance, custom-domain embeds, reliability, installation, migration,
support, or bounded operational Capability. Payment cannot purchase preferred
public treatment or information the Organization does not legitimately own.
Pricing and packaging remain outside this build until one Organization repeats
a valued operation and Buffalo Projects measures its delivery and support cost.

## 3. Current-system audit

### 3.1 Reusable foundations

| Area                       | Current evidence                                                                                                                                                                                                                                                           | Decision                                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Public identity            | `apps/web/src/publicData/identity.ts` provides stable reviewed Organization, Place, and Source IDs with source-scoped provisional fallback.                                                                                                                                | Extend rather than replace. Add canonical reconciliation and persisted identity history.                                      |
| Organization aggregation   | `apps/web/src/organizations/jobOrganizations.ts` retains 110 job-derived Organizations, including 54 with current openings in the audited snapshot. The new read bridge compiles source-backed Organization pages and API responses without writing those candidates back. | Use the derived catalog as migration input and a read source; use `organizationsV2` only for reviewed, writable aggregates.   |
| Map Organization rendering | `apps/web/src/map/publicMap.ts` already collapses Jobs by Organization and supports several evidenced placements without inventing one headquarters point. Map selection now has an Organization detail path.                                                              | Preserve multi-placement behavior and complete parity; do not force a new geographic Organization pin.                        |
| Jobs and Events            | Independent acquisition, lifecycle, publication, source, and action boundaries already exist.                                                                                                                                                                              | Keep each vertical authoritative. Project related records into Organization views.                                            |
| Shared module contracts    | `packages/module-contracts`, `packages/projection-contracts`, `packages/capability-runtime`, and `packages/surface-runtime` enforce dependency and composition direction. The worktree now contains Organization, Space, and Cohort module contracts and manifests.        | Keep the modules behind these contracts and finish composition registration and parity checks. Do not bypass them from pages. |
| Server-owned persistence   | Browser Firestore reads and writes are globally denied. Route handlers use Firebase Admin after application authorization.                                                                                                                                                 | Preserve. Add aggregate repositories and resource authorization before every read and mutation.                               |
| Authentication             | Firebase ID tokens are checked with revocation. The management signup path creates an authenticated subject without creating a Builder, handle, profile, or Project. Global admin comes from controlled claims or a server allowlist.                                      | Retain Firebase for the first implementation. Resolve resource grants on every protected operation.                           |
| Interest consent           | Open Cohort uses same-origin enforcement, rate limiting, double opt-in, hashed identifiers, and data-minimizing unsubscribe.                                                                                                                                               | Preserve as a separate legacy consent set. Do not convert it into Cohort access or marketing permission.                      |
| Public MCP                 | `/mcp` uses the official TypeScript SDK, rate limiting, and accountless read-only tools for current discovery plus source-backed Organizations, operator-approved Spaces, and intentionally public Cohort summaries.                                                       | Keep public reads separate from management commands and expose only projections that pass their publication gates.            |
| Release pipeline           | CI builds an exact commit, inspects the Vercel result, smokes it, promotes it, then deploys Firebase rules and indexes.                                                                                                                                                    | Preserve and add new journey, migration, and rules gates.                                                                     |
| Licensing                  | Root, CLI, MCP, and public packages use MIT. The network contracts and adapters are currently in this monorepo.                                                                                                                                                            | Keep MIT for the open network implementation; prove a self-hosted reference before extracting stable packages.                |

### 3.2 Gaps and conflicts

| Area                   | Current gap                                                                                                                                                                                                                                                                                                                                          | Required change                                                                                                                                                               |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organization identity  | Most IDs are source-scoped provisional identities. Only two Organization aliases are manually reviewed. Job and Event records can resolve the same real Organization differently. The versioned repository and reversible-resolution contracts exist, but the review queue and migration are not complete.                                           | Finish canonical resolution, alias and merge history, and an explicit claim/verification workflow. Never rewrite historical source IDs without a reversible mapping.          |
| Organization authority | Public claim intake and status, admin approval/rejection with transactional named grants, authored-fact editing, preview, publication, and export exist locally. A completed production claim and full dispute handling are not established.                                                                                                         | Verify the deployed claim-to-publication journey, reviewer operations, contested claims, and source attribution.                                                              |
| Legacy `orgs`          | `orgs` is an API-key and quota store for inherited discovery MCP behavior, not a canonical Organization model.                                                                                                                                                                                                                                       | Quarantine as compatibility. Never migrate it by name or treat API-key possession as Organization authority.                                                                  |
| Map model              | `PublicMapObjectType` includes Organization, public Organization pages/API reads compile current source-backed activity, and Map navigation can reach an Organization detail path.                                                                                                                                                                   | Complete search and parity behavior while keeping geographic rendering based on evidenced placements instead of forcing an Organization layer pin.                            |
| Spaces                 | Versioned Space contracts, policies, repositories, operator projection code, active-only public reads, and a draft 469 migration seed exist. The compatibility page still carries planned Buffalo Projects context, and no operator-approved active Space is currently published.                                                                    | Complete operator acceptance, grants, authored facts, availability, embed configuration, and pause/close behavior. Keep the compatibility page from becoming Space authority. |
| Sessions               | `SpaceSessionPlan` models fourteen Buffalo Projects readiness responsibilities and makes Session a third public structure.                                                                                                                                                                                                                           | Keep safety and readiness checks as policies attached to a Cohort meeting or Space use request. Do not expose Session as a top-level product object.                          |
| Cohorts                | Versioned Cohort contracts, policies, repositories, projections, exports, invitations, private management routes, Space-request routes, and public-summary reads exist. No public Cohort or real second gathering is established, and Open Cohort interest remains a separate consent record.                                                        | Prove deliberate continuation, participant access/exit/export, and virtual-to-Space operation without importing Builder or interest-list membership.                          |
| Accounts               | The direct management signup path creates a Firebase identity without a Builder name, public handle, profile, or Project. Public discovery remains accountless; a complete Organization claim journey is not yet a public offer.                                                                                                                     | Keep authentication subordinate to recovery and resource authority; add claim and invitation flows only with explicit consent and bounded grants.                             |
| Resource permissions   | Organization, Space, Cohort, and network-MCP grant/policy contracts exist and protected routes re-resolve them server-side. End-to-end route coverage and OAuth provider configuration remain incomplete.                                                                                                                                            | Store scoped grants under the owning aggregate. Keep only rare global authority in custom claims and prove the authorization matrix.                                          |
| Embeds                 | Dedicated read-only embed routes, a client loader, strict public projections, exact-origin CSP, and server-owned configuration exist. Organization owners and stewards can configure and revoke website embeds locally. Space embeds intersect current operator consent with any explicit configuration. Production installation is not established. | Verify a real authorized installation, origin changes, and revocation without weakening the main application framing policy.                                                  |
| Authenticated MCP      | The inherited `/api/mcp` remains compatibility-only. A separate `/network-mcp` Streamable HTTP server, OAuth metadata seam, strict schemas, audience/resource checks, scoped commands, and preview/commit contracts exist, but no OAuth provider is configured; the route fails closed.                                                              | Configure and verify a real OAuth provider before advertising management tools or claiming availability.                                                                      |
| Open-source usability  | The repository is MIT and the relevant contracts/adapters are being developed in the monorepo, but no self-host contract, reference installation, or independent exchange has been proven.                                                                                                                                                           | Extract stable public packages only after the first end-to-end implementation proves their boundary. Provide a reference deployment and conformance tests.                    |
| Verification           | The working tree contains unrelated untracked Jobs MCP and service changes that currently break whole-repository type checking.                                                                                                                                                                                                                      | Reconcile or isolate those failures before release; do not treat local feature tests or a passing subset as release proof.                                                    |

## 4. Domain model

### 4.1 Organization

An Organization is the stable actor to which Jobs, Events, Sources, Spaces,
and public Cohort relationships can refer. It is not a bag into which those
records are copied.

Required canonical fields:

```ts
interface OrganizationRecordV1 {
  schemaVersion: 1;
  id: string; // opaque durable ID
  slug: string; // redirectable public address, not identity
  displayName: string;
  aliases: readonly string[];
  identityState: "provisional" | "reviewed" | "contested";
  lifecycle: "active" | "inactive" | "closed";
  stewardship: "unclaimed" | "pending" | "stewarded" | "disputed";
  canonicalWebsite: string | null;
  authoredDescription: string | null;
  authoredLinks: readonly OrganizationLink[];
  createdAt: string;
  updatedAt: string;
  revision: number;
}
```

The public Organization projection compiles rather than stores ownership of:

- current published Jobs referencing the Organization ID;
- current and historical Event series referencing the Organization ID;
- Spaces the Organization is authorized to operate publicly;
- public Cohort relationships the Cohort has chosen to expose;
- current Sources and their freshness;
- authored Organization fields with Organization attribution; and
- unresolved contradictions and correction routes when material.

The projection must never imply partnership, customer status, endorsement,
quality, availability, or authority over a related record.

### 4.2 Space

A Space is physically anchored and references one canonical Place. Its digital
control surface, embeds, and Cohort coordination may be used anywhere.

```ts
interface SpaceRecordV1 {
  schemaVersion: 1;
  id: string;
  slug: string;
  displayName: string;
  placeId: string;
  lifecycle: "draft" | "active" | "paused" | "closed";
  operatorOrganizationIds: readonly string[];
  authoredDescription: string | null;
  canonicalWebsite: string | null;
  publicAccessSummary: string | null;
  publicCapabilities: readonly SpaceCapability[];
  publicAvailability: SpaceAvailability | null;
  cohortRequests: "closed" | "invited" | "open";
  allowedEmbedOrigins: readonly string[];
  createdAt: string;
  updatedAt: string;
  revision: number;
}
```

Invariants:

- `placeId` resolves to one canonical Place with evidence-supported precision;
- at least one active manager is authorized by an operator before publication;
- every public operator relationship is accepted by that Organization or by a
  documented authorized person;
- public access, availability, capabilities, and rules carry an author and
  effective date;
- an Event at the Place does not become Space activity by co-location;
- Space payment or hosting cannot change Event or Job ranking; and
- removing the Buffalo Projects integration does not delete the Place,
  Organization, independently owned Event, or Cohort.

### 4.3 Cohort

A Cohort exists when a named convener takes responsibility for another shared
gathering and at least one other person explicitly agrees to continue. No
fixed size, application, Project declaration, or skill matching is required.

```ts
interface CohortRecordV1 {
  schemaVersion: 1;
  id: string;
  slug: string | null;
  name: string;
  lifecycle: "forming" | "active" | "paused" | "closed";
  visibility: "private" | "unlisted" | "public-summary";
  convenerOrganizationId: string | null;
  purpose: string | null;
  cadence: string | null;
  nextMeeting: CohortMeeting | null;
  acceptedSpaceIds: readonly string[];
  createdAt: string;
  updatedAt: string;
  revision: number;
}
```

Participant records live beneath the Cohort authority boundary and include
only private identity, role, status, notification permission, and deliberate
public-display choices. Meeting links are never part of a public projection.

A Cohort can originate through:

- people choosing **continue together** after an Event or other interaction;
- an Organization inviting people around a concrete reason;
- an existing group importing itself; or
- a person creating a private Cohort and inviting others.

Event attendance, an Open Cohort interest record, a newsletter subscription,
or an inferred relationship is insufficient.

### 4.4 Supporting security records

Supporting records are implementation contracts, not public product nouns:

- **Grant:** resource, named subject, role, issuer, scope, status, effective
  time, optional expiry, and revocation.
- **Invitation:** hashed single-use token, resource, intended role, invited
  address, inviter, expiry, accepted subject, and terminal state.
- **Revision:** aggregate revision number, actor, reason, changed field names,
  request ID, source references, and timestamp. Sensitive before/after values
  are retained only when recovery requires them.
- **Source connection:** Organization, source owner, canonical URL, acquisition
  method, rights, status, checked time, failure state, and supported domains.
- **Space request:** Cohort, Space, requested window, approximate group size,
  required access or equipment, minimum contact, state, operator response, and
  expiry. It does not include the Cohort roster or private work by default.

## 5. Authority and permissions

### 5.1 Roles

| Resource         | Role         | Allowed authority                                                                                                          |
| ---------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------- |
| Buffalo Projects | global admin | Identity reconciliation, dispute review, network admission, abuse response. No implied authority over private Cohort work. |
| Organization     | owner        | Manage Organization grants, withdrawal, exports, and destructive Organization-owned operations.                            |
| Organization     | steward      | Edit authored fields, connect Sources, review projections, and publish Organization-owned information.                     |
| Space            | manager      | Edit Space facts, availability, embeds, policies, and Cohort request decisions.                                            |
| Cohort           | convener     | Invite and remove participants, set purpose and meetings, request Spaces, close or export the Cohort.                      |
| Cohort           | facilitator  | Manage meetings and shared operational information without grant-management or destructive authority.                      |
| Cohort           | participant  | Read private Cohort information, control own participation and visibility, leave, and export own contributions.            |
| Integration      | service      | Perform only named machine operations for one resource and scope.                                                          |

Owners may also hold steward or manager roles, but the implementation checks
the exact operation rather than assuming a role hierarchy everywhere.

### 5.2 Enforcement

- Every protected Route Handler verifies a revoked-aware Firebase ID token and
  then resolves the resource grant on the server.
- Middleware and the `buffalo-auth` presence cookie remain navigation aids,
  never authorization.
- Firebase custom claims remain limited to rare global roles such as Buffalo
  Projects administration. Context7 confirms a 1000-character serialized
  limit and delayed propagation until token refresh, making claims unsuitable
  for dynamic Organization, Space, and Cohort memberships.
- Firestore browser access remains denied. The Admin SDK bypasses Firestore
  rules, so repository functions must authorize before every read and write.
- Invitation acceptance rechecks token hash, expiry, target resource, intended
  address where specified, current inviter authority, resource state, and
  whether the invitation was already consumed.
- Grant changes revoke server access immediately. Clients must not rely on a
  cached role or stale token claim.
- All mutations validate strict versioned schemas at the HTTP, import, MCP, and
  webhook boundaries.
- Destructive operations require revision preconditions and recoverable
  lifecycle transitions before physical deletion.

## 6. Persistence and migration

### 6.1 New stores

Use new versioned aggregate repositories and collection names. Do not reuse
legacy `orgs`, `memberships`, or Builder subtrees.

Recommended first storage shape:

```text
organizationsV2/{organizationId}
  grants/{grantId}
  invitations/{invitationId}
  sources/{sourceConnectionId}
  revisions/{revisionId}

spacesV2/{spaceId}
  grants/{grantId}
  invitations/{invitationId}
  useRequests/{requestId}
  revisions/{revisionId}

cohortsV2/{cohortId}
  participants/{participantId}
  grants/{grantId}
  invitations/{invitationId}
  meetings/{meetingId}
  spaceRequests/{requestId}
  revisions/{revisionId}

identityResolutionsV1/{resolutionId}
embedConfigurationsV1/{resourceType}:{resourceId}
networkAdmissionsV1/{installationId}
```

The `V1` and `V2` suffixes distinguish new contracts from retained production
data. Application code accesses them only through aggregate repositories in
their domain modules.

Public-safe projections are compiled through the query and surface layers.
They must not serialize grants, invitations, participant addresses, private
Cohort fields, tokens, Firebase UIDs, audit details, or unpublished drafts.

### 6.2 Identity migration

1. Snapshot all Organization IDs referenced by published Jobs and Events.
2. Produce candidate groups from normalized names, domains, authoritative
   source ownership, and reviewed aliases. Automatic candidates never merge.
3. Review and write reversible resolution records from every old ID to one
   canonical ID, including reason, evidence, reviewer, and time.
4. Keep old IDs resolvable through redirects and import aliases.
5. Compile Jobs and Events through the resolution map without modifying their
   original source records.
6. Add a collision and ambiguity queue. Never select the first normalized name
   when two real Organizations are plausible.

### 6.3 469 migration

The migration is a deliberate operator handoff, not a deployment shortcut.
From the repository root, inspect the candidates without writing data:

```bash
pnpm --filter @buffalo/web network:migrate
```

The dry run reports source-backed Organization candidates and the reviewed
469 draft without merging identities, creating grants, accepting an operator,
or publishing a Space. It must remain safe to run repeatedly.

Only after the 469 operator has explicitly authorized the migration may an
operator run:

```bash
pnpm --filter @buffalo/web network:migrate -- \
  --apply-469-draft \
  --project-id=<configured-firebase-project-id> \
  --operator-authority-confirmed=469-franklin
```

This apply mode is intentionally narrow: it creates missing draft records in
`organizationsV2` and `spacesV2`, preserves and validates existing records, and
creates each new root with its initial revision record. It does not issue a
manager grant, record operator acceptance, add authored public
facts, confirm a Place, or publish the Space. The operator still has to accept,
author, and publish the record through the management flow. Running this flag
requires operator authority and is not part of routine deploy or migration
automation.

1. Create the canonical 469 Organization and Place mappings from existing
   reviewed identities.
2. Create a draft 469 Space referencing both.
3. Invite an authorized 469 manager through an agreed channel.
4. Let that manager approve or replace the name, description, canonical link,
   access summary, capabilities, availability, imagery, and embed origins.
5. Publish only the approved fields and preserve Buffalo Projects' prior page
   as historical compatibility context, not source authority.
6. Keep Buffalo Projects-owned working format, facilitation, and follow-through
   out of the canonical Space schema.

### 6.4 Open Cohort and account migration

- Keep `cohortInterest` isolated under its existing consent and suppression
  behavior.
- An active interest may receive only communication compatible with the
  promised planned-room updates.
- Joining a new Cohort requires a separate invitation or request and explicit
  notification choice.
- Do not read deleted historical membership records into the new Cohort store.
- Do not create Builder records, handles, Projects, or public profiles for new
  Organization, Space, or Cohort subjects.
- Existing Firebase users can receive new grants by UID without migrating or
  publishing their Builder identity.

## 7. Application architecture

### 7.1 Domain modules

```text
apps/web/src/organizations/
  contracts.ts
  policy.ts
  repository.ts
  projections.ts
  capabilities.ts
  manifest.ts

apps/web/src/spaces/
  contracts.ts
  policy.ts
  repository.ts
  projections.ts
  capabilities.ts
  manifest.ts

apps/web/src/cohorts/
  contracts.ts
  policy.ts
  repository.ts
  projections.ts
  capabilities.ts
  manifest.ts
```

- Contracts and pure policy contain no I/O.
- Repositories are server-only and own Firestore hydration and persistence.
- Capabilities authorize and perform domain operations.
- Projections join already-authorized domain reads with published Job and Event
  reads without becoming a second source of truth.
- Manifests register records, policies, capabilities, evaluations, and
  renderers under ADR 0007.
- Pages and Route Handlers call capabilities. They never import Firebase Admin
  or collections directly.

Shared contracts should enter public packages only after at least two surfaces
or the self-hosted reference implementation use the same stable boundary.
`packages/core` remains free of I/O.

### 7.2 Public surfaces

The first routes now exist in the worktree as read-only or fail-closed
surfaces. Their presence is not a claim that a resource is active or that a
management workflow is ready for general use:

```text
/organizations/[slug]             source-backed Organization object
/api/organizations/[idOrSlug]     public Organization projection API
/spaces/[slug]                    operator-approved active Space object
/api/spaces/[idOrSlug]             active Space projection API
/cohorts/[slug]                    intentionally public Cohort summary only
/api/cohorts/[cohortId]            public Cohort summary only
/embed/organizations/[id]          configured public Organization embed
/embed/spaces/[id]                 configured Space availability embed
/embed/cohorts/[id]                configured public Cohort embed
/embed/client.js                   credential-free embed client loader
/mcp                               accountless public read-only MCP
```

The Organization page and API compile current source-backed Jobs and Events;
they do not create a tenant or permit a claimant to edit source-owned records.
The Space page and API expose only operator-approved active projections. The
existing `/spaces/469-franklin` page is compatibility planning context for a
separately operated initiative and is not proof of an active Space. The Cohort
page and API expose a record only after its owner deliberately selects
`public-summary`; private Cohorts and the legacy `/open-cohort` interest record
are not listed or converted automatically.

The Map gains Organization object navigation and search behavior before a new
permanent layer toggle. Organizations with several evidenced placements render
those placements; Organizations without supported geometry remain searchable
and inspectable without a pin.

Organization object pages compile:

- Organization-authored identity and links;
- current Jobs from the Jobs module;
- current and upcoming Events from the Events module;
- operated Spaces from the Spaces module;
- public Cohort summaries from Cohorts; and
- per-domain Sources, freshness, gaps, and correction paths.

Do not add separate Organization-owned copies of Job or Event records.

### 7.3 Management surface

Use one authenticated management environment with resource-specific views,
not separate account products. The management hub and Space/Cohort resource
routes are present in the worktree. Organization claim intake, reviewed status,
admin review, and named steward grants are implemented, alongside Organization
editing, preview, and publication. The complete deployed journey and dispute
operations remain unverified. `context/PRODUCT.md` owns the current route map.

```text
/manage
/manage/organizations/[id]
/manage/spaces/[id]
/manage/cohorts/[id]
```

The first screen lists only resources the subject can manage and explains the
specific authority. It does not ask the person to choose an account type.

These routes are operational interface shells, not generic record inspectors:

- **Organization stewardship desk:** shows the source-backed preview beside
  Organization-authored fields, claim or grant status, unresolved conflicts,
  exact public output, connected Sources, embed origins, export, and explicit
  publish or withdraw controls. A pending or disputed claim never exposes edit
  controls.
- **Space operator console:** shows publication readiness, operator-authored
  access and availability, capabilities, exact embed origins, and one request
  inbox owned by the Space. It keeps publish disabled until operator,
  Place, grant, and authorship checks pass, and it treats stale request
  decisions as conflicts rather than silently overwriting them.
- **Private Cohort room:** begins with the next shared reason to return, then
  meeting details, participant-visible context, invitations, the Cohort's own
  Space requests, exit, and permission-scoped export. Participant views do not
  inherit convener controls or a raw roster.

Every shell includes believable loading, empty, unavailable, permission,
stale-revision, success, and recoverable error states. Unsupported operations
remain absent or visibly unavailable; the interface must not imply that a
draft is public, a claim is verified, a request is accepted, or a Cohort is
active before the corresponding server-owned transition succeeds. Narrow
layouts preserve the same authority and recovery information rather than
collapsing it behind a desktop-only inspector.

The target Organization journey is:

```text
search or paste domain
  -> inspect source-backed preview
  -> request stewardship
  -> verify through allowed method
  -> correct authored fields / connect source
  -> preview exact public result
  -> publish at an explicit revision
  -> copy embed or export
```

Supported initial verification methods:

1. invitation from an existing owner;
2. organization-domain email when the domain and Organization relationship are
   unambiguous; and
3. manual review through a contact method published on an authoritative
   source.

Domain verification, when implemented, proves only authority to edit
Organization-owned information. It does not certify legal status, service
quality, outcomes, or every public record bearing the Organization name.

### 7.4 HTTP APIs

Public-safe reads:

```text
GET /api/organizations/[id-or-slug]
GET /api/spaces/[id-or-slug]
GET /api/cohorts/[cohortId]
```

Authenticated management:

```text
/api/manage/organizations/*
/api/manage/spaces/*
/api/manage/cohorts/*
```

The Organization management path is reserved for the authenticated claim and
stewardship workflow; its presence in this target surface must not be read as
evidence that anyone has been verified. The public Cohort route returns a
small `{ ok, data }` summary and treats private, missing, and unavailable
records alike. The active Space route similarly fails closed for drafts,
paused records, and withdrawn projections.

Every management mutation:

1. authenticates;
2. parses a strict command schema;
3. resolves the aggregate;
4. checks the exact grant and lifecycle;
5. checks an expected revision;
6. writes the aggregate and revision atomically;
7. records an idempotency key where retries are possible;
8. returns the new revision and public-impact summary; and
9. invalidates the exact public projection tags after commit.

Context7's current Next.js guidance requires authorization inside every Route
Handler or Server Action rather than assuming the page or middleware protected
the mutation. Use tagged invalidation such as `organization:{id}`,
`space:{id}`, and `cohort-public:{id}` after successful writes. Revalidation
must occur before a redirect that terminates a Server Action.

Firebase Admin requires the Node runtime. Do not move domain persistence to an
Edge runtime merely to reduce latency.

## 8. Embeddable technology

### 8.1 Product boundary

Embeds let an Organization use the same maintained record on its own site.
They do not copy the data, silently create Buffalo Projects accounts, or grant
the host page management authority.

The worktree contains the strict projection contract, configuration repository,
credential-free client loader, and dedicated `/embed/*` responses. A response
is available only when a server-owned configuration names the resource,
projection, exact HTTPS origins, and current revision. No configuration
issuance or public embed is provisioned by default; an embed URL returning an
error is an intentional fail-closed state, not a missing public permission.

Version one supports:

- Organization activity summary;
- current Jobs and upcoming Events selected by their owning verticals;
- Space availability and a Space-authored participation route;
- a privacy-minimized Cohort request or invitation route; and
- source, freshness, and Buffalo Projects attribution appropriate to the
  selected presentation.

Private management opens a first-party authenticated surface. Cross-origin
embedded administration is deferred until the public embed and management
journeys are proven.

### 8.2 Delivery contract

Provide two compatible integration forms:

1. a small script or Web Component that creates the supported presentation;
2. a direct iframe URL for sites that cannot run custom components.

Both load the same versioned, public-safe projection. The component cannot
receive a broader response than the public iframe.

Each embed configuration contains:

- resource ID and projection version;
- selected public sections;
- theme tokens from an allowed set;
- locale;
- canonical action behavior;
- allowed origin set; and
- creation, update, and revocation times.

Do not place administrator tokens, Firebase ID tokens, private participant
data, or unrestricted configuration JSON in markup.

### 8.3 Security boundary

The current app sends `X-Frame-Options: DENY` and CSP
`frame-ancestors 'none'`. Preserve those headers everywhere except dedicated
`/embed/*` responses.

Embed responses must:

- generate a `frame-ancestors` directive from the stored exact HTTPS origins;
- omit `X-Frame-Options` only on the dedicated embed route;
- set a narrow `default-src`, `script-src`, `style-src`, `img-src`,
  `connect-src`, and `form-action` policy;
- reject wildcard management origins;
- avoid third-party-cookie dependence;
- validate every `postMessage` origin and message schema if messaging is used;
- use first-party navigation for authentication and consequential management;
- rate-limit public submissions and use App Check only as an abuse signal, not
  user authority; and
- expose a visible canonical link and correction route.

No global CSP relaxation is acceptable.

## 9. MCP and machine interfaces

### 9.1 Public MCP

The `/mcp` server now has public-safe, read-only resources and tools over the
corresponding projections. Its current network reads are:

- find an Organization and inspect its Sources;
- list current Jobs, Events, and Spaces related to an Organization;
- inspect a Space's operator-approved public facts;
- discover intentionally public Cohort summaries; and
- resolve canonical IDs and correction routes.

Public MCP never returns private Cohorts, grants, invitations, participant
identity, management state, Firebase UIDs, or unpublished Organization fields.

The public server is accountless and rate-limited. An empty result can mean
that no resource has deliberately published a summary; it must not be
interpreted as evidence that a private Cohort, draft Space, or unpublished
Organization does not exist.

### 9.2 Authenticated MCP

Create a new standards-compliant protected resource rather than extending the
legacy API-key discovery endpoint. Use Streamable HTTP and OAuth with PKCE,
protected-resource metadata, exact token audience/resource validation, short
scopes, and refresh-token handling supplied by the official SDK.

The worktree contains the separate `/network-mcp` server, strict schemas,
preview/commit command contracts, and resource/audience validation. No OAuth
authorization server is configured in this installation yet, so the route
fails closed and must not be advertised as an available management channel.

Initial scopes:

```text
organizations:read
organizations:write
spaces:read
spaces:write
cohorts:read
cohorts:write
```

Scopes permit a class of operation; server-side resource grants still decide
which Organization, Space, or Cohort the caller can access.

Write tools use a preview and commit pair with expected revision and
idempotency key. Publishing, invitations, grant changes, Space acceptance, and
destructive lifecycle changes require explicit confirmation in the calling
experience.

MCP tool annotations such as `readOnlyHint`, `destructiveHint`, and
`idempotentHint` are descriptive hints only. The server enforces all behavior.
Tokens are never passed through to downstream services.

## 10. Open-source boundary

### 10.1 Open

- versioned Organization, Space, Cohort, grant, invitation, source-connection,
  projection, embed, export, and signed-feed contracts;
- domain validation and pure policies;
- aggregate repository interfaces and a reference Firestore implementation;
- operator and participant reference interfaces;
- public and authenticated MCP servers;
- embed component and iframe renderer;
- migration, export, import, and conformance tooling;
- self-host deployment documentation;
- source adapter interfaces and adapters whose upstream terms permit release;
- security tests, authorization matrix tests, and protocol conformance suites.

### 10.2 Operated or separately distributed

- production credentials and private records;
- licensed or contract-restricted source data;
- abuse-detection signals that would become ineffective if fully disclosed;
- Buffalo Projects' live compiled Buffalo dataset, editorial queues, and
  unresolved private disputes;
- private evaluation cases or operational records without release permission;
  and
- vendor agreements and Organization-specific secrets.

Open code does not make private data public. A self-hosted installation is not
automatically part of the Buffalo Projects network.

### 10.3 Portability and early federation

Version one federation consists of:

- full Organization-authored export;
- full Space-authored export;
- Cohort export containing only data the exporting subject is allowed to take;
- signed public Organization and Space feeds;
- stable canonical IDs and origin metadata;
- import preview with collision and authority review; and
- explicit admission of a remote public feed into Buffalo Projects.

Do not implement shared real-time writes, cross-installation private Cohort
state, or distributed revocation until two independent installations need it
and the threat model is accepted.

The migration and export contracts are being developed in this repository;
there is not yet a supported self-hosted installation or a demonstrated
hosted-to-independent import. “Open source” therefore describes the intended
boundary and license, not current outside usability or network membership.

## 11. Privacy, trust, and failure behavior

### 11.1 Data minimization

- Organization preview requires no account and stores no private request.
- Claim intake collects only contact, authority basis, and verification state.
- A Space request shares approximate size, requested window, access/equipment
  needs, purpose summary, and one contact by default.
- A Cohort roster is visible only to participants with an explicit product
  reason. Public summaries use chosen names or aggregate counts only.
- Private work and Project context are never required to create or join a
  Cohort.
- Analytics use resource and journey events without participant content,
  email, meeting URLs, or private Cohort identifiers in third-party systems.

### 11.2 Required failure states

- unknown Organization;
- ambiguous Organization identity;
- Organization already stewarded;
- contested or expired verification;
- stale or failed Source;
- conflicting Organization-authored and source-observed fact;
- revoked grant during an open edit;
- optimistic revision conflict;
- withdrawn public projection;
- Space request declined, expired, or accepted with changed conditions;
- Cohort invitation expired, already used, or revoked;
- embed origin rejected;
- remote feed unavailable or signature invalid;
- export or import partially failed; and
- Buffalo Projects network removal without destruction of owner records.

Every failure must explain what remains unchanged and the legitimate recovery
path. Unauthorized and missing private resources should not create an
enumeration oracle.

### 11.3 Deletion and withdrawal

- A Person can leave a Cohort and remove optional public presentation without
  erasing independently owned shared records.
- A Cohort convener can close and export a Cohort but cannot delete another
  participant's separately owned work.
- An Organization can withdraw authored information and hosted integration.
  Source-observed public records follow their domain's source and retention
  policy rather than disappearing automatically.
- A Space operator can pause or close the Space projection without deleting
  the canonical Place or unrelated Events.
- Deletion operations are durable, resumable, and auditable before credentials
  are removed, following the existing account-deletion discipline.

## 12. Measurement

Measure whether the technology reduces reconstruction and creates legitimate
continuation:

### Organization

- time from preview to first useful correction or connected Source;
- percentage of source-derived previews that require no reconstruction;
- stale facts corrected at the source or by an authorized steward;
- number of maintained projections reused on an Organization-owned site;
- exports completed and imports verified; and
- recurring Organization operation without Buffalo Projects intervention.

### Space

- operator-approved public facts kept current;
- Cohort requests answered with measured operator burden;
- accepted uses that occur as described;
- access, equipment, or scheduling failures and recovery; and
- whether the embed removes duplicate update work.

### Cohort

- intentional second gathering, not form completion;
- participant-chosen return;
- successful virtual-to-Space or Space-to-Space movement;
- invitation, access, and notification failures;
- participant exit and export success; and
- whether continued participation required less reconstruction.

Do not use accounts created, profiles completed, claims submitted, invitations
sent, attendance, embed impressions, or records ingested as outcome claims.

## 13. Build sequence

### Gate 0: baseline and Vercel review

Before production activation or a migration write:

- reconcile or isolate the current untracked work until `pnpm check` passes on
  Node 24.18.0;
- install or make available the named Vercel best-practices skill;
- apply that skill to this specification, the proposed App Router boundaries,
  caching, security headers, runtime selection, and deployment flow;
- resolve all blocking findings in this specification or record an accepted
  deviation;
- threat-model Organization claims, embeds, invitations, authenticated MCP,
  exports, imports, and Space requests; and
- approve collection names, indexes, retention, and rollback before creating
  production data.

The Vercel skill was unavailable during this audit. Context7 verification is
not a substitute for that required pre-build review.

### Phase 1: canonical Organization read model — local implementation present

- retain the Organization module and versioned schemas;
- create reversible identity resolution over current Job and Event identities;
- maintain the source-backed Organization Object projection, API, and
  `/organizations/[slug]` page now present in the worktree;
- complete Map Organization selection and detail-path parity;
- retain source authority and multi-placement behavior;
- keep public API and public MCP reads projection-only; and
- prove parity for all current Jobs and Events.

**Current boundary:** the local read path compiles current source-backed
activity without new Organization-authored data, duplicate Jobs/Events, or
invented geography. Production parity and reachable deployment are unproven.

**Exit:** the read path is verified against the published source snapshot and
the Organization identity/correction behavior is reviewed for ambiguous cases.

### Phase 2: stewardship and embeds — foundations present, activation pending

- retain the private subject identity path without Builder creation;
- add Organization preview, claim, verification, grants, revisions, disputes,
  connected Sources, and explicit publishing;
- complete the authenticated Organization claim/stewardship HTTP journey;
- complete authorized embed configuration issuance and revocation;
- add export and import preview; and
- run the journey with one Organization already present in the Map.

**Current boundary:** strict embed projections, dedicated origin-specific
headers, and a server-owned configuration store are present, but no embed is
provisioned by default. Organization claim/verification is not established.

**Exit:** an authorized Organization maintains one fact once, sees exactly how
it will publish, uses the same projection on its own site, and exports it.

### Phase 3: operator-controlled Spaces — draft seed present, operator handoff pending

- retain the Space module and compatibility adapter while the registry is
  replaced for production reads;
- run the dry-run 469 migration and, only with operator authority, create the
  draft controlled by an authorized 469 manager;
- add Space availability, public capabilities, embeds, grants, revisions, and
  pause/close behavior;
- preserve independent Event and Place semantics; and
- update public machine descriptions only after operator-approved facts are
  published.

**Current boundary:** a draft seed, operator projection, active-only public
read route, request routes, and compatibility planning page exist locally. No
operator acceptance, manager grant, authored public facts, confirmed Place, or
active Space is established. The apply command does not publish.

**Exit:** 469 can change or withdraw its Space presentation without Buffalo
Projects impersonating its authority or altering unrelated Events.

### Phase 4: private Cohort continuity — foundations present, human proof pending

- retain the versioned Cohort module and implement creation through intentional
  continuation;
- add invitations, private participant access, virtual meeting links, roles,
  visibility choices, leaving, closure, and export;
- keep external meeting infrastructure first;
- isolate Open Cohort interest consent; and
- do not require a Project, Builder, handle, application, or matching profile.

**Current boundary:** private/public projection contracts and management route
seams exist; no real Cohort or second gathering is established by code alone.

**Exit:** a real group returns for a second gathering with less reconstruction,
and every participant can leave without losing authority over their own work.

### Phase 5: Cohort-to-Space operation — route foundations, no live proof

- implement privacy-minimized Space requests;
- add operator accept, decline, changed conditions, expiry, and cancellation;
- expose accepted operating facts only to the relevant Cohort;
- add public summaries only by separate choices; and
- evaluate operator burden and participant failure recovery.

**Current boundary:** request, decision, and privacy policy foundations exist,
but no live Cohort-to-Space transition is established.

**Exit:** a Cohort moves from virtual continuity into an operator-approved
physical Space without Buffalo Projects promising the operator's decisions.

### Phase 6: authenticated MCP and self-host proof — protocol seam present

- configure and verify an OAuth authorization server for the existing
  protected-resource metadata and scoped management tools;
- add preview/commit mutation tools with grants, revisions, and idempotency;
- publish stable packages and self-host documentation;
- run a second independent installation;
- exchange a signed public feed; and
- exercise export from hosted Buffalo Projects and import into the reference
  installation.

**Current boundary:** the `/network-mcp` server and command contracts fail
closed without an OAuth provider. No self-hosted reference or outside feed
exchange is established.

**Exit:** independent operation and exit are demonstrated, not merely licensed.

## 14. Acceptance and verification

### 14.1 Contract tests

- Organization, Space, Cohort, grants, invitations, revisions, exports, feeds,
  and public projections reject unknown and unsafe fields.
- Every domain lifecycle transition has positive and negative tests.
- Identity merges are reversible and preserve old lookups.
- Public projections cannot serialize private field fixtures.
- module manifests and dependency-direction checks remain green.

### 14.2 Authorization matrix tests

For every protected capability, test:

- unauthenticated subject;
- authenticated subject without resource access;
- each allowed role;
- revoked and expired grant;
- suspended or deleted identity;
- stale expected revision;
- global admin with and without a legitimate administrative reason;
- service credential with wrong resource, scope, or audience; and
- private missing-resource response that resists enumeration.

### 14.3 Rules and integration tests

- Firestore and Storage browser rules remain deny-by-default.
- Route integration tests use Firebase emulators for grants, revocation,
  invitations, lifecycle transitions, and deletion.
- Embed tests assert normal routes remain unframeable and allowed embed origins
  alone receive the required CSP.
- MCP tests cover OAuth discovery, PKCE, audience validation, scopes, resource
  grants, token revocation, idempotency, and no token passthrough.
- migration tests run twice and produce the same resolution and aggregate state.

### 14.4 Product journeys

Verify desktop and narrow widths for:

- find Organization, inspect evidence, and continue accountlessly;
- claim existing Organization, including ambiguous and already-claimed states;
- edit, preview, publish, correct, and roll back an authored field;
- connect and fail a Source;
- create, configure, revoke, and inspect an embed;
- invite and revoke an Organization or Space manager;
- create and join a private Cohort without a Builder profile;
- leave a Cohort and export permitted information;
- request, accept, change, decline, expire, and cancel Space use; and
- withdraw hosted integration without deleting source-owned records.

### 14.5 Release checks

- `pnpm check:deep`;
- Firebase rules suite;
- production `pnpm build` on Node 24.18.0;
- Chromium journeys for all consequential states;
- CSP and framing tests against a second origin;
- public projection leakage scan;
- exact-SHA Vercel deployment, smoke, promotion, and Firebase deployment;
- post-deploy permission revocation and rollback drill; and
- machine-description parity after public claims change.

## 15. Context7 conclusions used by this specification

### Next.js

- Authenticate and authorize inside every Route Handler or Server Action.
- Revalidate exact paths or tags only after a successful mutation and before a
  redirect that terminates control flow.
- CSP `frame-ancestors` is the correct browser boundary for framing. Dedicated
  embed responses need distinct headers rather than global relaxation.

### Firebase

- Verify Firebase ID tokens on the server, including revocation where access is
  consequential.
- Admin SDK access bypasses Firestore client rules and therefore requires
  application-level authorization.
- Custom claims are access-control hints with a small serialized limit and
  refresh delay. Store resource grants in the domain repositories.
- App Check can protect custom backends from some unauthorized clients but does
  not prove a person's Organization, Space, or Cohort authority.

### Model Context Protocol

- Use Streamable HTTP for the remote server.
- Use OAuth authorization-code flow with PKCE and protected-resource metadata.
- Validate token resource/audience and resource grants at every call.
- Register strict Zod input schemas.
- Treat tool annotations as hints, not security enforcement.
- Keep public read-only tools separate from authenticated mutation tools and
  never pass bearer tokens through to downstream services.

### Alternatives deliberately deferred

- Better Auth supplies Organizations, members, roles, invitations, and teams,
  but adopting its tenant hierarchy would duplicate the current Firebase
  identity system and make an authentication plugin define the product model.
- LiveKit supports server-issued room grants and can later replace external
  meeting links if first-party realtime interaction becomes a demonstrated
  requirement.
- Matrix supports persistent encrypted rooms, but account, device, cross-signing,
  recovery, and federation complexity is disproportionate before Cohorts prove
  durable communication needs.
- Automerge can support local-first state and optional synchronization, but it
  does not by itself settle group access, revocation, identity, or encryption.

## 16. Decisions intentionally left for evidence

These choices do not block Phases 1 through 3:

- whether first-party video produces enough value to adopt LiveKit;
- whether a Cohort needs durable chat rather than portable notes and meeting
  coordination;
- which Organization hosting and support work earns payment;
- whether public Cohorts deserve a permanent Map lens;
- whether remote installations need live federation beyond signed feeds; and
- whether stable extracted packages should remain in this monorepo or move to
  separately versioned repositories after outside use begins.

They must be decided from delivered use, burden, trust, and reuse rather than
from architectural completeness.
