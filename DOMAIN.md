# DOMAIN.md

Domain rules for Buffalo Projects. TypeScript and Zod describe shape;
this file describes rules, lifecycles, and known drift.

Status: implementation reference for inherited software, reconciled
2026-08-11. This file does not define the current public offer. Buffalo Projects
Incubator is interest intake only; no incubator is active and no dates are announced. Terms
such as application, membership, matching, weekly session, speaker, record,
and waitlist below name stored code concepts, not current community promises.
`POSITIONING.md` owns public language and `STRATEGY.md` owns current scope.

Shape sources:

- `apps/web/src/types/domain.ts`
- `packages/schema/src/index.ts`
- service modules in `apps/web/src/services/`
- public route serializers under `apps/web/app/(public)/b/[handle]`
- public API serializers under `apps/web/app/api/builders/*`

## Object model (canonical: objects · views · attributes)

This table is the single source of truth for what is a *thing* in this
product. Every other doc (`structure.md` core nouns, `WORK-SPEC.md` object
model, the MCP tool surface, nav labels) is a **projection of this** — if
one disagrees, this wins, and the other should be corrected, not patched
with an override sentence. The recurring IA failure here was ranking a
view (Record) and two attributes (Actor, Source) alongside real objects;
this table exists to stop that.

**Objects** — stored, with their own identity and lifecycle. The only
things that get a store, an ID, and a place in the entity map.

| Object | Store / anchor | One-line role |
| --- | --- | --- |
| `Builder` | `builders/{uid}` | The person/account. **The home object.** |
| `Cohort` | `cohorts/{id}` | A stored room from the previous cohort product. One cohort = one room, with no nested pods. It does not represent the planned Incubator until deliberately used for that purpose. |
| `Membership` | `memberships/{builderId}` | An inherited application/placement record. Doc id = builderId (**idempotent - one per builder at a time**); `cohortId` is null until assigned. Current interest intake must not be described publicly as membership or selection. |
| `CohortSession` | `cohorts/{id}/sessions/{sid}` | An operator-written stored session with an optional embedded Speaker. No weekly cadence or speaker is currently promised. |
| `Project` | `builderId`-owned | The unit of meaning; container that clusters work + framing + evidence. |
| `WorkEntry` | `builders/{uid}/...` | **The atomic unit.** One shipped thing, carrying an actor + source. The *one* stored log shape. |
| `Vouch` (+ `VouchToken`) | token-issued | A named witness's attestation, scoped to a builder or project. |
| Substrate: `RawWorkEvent`, `ExternalProjectRef`, `ContributionRequest`, `CohortWaitlist` | private | Owner-only plumbing behind ingestion, contributed work, and pre-launch waitlist capture. |

**Views** — renderings or derivations of the objects above. They have **no
canonical store of their own** and must never be added to the entity map
or ranked as core nouns.

| View | Derived from | Note |
| --- | --- | --- |
| **Record** | `Builder` + public `WorkEntry`s + `Vouch`es | The sendable page `/b/[handle]`. The home **view**, not the home object. |
| **JSON twin** | same as Record | `/b/[handle]/json` — the machine rendering. |
| **Velocity** | `WorkEntry`s | Computed summary by source/active-day. |
| **Milestone** | a `WorkEntry` carrying a `narrative` | A *variant view* of WorkEntry, **not a separate object.** See §Milestone. |
| **Resume-brief / Evidence-graph / Match-packet** | objects above | Agent-built derivations (MCP). Generated, not stored as truth. |

**Attributes** — fields on an object. Never promote these to objects or
core nouns.

