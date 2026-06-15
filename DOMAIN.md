# DOMAIN.md

Domain rules for Buffalo Projects. TypeScript and Zod describe shape;
this file describes rules, lifecycles, and known drift.

Shape sources:

- `apps/web/src/types/domain.ts`
- `packages/schema/src/index.ts`
- service modules in `apps/web/src/services/`
- public route serializers under `apps/web/app/(public)/b/[handle]`
- public API serializers under `apps/web/app/api/builders/*`

## Entity Map

```text
Builder
  has many Projects
  has many Milestones
  has many WorkEntries
  has many Vouches
  has many VouchTokens
  has optional GitHub/LinkedIn/API-key source state

Project
  belongs to one Builder
  can have collaborators
  can have Milestones, WorkEntries, Evidence, Vouches, Metrics

WorkEntry
  belongs to one Builder
  optionally belongs to one Project
  comes from manual, GitHub, MCP, CLI, or agent sources

Milestone
  belongs to one Builder
  optionally belongs to one Project
  can be manual, GitHub-derived, or agent-drafted

VouchToken
  belongs to one Builder
  optionally targets one Project
  redeems into one Vouch

Organization / Discover substrate
  remains in code for future org workflows
  public discovery UI is not part of current launch

Program
  API is paused
  UI is deleted/deferred
```

## Company Context

Buffalo Projects is building the execution layer for Buffalo's startup
ecosystem.

The current domain starts with Builder, Project, WorkEntry, Milestone,
Vouch, and source ingestion. These remain the launch-critical entities.

Future ecosystem surfaces may introduce event, opportunity, bounty,
sponsor, mentor, or program-adjacent concepts. Do not overload existing
entities casually.

Before adding new entity families, answer:

- Does this strengthen builder activation, work logging, event
  continuity, validation, ecosystem data, or opportunity routing?
- Is this an owned product primitive or a GTM artifact?
- Does it need persistent storage, or can it be a generated/public
  artifact?
- What privacy boundary applies?
- Does this accidentally create social feed, passive event calendar, or
  generic directory behavior?

Work remains the first durable ecosystem primitive.

## Builder

Builder is the profile/user entity for a Buffalo Projects work velocity
record.

Core fields:

- `uid`: Firebase Auth uid. Server/internal identifier.
- `handle`: public URL key for `/b/[handle]`.
- `name`, `email`, `role`, `track`, `mode`, `tags`.
- `privacy`: profile reachability state.
- `shareToken`: token for link-only profile access.
- `school` / `schoolName` / `location`: Buffalo identity fields.
- `githubUsername`, `githubStats`, `githubSyncRepos`, `githubAutoLog`.
- `linkedinProfile`.
- `discovery`: owner-controlled org discovery settings.
- `showInDirectory`: legacy/discovery visibility gate.
- `evidenceTrack`: active legacy naming-debt field.

Rules:

- `handle` is the stable public identifier. Do not expose `uid` in
  public URLs or public serializers.
- Handles are lowercase, URL-safe, globally unique in practice, and
  checked against `RESERVED_HANDLES` in `apps/web/src/lib/handle.ts`.
- Public reads must strip server-only fields such as GitHub access
  tokens and API key hashes.
- Adding a Builder field does not make it public. Public exposure must
  be explicit in the public serializer.
- `role = "admin"` is not self-serve. Do not add an in-product admin
  promotion flow.
- Builder discovery is builder-controlled. If a builder opts out, org
  reach loses.

Known default drift:

- `createBuilder` in `domainService.ts` sets `privacy: "public"` and
  discovery disabled.
- `/api/auth/join` currently writes the Builder document directly with
  `privacy: "private"`.
- `getBuilderByHandle` treats missing legacy privacy as public unless
  `profilePublic === false`.

Do not touch onboarding/profile privacy without reconciling those paths.

Lifecycle:

```text
auth user created
-> builder document created
-> handle exists
-> first project/work object exists
-> profile reachable if privacy allows
-> projects become visible only by project privacy
```

