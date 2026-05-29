# Work Ingestion And Contribution Attribution

Internal product and implementation spec. This is not landing copy, not a
public browse plan, and not a vouch-first trust surface.

Date: 2026-05-29

## Decision

Buffalo Projects should focus the next product layer on logging work events,
extracting readable work entries, and attaching those entries to the right
project context. The main loop is:

```text
source activity
-> raw work event
-> extracted work entry
-> owned or contributed project context
-> owner-side heat map and work log
-> optional private request for project ownership/contribution confirmation
```

The public page remains the readable output when a builder chooses to publish
or share. The product work here is internal/owner-side first: capture more of
what happened, preserve provenance, and avoid false ownership claims.

## Evidence Basis

- Repo fact: `WORK-SPEC.md` makes work entries the atomic unit and demotes
  projects to grouping/filter context.
- Repo fact: `DOMAIN.md` says WorkEntries already come from manual, GitHub,
  MCP, CLI, or agent sources, and source ingestion should improve the work
  velocity record rather than create a separate activity feed.
- Repo fact: `/join` currently parses a pasted artifact through
  `/api/artifacts/parse`, then `/api/builder` creates a default project from
  that parsed artifact.
- Repo fact: `workEntryService.ts` already has idempotent work-entry creation
  and GitHub commit/release ingestion.
- Repo fact: `projectInviteService.ts` already supports owner-to-contributor
  project invites that add collaborators.
- Current gap: the repo has owner-to-contributor invites, but not
  contributor-to-owner project attribution requests.
- Current gap: `/join` creates a project, but does not yet create the first
  WorkEntry or a durable raw event/source packet.

## Non-Goals

- No public browse, feed, follow, reactions, comments, public directory, or
  "what everyone shipped" surface for this phase.
- No Sanity/CMS or new editorial content system.
- No new integration providers beyond the current stack.
- No vouch-first flow. Vouches can remain as existing substrate, but this
  work should not create vouch tokens or ask for vouches during join.
- No claim that email alone verifies a contribution.
- No public display of unconfirmed contributions by default.

## Product Shape

### Surface

At the surface, this can still look like "paste one thing you shipped" and a
work log in `/app`.

### Body

The real product body is a private work-event ledger that turns source activity
into a useful velocity record. The ledger can represent:

- work a builder owns
- work a builder contributed to
- work whose project owner is not on Buffalo Projects yet
- work whose source is strong enough to count in a heat map but not yet clean
  enough to publish as a polished entry

### Gravity

Gravity compounds in the source graph:

```text
builder
-> raw events
-> extracted work entries
-> project contexts
-> confirmed contributor relationships
-> shareable work record
```

The more a builder logs through GitHub, MCP, CLI, and manual inputs, the less
they need to reconstruct what they did later.

## Concepts

### RawWorkEvent

Private source-level event. It records that something happened, before the
product decides whether it deserves a readable work entry.

Examples:

- GitHub push delivery
- GitHub commit
- GitHub release
- MCP tool call that logs work
- CLI `buffalo push`
- manual note from `/join` or `/app`
- parsed link/doc/screenshot input

Suggested fields:

```ts
type RawWorkEvent = {
  id: string;
  builderId: string;
  source:
    | "github_push"
    | "github_commit"
    | "github_release"
    | "mcp_call"
    | "cli_push"
    | "manual"
    | "artifact_parse";
  sourceRef: string;
  occurredAt: Date;
  dateKey: string;
  projectId?: string;
  externalProjectRefId?: string;
  contributionRequestId?: string;
  rawTitle?: string;
  rawSummary?: string;
  rawUrl?: string;
  providerData?: Record<string, unknown>;
  extractionStatus: "pending" | "extracted" | "ignored" | "needs_review";
  visibility: "private";
  createdAt: Date;
};
```

Rules:

- Raw events are private by default and should not be public serialized.
- Raw events need idempotency on `(builderId, source, sourceRef)`.
- Provider facts should be preserved. AI can summarize, but should not rewrite
  the underlying facts.