| Attribute | Lives on | Note |
| --- | --- | --- |
| `actor` | `WorkEntry` (derived from `source`) | Who/what produced the entry (you / GitHub / CLI / agent). Visible, but a field. |
| `source` / provenance | `WorkEntry` | Permitted values are `WorkEntrySource` (domain.ts, authoritative): GitHub (`github_commit \| github_release \| github_pr \| github_issue`), first-party (`manual \| mcp \| cli \| agent`), ingestion (`rss \| webhook \| calendar \| linear`); not all are wired to live ingestion. |
| `narrative` (shipped/learned/next) | `WorkEntry` | What makes an entry "milestone-grade." |
| `visibility` / `privacy` | Builder / Project / WorkEntry | Per-object; default private. |
| `theme` | `Builder` | Presentational only; deliberately absent from the JSON twin. |
| `signals` (`MatchSignals`) | `Membership` (seeded from `Builder.matchSignals` at apply, then editable) | `stuckOn` / `currentBuild` / `wantToLearnNext` / `skillLevel`. Per-cohort — what you're stuck on changes cohort to cohort. A field, not an object. |
| `speaker` (`Speaker`) | `CohortSession` | Embedded `{name, didIt, source, url}`. Only ever a real person an operator adds — **never a stored collection, never fabricated.** |

## Entity Map