## Project

Project is the main work object. It belongs to exactly one Builder.
Collaborators do not change ownership.

Core fields:

- `id`, `builderId`, `slug`, `title`, `description`.
- `privacy`: `private | link | public | encrypted`.
- `shareToken`: generated for link mode.
- `stage`, `category`, `primarySkills`, `currentAsk`.
- `proofStatements`, `skillEvidence`, `evidenceBindings`.
- `projectUrl`, `githubRepoUrl`, `coverImageUrl`.
- `metricLabel`, `metricValue`, `applicationAssets`.
- `collaborators`, `collaboratorIds`, `openRoles`.
- `createdAt`, `lastActiveAt`, `order`.

Rules:

- Every Project has one owner Builder via `builderId`.
- Collaborators are secondary access participants.
- `private` projects are owner/collaborator/admin only.
- `link` projects require the correct share token.
- `public` projects can render on public work surfaces.
- `encrypted` content must not be server-rendered as readable content.
- GitHub repo bindings must not create duplicate webhook targets for
  the same builder/project scope.
- Project activity updates `lastActiveAt`. Views and impressions do not.

Known default layering:

- Zod schema default: `private`.
- `projectService.createProject` default: `private`.
- `/api/builder/projects` adapter default when omitted: `link`.

If changing publish/privacy behavior, update all three layers and tests.

Lifecycle:

```text
created
-> private draft or link draft
-> owner enriches with evidence/source bindings
-> publish sets public or link visibility
-> project appears on /b/[handle] when visible
-> project drill-down serves at /b/[handle]/[project]
```

## WorkEntry

WorkEntry is the log item: what happened, when, from what source.

Sources:

- `manual`
- `github_commit`
- `github_release`
- `mcp`
- `cli`
- `agent`

Rules:

- A WorkEntry belongs to one Builder and may belong to one Project.
- A WorkEntry may also belong to an `ExternalProjectRef` when the builder
  contributed to a project they do not own.
- New manual, join, MCP, and CLI WorkEntries are private by default.
  Visibility is separate from contribution confirmation.
- GitHub-derived entries must be idempotent on stable provider data.
- Manual entries are owner-editable.
- GitHub entries should preserve provider facts; corrections happen
  through annotation or a new manual entry.
- Public work logs must filter private project-linked entries.
- `rawEventIds` points to private RawWorkEvents. Do not serialize raw
  events publicly.

## RawWorkEvent

RawWorkEvent is the private source packet behind the work log and
owner-side activity heat map. It records source activity before or while
the product extracts a readable WorkEntry.

Sources:

- `github_push`
- `github_commit`
- `github_release`
- `mcp_call`
- `cli_push`
- `manual`
- `artifact_parse`

Rules:

- RawWorkEvents are private owner/admin substrate.
- Idempotency is `(builderId, source, sourceRef)`.
- Provider facts may be summarized, but the stored provider data must be
  sanitized before write.
- Owner-side heat maps count RawWorkEvents by `dateKey`.
- Public pages and `/api/builders/*` must not expose RawWorkEvents.

## ExternalProjectRef And ContributionRequest

ExternalProjectRef is a contributor-scoped project context for work the
builder does not own. It is not a canonical Project until an owner claims
or creates that project.

ContributionRequest is the private requester-to-owner review flow.

Rules:

- A contributed project context can stay unclaimed indefinitely.
- Email token access confirms inbox access only; it does not verify a
  contribution.
- Only owner acceptance can move a contribution to
  `contribution_confirmed`.
- Unconfirmed contribution detail is owner-side/private by default.
- Requester writes live under `/api/builder/contribution-requests`.
- Token review should reuse invite/join surfaces; do not add public
  browse or social surfaces for contribution claims.

## Milestone

Milestone is a higher-signal narrative unit: shipped, learned, next.