- Redact secrets and request payloads before writing MCP/CLI provider data.

### WorkEntry

Readable unit of work. This already exists and remains the log item people can
inspect or publish.

Suggested additions when implementing:

```ts
type WorkEntryAttributionPatch = {
  rawEventIds?: string[];
  externalProjectRefId?: string;
  contributionRequestId?: string;
  contributionStatus?:
    | "owned"
    | "self_logged_external"
    | "owner_requested"
    | "owner_email_verified"
    | "owner_claimed_project"
    | "contribution_confirmed"
    | "declined";
  extractionConfidence?: "high" | "medium" | "low";
};
```

Rules:

- GitHub-derived entries keep GitHub source facts and can be annotated.
- MCP/CLI entries should show actor attribution already defined in
  `buildWorkLog`.
- WorkEntries can be public/link/private, but confirmation state is separate
  from visibility.

### ExternalProjectRef

Contributor-scoped project context for work the builder does not own.

Use this instead of creating a canonical owner project under the contributor
when the contributor says the project belongs to someone else.

Suggested location:

```text
builders/{builderId}/externalProjectRefs/{externalProjectRefId}
```

Suggested fields:

```ts
type ExternalProjectRef = {
  id: string;
  builderId: string;
  title: string;
  description?: string;
  sourceUrl?: string;
  githubRepoUrl?: string;
  ownerEmail?: string;
  ownerName?: string;
  canonicalOwnerId?: string;
  canonicalProjectId?: string;
  ownershipStatus:
    | "unclaimed"
    | "owner_requested"
    | "owner_email_verified"
    | "owner_claimed_project"
    | "declined"
    | "expired";
  createdAt: Date;
  updatedAt: Date;
};
```

Rules:

- This is not the canonical Project until an owner claims it.
- It can group the contributor's work log and heat map privately.
- It can be converted or linked to a canonical Project after owner claim.

### ContributionRequest

Private request started by a contributor who wants a project owner to take
ownership of a project record and confirm the contribution relationship.

Suggested top-level location:

```text
contribution_requests/{requestId}
```

Suggested fields:

```ts
type ContributionRequest = {
  id: string;
  requesterId: string;
  externalProjectRefId: string;
  workEntryIds: string[];
  ownerEmail: string;
  ownerName?: string;
  tokenHash: string;
  tokenExpiresAt: Date;
  status:
    | "draft"
    | "owner_requested"
    | "owner_email_verified"
    | "owner_claimed_project"
    | "contribution_confirmed"
    | "declined"
    | "expired"
    | "revoked";
  canonicalOwnerId?: string;
  canonicalProjectId?: string;
  confirmedRole?: "lead" | "developer" | "designer" | "business" | "other";
  declinedReason?: string;
  createdAt: Date;
  updatedAt: Date;
  requestedAt?: Date;
  reviewedAt?: Date;
};
```

Rules:

- The requester can revoke while status is `draft` or `owner_requested`.
- Email token access only proves inbox access. It does not verify the
  contribution.
- Owner confirmation is the only event that moves the contribution to
  `contribution_confirmed`.
- Declines should keep the request private and not shame either side.

## Status Semantics

Use plain status labels in UI and serializers:

| Status | Meaning | Public-safe wording |
| --- | --- | --- |
| `owned` | Builder owns the project context. | Own project |
| `self_logged_external` | Builder logged work against someone else's project. | Unconfirmed contribution |
| `owner_requested` | Email request was sent to a possible owner. | Owner invited to review |
| `owner_email_verified` | Token was opened by the inbox holder. | Email confirmed, not contribution |
| `owner_claimed_project` | Owner account claimed/created canonical Project. | Project owner claimed |
| `contribution_confirmed` | Owner accepted requester as contributor. | Confirmed by project owner |
| `declined` | Owner declined the relationship or project claim. | Not confirmed |
| `expired` | Token expired before action. | Request expired |
| `revoked` | Requester cancelled the request. | Request cancelled |