```text
Builder
  has many Projects
  has many WorkEntries        (a "milestone" is a WorkEntry with a narrative)
  has many Vouches
  has many VouchTokens
  has at most one Membership   (memberships/{builderId}, idempotent)
  has optional GitHub/LinkedIn/API-key source state

Cohort                         (inherited cohort-operation object)
  has many Memberships          (via Membership.cohortId)
  has many CohortSessions       (cohorts/{id}/sessions/*)
  is operator-created; all writes server-side (admin SDK), client writes denied

Membership
  belongs to one Builder        (doc id = builderId)
  belongs to zero-or-one Cohort (null while status = applied)
  carries MatchSignals (per-cohort)

CohortSession
  belongs to one Cohort
  embeds an optional Speaker    (a field, not a stored object)

(Cohort/Membership do NOT yet link to WorkEntry/Project — work is builder-
 individual, the cohort is group-level; cross-linking "work done during cohort X"
 does not exist yet. The matcher is deterministic, not LLM-backed.)

Project
  belongs to one Builder
  can have collaborators
  can have WorkEntries, Evidence, Vouches, Metrics

WorkEntry
  belongs to one Builder
  optionally belongs to one Project
  comes from manual, GitHub, MCP, CLI, or agent sources
  milestone-grade iff it carries a narrative (shipped/learned/next)

(Milestone is NOT a separate live store. The legacy `Milestone` collection
 and its `Milestone` interface are orphaned dead code held for a deletion
 pass — see §Milestone. Do not add it back to this map.)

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

## Ubiquitous language & bounded contexts

The one vocabulary, shared by code, docs, and conversation. The object model
above is the noun anchor; this section adds the contexts those nouns live in,
the agreed word for each concept (and the aliases that must collapse into it),
and the three naming rules. When code and this section disagree, this wins and
the code is corrected — not patched with a synonym.

**The naming rules (enforce going forward):**

1. **Components are named for what they render**, not for an internal metaphor.
   "SendButton", not "CatchButton"; "ProvenanceSummary", not
   "ProvenanceReadiness". Brand gestures (Catch, Reveal, Settle) may keep their
   name *in the motion layer* but must be defined in a header comment.
2. **One verb per action across all three front doors** (web UI, CLI, MCP). The
   same action never has two names. See the verb table below.
3. **Views are never named or stored like objects.** `Record`, `JSON twin`,
   `Velocity`, `Milestone` are views/derivations — they never get a store, an
   entry in the entity map, or an object-shaped name.

**Bounded contexts** — the product divides into six. Each owns its entities and
the routes/services under it; cross-context talk goes through the entity, not a
shared mutable.

| Context | Entities | Responsibility |
| --- | --- | --- |
| **Identity** | `Builder` | The person/account, handle, auth. |
| **Work Record** | `Project`, `WorkEntry`, `RawWorkEvent` (+ source ingestion: GitHub/Linear/RSS/Calendar) | Capture, store, and render shipped work. The `Record`/`JSON twin` are its views. |
| **Trust** | `Vouch`, `VouchToken` | Named-witness attestations. |
| **Cohort** | `Cohort`, `Membership`, `CohortSession`, `Speaker`, `MatchSignals` | Inherited matched-room, session, and intake implementation. It is not the current Incubator social contract. |
| **Routing** | `Opportunity` (corpus) + match proposals | Route a builder to fitting Buffalo opportunities. |
| **Operator** | (cuts across) | The admin console: cohort ops, vouch moderation, opportunity proposals. |

The web UI, CLI, and MCP are **delivery channels** over these contexts, not
contexts themselves — which is why their verbs must agree.

**Glossary — canonical term · collapse these aliases:**

| Canonical | Means | Aliases to retire |
| --- | --- | --- |
| **Opportunity** | A public item in the routed corpus (grant, program, event, hackathon). | `target` (decided 2026-06-24: "opportunity" is canonical everywhere; "target" is retired, internal matcher-math only). |
| **WorkEntry** | The atomic log unit: one shipped thing (actor + source + date). | `milestone` (a WorkEntry **with a `narrative`** is milestone-grade — a view, not a separate store), bare "log entry". |
| **log** (verb) | Persist work to the record. | `save_work` / `save` (decided 2026-06-24: **`log`** is the canonical persist verb across CLI/MCP/UI). |
| **Record** | The sendable page `/b/[handle]` + its JSON twin. A **view** of Builder + public WorkEntries + Vouches. | "profile", "velocity page" — and never treat it as a stored object. |
| **MatchSignals** | The four per-cohort fields on a Membership (stuckOn / currentBuild / wantToLearnNext / skillLevel). | bare "signals", "metadata". |

**Rename ledger — decided, with migration status:**

- **DONE (2026-06-24, this pass):** `ProvenanceReadiness` → `ProvenanceSummary`;
  `CoreObjectFrame` → `ObjectCard`; `TheField` → `AmbientField`. Zero-behavior
  component renames (internal only, no data/API contract).
- **DECIDED, PENDING migration (deferred — touches public surfaces, needs
  deprecation aliases):**
  - `target` → `opportunity` across `/api/targets`, MCP `buffalo_match_targets`
    → `buffalo_match_opportunities`, and `opportunity*Service` internals. The
    MCP surface currently ships BOTH `match_targets` and `list_opportunities`
    for one corpus — the clearest drift; reconcile to "opportunity".
  - `save_work` → `log_work` (MCP), CLI/UI persist verb → "log".
- **LOAD-BEARING legacy (rename only inside a focused migration — see §Legacy
  Names):** `proofStatements`, `evidenceTrack`, `coachDrafts`. The runtime
  systems they were named for are gone; the field names persist in
  serializers/readers. UI copy already says "work", never "proof".
- **DEAD CODE to delete:** the orphaned `Milestone` collection + `Milestone`
  interface, and the `workEntryService` / `workLogService` split (pick one).

## Company Context

The current public offer is Buffalo Projects Incubator interest intake for a
planned free, in-person 12-person working incubator that helps people move an
idea, project, or practical problem forward. No dates are announced and no
incubator is active. The stored cohort and record entities in this file
come from earlier product directions and must not be presented as a required
participant experience. See `MISSION.md`, `POSITIONING.md`, `STRATEGY.md`, and
`COMPANY-THESIS.md`.

Builder, Project, WorkEntry, Vouch, source-ingestion, Cohort, Membership, and
CohortSession remain real implementation entities. Their technical existence
does not make proof records, applications, matching, weekly sessions, or
speaker programming part of the current offer.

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

Sources — permitted values are `WorkEntrySource` in
`apps/web/src/types/domain.ts` (authoritative; not all have live
ingestion wired):

- GitHub: `github_commit`, `github_release`, `github_pr`, `github_issue`
- First-party: `manual`, `mcp`, `cli`, `agent`
- Ingestion: `rss`, `webhook`, `calendar`, `linear`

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

## Removed Systems

Removed end to end in `c12f2461` (2026-06-16) — services, API routes,
score-decay / score-snapshot crons, and tests: **scoring** (including
`CachedScores` / `cohort_readiness`, now fully gone — zero code
references), the **proof-suggestion** and **product-judgment** runtime,
and the **follow / social** system. Partial scope to keep straight: the
proof *runtime* is gone, but proof *vocabulary* (`ProofSuggestion` /
`proofStatements` type and field names) still load-bears in `packages/*`
and UI internals — see the legacy table below. UI copy says "work,"
never "proof."

## Legacy Names Still Load-Bearing

Do not rename these casually:

| Name | Why it remains |
| --- | --- |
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