> **Storage convergence (complete):** `WorkEntry` is the **one stored
> shape**. A "milestone" is now a narrative-bearing `WorkEntry` (carrying a
> `narrative` of shipped/learned/next) read through `workLogService`, not a
> separate persisted collection. The standalone milestone routes/service/
> rules are dead code held for sign-off (`workEntryService.ts` vs
> `workLogService.ts`) — confirm before extending anything milestone-named.
> The rules below describe the milestone *concept* as it lives on a
> WorkEntry.

Rules:

- A Milestone belongs to one Builder and may belong to one Project.
- It can be manual, GitHub-derived, or agent-drafted.
- Published milestones render publicly; unpublished milestones stay
  owner-side.
- Agent-drafted milestones need review before they become public trust
  evidence.
- GitHub promotion must be idempotent on `(projectId, source, sourceRef)`.

## Vouch And VouchToken

A vouch is trust evidence from someone who worked with or observed the
builder.

Rules:

- Vouch requests are token-based.
- `VouchToken` is the public opaque URL key for `/vouch/[token]`.
- A token redeems into at most one completed vouch.
- Vouches can target the Builder overall or a specific Project.
- Public serializers must not leak token secrets.
- Vouches support the work velocity record; they should not outrank
  shipped work.

## Discovery, Organization, And Program Substrate

Discovery and Programs are not current public UI surfaces.

Current truth:

- `/discover` UI is deleted/deferred.
- `/programs` UI is deleted/deferred.
- `/app/discover` and `/app/programs/new` are deleted/deferred.
- Public browse directories `/in/*`, `/at/*`, and `/example*` are
  deleted/deferred.
- `/api/discover/search`, `/api/discover/parse-query`, and
  `/api/discover/org/signup` return paused responses.
- Some org/contact/settings/MCP discovery routes and services remain as
  substrate.
- `/api/programs/*` returns paused responses.

Rules:

- Do not rebuild UI around these substrates without strategy approval.
- Builder discovery settings remain owner-controlled.
- Contact/search event writes are future monetization substrate, not
  current pricing.

## Privacy And Public Read Rules

Privacy is two-tier:

1. Profile reachability: whether `/b/[handle]` can be opened.
2. Content visibility: which projects, work entries, milestones, and
   vouches render inside that profile.

Rules:

- A reachable profile must not imply all content is public.
- Project-linked public data must respect project visibility.
- Link-only content requires a matching token.
- Public API responses under `/api/builders/*` must be safe by default.
- Owner APIs under `/api/builder/*` can return owner-private fields
  only after auth checks.

## Webhooks And Source Ingestion

Rules:

- Webhook deliveries need stable idempotency keys.
- GitHub sync can create WorkEntries and enqueue agent draft work.
- Queue topics can remain for backend compatibility, including
  `agent.coach.draft`; do not turn them into new product chrome.
- Source ingestion should improve the work velocity record, not create a
  separate activity feed.

## Legacy Names Still Load-Bearing

Do not rename these casually:

| Name | Why it remains |
| --- | --- |
| `CachedScores.cohort_readiness` | Scoring writes and reads it. Firestore-stored. |
| `NotificationPreference.email.coachDrafts` | Notification routes and unsubscribe mapping depend on it. |
| notification `sms` / `quietHours` branches | Dispatcher/preferences code still type-checks and reads them. |
| `Builder.evidenceTrack` | Page-strength and public builder serializers use it. |
| `ProofSuggestion` / `proofStatements` names | Code still uses proof vocabulary internally. UI copy should still say work. |

A clean rename needs writer updates, reader updates, serializer updates,
read-compat shims, tests, and a backfill plan.

## Cross-Entity Rules

- Builder delete must clean up owned private data or tombstone anything
  kept for audit.
- Public serializers must be reviewed whenever entity shape changes.
- `lastActiveAt` is ranking/freshness-sensitive.
- Project ownership and collaborator access must stay separate.
- Programs and generic discovery cannot become product surface through
  incidental API work.

## What This File Is Not

- Not a schema.
- Not a sitemap.
- Not a roadmap.
- Not a changelog.