Important copy rule: never say "verified" unless the owner has accepted the
contribution. Use "confirmed by project owner" for the strong state.

## Join Ingestion Flow

### Current Behavior To Preserve

- `/join` remains project-first and not GitHub-gated.
- A builder can paste a repo, live URL, document, resume, screenshot context,
  or plain description.
- Default visibility should stay link/private controlled; do not accidentally
  publish raw work.

### New Behavior

After parsing the input, ask one ownership question without making join feel
like a form:

```text
Is this your project, or work you contributed to?

[My project] [I contributed]
```

If the builder skips the choice, default to `My project` for now.

#### My Project

1. Create or update Builder.
2. Create Project from parsed artifact.
3. Create RawWorkEvent from the join input.
4. Create first WorkEntry linked to the Project.
5. Route to `/app/[projectId]` with a next action to clarify what changed.

#### I Contributed

1. Create or update Builder.
2. Create ExternalProjectRef, not an owned canonical Project.
3. Create RawWorkEvent from the join input.
4. Create first WorkEntry linked to ExternalProjectRef.
5. Route to `/app` or a focused project-context screen with next action:
   "Ask the project owner to claim and confirm."
6. If owner email is provided, create ContributionRequest and send claim email.

## Source Ingestion Rules

### GitHub Pushes And Commits

- Raw event: one push delivery and/or one raw event per commit.
- WorkEntry: one commit entry when the commit is meaningful enough, or grouped
  extraction later when there are many small commits.
- Idempotency: delivery ID for push-level event, commit SHA for commit entry.
- Heat map: count commits/pushes by `occurredAt`, even if the readable entry is
  grouped or private.
- Project matching: existing `githubRepoUrl` match first; otherwise candidate
  ExternalProjectRef if the repo owner does not match the builder's claimed
  project.

### GitHub Releases

- Raw event: release webhook or sync item.
- WorkEntry: release entry by default because releases are explicit shipped
  moments.
- Idempotency: release ID or `(repo, tag)`.
- Heat map: count on published/released date.

### MCP Calls

- Raw event: MCP-authenticated write request or explicit "log work" call.
- WorkEntry: only when the tool intent is to log work, not for every read-only
  MCP query.
- Idempotency: client-provided operation ID when available; otherwise a hash of
  `(builderId, source, title, occurredAt minute)`.
- Heat map: count explicit logging calls and successful project/work mutations.
- Privacy: strip prompts, secrets, local file paths, and oversized payloads.

### CLI

- Raw event: `buffalo push`, project scan, or explicit work log command.
- WorkEntry: explicit CLI logs become entries immediately; scans become
  suggested entries if noisy.
- Idempotency: command-provided run ID or hash of local project root/repo/ref.
- Heat map: count successful CLI writes, not failed command attempts.

### Manual And Join Inputs

- Raw event: pasted text/link/doc/screenshot payload after parsing.
- WorkEntry: create one entry immediately so the builder lands with work
  preserved.
- Heat map: count the day the builder logged it, not the inferred project date
  unless the builder supplies a specific date.

## Heat Map Semantics

The heat map is an owner-side work activity map first.

### Counts

- Count RawWorkEvents, not only public WorkEntries.
- Use `dateKey` based on the event's occurred date.
- Cap visual intensity per day so a noisy commit burst does not dominate.
- Keep source breakdown available in tooltip/detail:
  `GitHub`, `MCP`, `CLI`, `manual`, `artifact`.

### Privacy

- Owner heat map can include private events.
- Public heat map is deferred.
- If public heat map ships later, it must count only events or entries the
  builder chose to make public/link-visible and must not expose raw provider
  payloads.

### Meaning

Heat map means "Buffalo Projects saw work activity." It does not mean "all of
this work is confirmed by someone else."

## Email-Based Project Ownership Claim

### Flow

1. Contributor logs work against an ExternalProjectRef.
2. Contributor enters possible owner email.
3. System creates ContributionRequest with `owner_requested`.
4. System sends email through existing email infrastructure.
5. Owner clicks opaque token link.
6. Token route verifies token and asks owner to sign in or create account.
7. Owner reviews project title/source and the contributor's claimed work.
8. Owner claims or creates the canonical Project.
9. Owner confirms or declines the contributor relationship.

### Email Copy Guardrail

Subject direction:

```text
Confirm a project contribution on Buffalo Projects
```

Body direction:

```text
Jacob says he contributed to Project X. Claim the project record to review
whether this contribution should be attached to it.
```

Avoid:

- "Jacob verified this project."
- "You have vouched for Jacob."
- "This contribution is public."
- "Join this social network."

### Token Route

Prefer reusing the existing invite surface instead of adding a public browse
surface. Two acceptable implementation paths:

- Extend `/invite/[token]` and `/api/invites/[token]` to resolve token type:
  collaborator invite vs project ownership/contribution request.
- Or use `/join?claim=<token>` if the route stays focused on authenticated
  setup and does not create a new public directory-like surface.

Do not add `/api/me/*`. Owner writes stay under `/api/builder/*`; token reads
can stay under the existing invite/token API surface.

## Confirmation Flow

### Owner Accepts

1. Create or find canonical Project under owner Builder.
2. Link ExternalProjectRef to `(canonicalOwnerId, canonicalProjectId)`.
3. Mark ContributionRequest `contribution_confirmed`.
4. Add requester to canonical Project `collaborators`/`collaboratorIds` with
   selected role, reusing current collaborator semantics.
5. Link requester's WorkEntries to the confirmed contribution context.
6. Notify requester in-app/email if notification substrate allows.

### Owner Declines

1. Mark ContributionRequest `declined`.
2. Keep request private.
3. Keep contributor's WorkEntries as self-logged external work unless the
   contributor deletes them.
4. Do not public-shame or create negative public trust markers.

### Owner Claims Project But Does Not Confirm Contributor

Use `owner_claimed_project`. The project ownership is established, but the
specific contribution remains unconfirmed.

## UI Surfaces

### `/join`

- Detect input source as today.
- Add ownership context: my project vs I contributed.
- For contributed work, ask for owner email after account creation or as a next
  action, not as a blocking requirement.
- Create first WorkEntry either way.
- Stop creating/copying vouch tokens from join.

### `/app`

- Add owner-only heat map above or near the log.
- Add filters by source: GitHub, MCP, CLI, manual.
- Show contribution status chips on relevant entries.
- Add a "Needs project context" queue for unlinked work.
- Add an "Owner review requested" state for contribution requests.

### `/app/[projectId]`

- Keep canonical owner project editing here.
- Add contributor management only for owner-owned projects.
- Reuse current project invite semantics where possible.

### Contributor Project Context Screen

Can initially be part of `/app` rather than a new route:

- External project title/source.
- Entries attached to it.
- Owner email request status.
- "Send owner request", "Cancel request", "Edit context".

### Token/Invite Screen

- Private token screen, not browse.
- Show project title/source and requester name.
- Ask owner to claim project and review contribution.
- Require auth before writing claim/confirm state.

## API Surfaces

Prefer these shapes while staying inside existing namespace rules:

```text
POST /api/builder/work-events
GET  /api/builder/work-events?from=&to=&source=
POST /api/builder/work-entries
POST /api/builder/external-project-refs
PATCH /api/builder/external-project-refs/[id]
POST /api/builder/contribution-requests
PATCH /api/builder/contribution-requests/[id]
GET  /api/invites/[token]
POST /api/invites/[token]
```

Notes:

- `/api/builder/work-entries` already exists; extend it rather than creating a
  duplicate namespace.
- `/api/builder/projects` remains canonical project creation for owned
  projects.
- `project_invites` can remain owner-to-contributor. Contribution requests are
  reverse direction and should be separate unless the current invite type is
  explicitly widened.
- Token endpoints must return public-safe data only and must not expose token
  hashes or raw provider payloads.

## Public Serialization Rules

- Do not expose RawWorkEvents publicly.
- Do not expose ContributionRequests publicly.
- Do not expose owner email.
- Do not expose unconfirmed contribution detail by default.
- Confirmed contributions may appear publicly only if:
  - the contributor chooses the WorkEntry/project context visibility, and
  - the canonical owner project visibility allows the relationship to be shown.
- Public text should say "confirmed by project owner", not "verified" unless a
  later policy defines verification.

## Implementation Phases

### Phase 0 - Align Join With Current Focus

- Remove join's vouch-token creation and vouch-first toast copy.
- Make join create the first WorkEntry from the parsed artifact.
- Persist raw input/parsed artifact as a private source packet, even if this is
  temporarily embedded on WorkEntry before RawWorkEvent exists.

### Phase 1 - Raw Events And Owner Heat Map

- Add RawWorkEvent service and schema.
- Have GitHub, MCP, CLI, and manual writes create RawWorkEvents.
- Build owner-only heat map from RawWorkEvents.
- Keep public page unchanged except for any existing WorkEntry rendering.

### Phase 2 - External Project Context

- Add ExternalProjectRef.
- Let join and `/app` mark work as "I contributed".
- Attach WorkEntries to ExternalProjectRef.
- Add owner-side queue for unlinked/external work.

### Phase 3 - Contribution Requests And Email Claim

- Add ContributionRequest with token hash/expiry.
- Send owner email through current email provider.
- Reuse invite/token route for claim review.
- Let owner claim/create canonical Project and confirm/decline contributor.

### Phase 4 - Confirmed Contribution Display

- Add owner/contributor visibility controls.
- Show confirmed contribution relationship in owner-side UI.
- Only then consider minimal public display on `/b/[handle]` and project
  drill-downs.

### Phase 5 - Better Extraction

- Group noisy GitHub commits into higher-signal entries.
- Add AI-assisted summary suggestions for MCP/CLI/manual events.
- Keep AI outputs reviewable and never let them overwrite provider facts.

## Acceptance Criteria

This spec is implementation-ready when:

- Join preserves a first work object as both source evidence and WorkEntry.
- GitHub/MCP/CLI/manual inputs can all feed a heat map through the same
  RawWorkEvent abstraction.
- Owned and contributed project contexts are distinct in data and UI.
- A contributed project can remain unclaimed without pretending the contributor
  owns it.
- A contributor can email a possible owner to claim/review the project.
- Email confirmation, project ownership claim, and contribution confirmation
  are separate statuses.
- Public serializers remain safe by default.
- No public browse/social/vouch-first surface is introduced.

## Current Implementation Notes

Status after the first implementation pass:

- `/join` creates a private first WorkEntry and RawWorkEvent/source packet.
- `/join` no longer creates or copies a vouch token.
- `/join` can mark work as `My project` or `I contributed`; contributed
  work creates an `ExternalProjectRef` instead of a canonical owned Project.
- GitHub normalizers create private RawWorkEvents for push, commit, and release
  activity while preserving existing WorkEntry extraction.
- MCP and CLI work-entry writes identify themselves and create private raw
  events through `/api/builder/work-entries`.
- `/api/builder/work-events` returns owner-only heat map data.
- `/api/builder/external-project-refs` and
  `/api/builder/contribution-requests` provide the private data foundation for
  contributor-to-owner request flow. Email sending and token review UX remain
  follow-up implementation.

## Open Product Questions

- Should `/join` ask "my project vs I contributed" before account creation or
  after account creation as a fast next action?
- Should unconfirmed contributions ever appear on a public page if the builder
  explicitly opts in, or should public display require owner confirmation?
- Should GitHub repo owner mismatch be used as a contribution inference, or
  should the builder always decide?
- Should accepted contribution confirmation create a collaborator invite record
  for compatibility with existing analytics, or should it write directly to
  Project collaborators?
