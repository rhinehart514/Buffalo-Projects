# DOMAIN.md

Domain rules for Buffalo Projects. Invariants, lifecycles, named
constants. The TypeScript in `apps/web/src/types/domain.ts` and the
Zod schemas in `@buffalo/schema` describe **shape**; this file
describes **rules**.

Format per entity:

1. ERD box — fields with type / PK / FK / nullable markers
2. **Invariants** — rules enforced in code; cite `file:line`
3. **Lifecycle** — state machine as arrows
4. **Constants** — named numbers with the reason they exist

If an invariant has no enforcement, it is a wish. Either add the code
or delete the line. TODOs below are kept honest — find the enforcer
or strike the rule.

---

## Entity map

```
                            ┌──────────────────────┐
                            │       Builder        │
                            │   (Profile + User)   │
                            └──────────┬───────────┘
                                       │ 1
            ┌──────────────┬───────────┼───────────┬──────────────┐
            │              │           │           │              │
            ∞              ∞           ∞           ∞              ∞
     ┌────────────┐ ┌────────────┐ ┌────────┐ ┌────────────┐ ┌─────────────┐
     │  Project   │ │   Vouch    │ │ Vouch  │ │Notification│ │GitHub link  │
     │            │ │            │ │ Token  │ │            │ │ (1:1 opt)   │
     └─────┬──────┘ └─────┬──────┘ └────────┘ └────────────┘ └─────────────┘
           │ 1            │ ∞
           │              │
   ┌───────┼───────┬──────┴───────┬───────────────┐
   │       │       │              │               │
   ∞       ∞       ∞              ∞               ∞
┌─────┐ ┌──────┐ ┌──────────┐ ┌──────────┐ ┌─────────────────┐
│Mile-│ │Work  │ │Evidence  │ │Skill     │ │ProofSuggestion  │
│stone│ │Entry │ │(embedded)│ │Evidence  │ │                 │
└─────┘ └──────┘ └──────────┘ └──────────┘ └─────────────────┘

  ┌──────────────────────┐         ┌──────────────────────┐
  │     Organization     │         │       Program        │
  │   (Discover side)    │         │ (posted opportunity) │
  └──────────┬───────────┘         └──────────────────────┘
             │ 1                           ▲ posted-by Builder
             ∞
  ┌──────────────────────┐
  │  Contact / Search    │ ──> Builder
  └──────────────────────┘
```

Cross-cutting: `Vouch` references both `Builder` and optionally
`Project`. `WorkEntry.source` may reference an external GitHub
commit/release SHA. `Program` is owned by the posting builder via
`postedBy` but is not nested under them.

---

## Builder

```
┌────────────────────────────────────────────────┐
│ Builder                                        │
│────────────────────────────────────────────────│
│ uid             PK    string                   │
│ handle          UQ    string  min(2)           │
│ name                  string                   │
│ email                 string                   │
│ track                 "builder" | "operator"   │
│ role                  "builder" | "admin"      │
│ mode                  "solo" | "alumni"        │
│ school                BuffaloSchool?  enum     │
│ schoolName            string?         freetext │
│ location              BuilderLocation?         │
│ lifecycleStatus       "student" | "alumni" |   │
│                       "non-student"  ?         │
│ avatarUrl             string?  url             │
│ oneLiner              string?                  │
│ bio                   string?                  │
│ githubUsername        string?  (1:1 GitHub)    │
│ linkedinProfile       LinkedInProfile?         │
│ privacy               ProjectPrivacy           │
│ showInDirectory       boolean?  default true   │
│ discovery             BuilderDiscoverySettings?│
│ publishedAt           Date?    null=draft      │
└────────────────────────────────────────────────┘
```

### Invariants

- `handle` is globally unique and case-insensitive. URL is `/b/[handle]`.
- `handle` is the only stable public identifier — never expose `uid`.
- A Builder with `publishedAt == null` MUST NOT appear in Discover search.
- A Builder with `showInDirectory === false` MUST NOT appear in Discover
  search regardless of `publishedAt`.
- A Builder cannot have two GitHub accounts linked. The pair
  `(githubUsername, uid)` is 1:1.
- `role = "admin"` is set manually in Firestore. There is no in-product
  promotion flow. Do not add one.
- `school` (`BuffaloSchool` enum) is the canonical anchor for
  `/at/[school]` routes; `schoolName` is the free-text the builder
  typed. Read paths normalize the legacy `school: string` field onto
  `schoolName` — do not backfill blindly.

### Lifecycle

```
signed_up → onboarding → unpublished_draft → published → (paused | active)
                                                  │
                                                  └──> admin can soft-delete
```

- `signed_up → onboarding`: account created, no handle yet.
- `onboarding → unpublished_draft`: handle claimed, at least one Project.
- `unpublished_draft → published`: builder ships `/b/[handle]` (sets
  `publishedAt`).
- `published → paused`: builder flips `showInDirectory = false`;
  Discover excludes. Page may still serve at `/b/[handle]` unless
  `privacy` is also flipped.

### Constants

- `MIN_HANDLE_LENGTH = 2` — schema minimum (`@buffalo/schema` profileSchema).
- `RESERVED_HANDLES` — handles colliding with route segments. **TODO:
  cite the enforcer in `services/` or `lib/handleValidation`.**

---

## Project

```
┌────────────────────────────────────────────────────┐
│ Project                                            │
│────────────────────────────────────────────────────│
│ id                  PK    string                   │
│ builderId           FK    → Builder.uid  required  │
│ slug                      string?                  │
│ title                     string  required         │
│ description               string  default=""       │
│ privacy                   enum    default=private  │
│                           private|link|public|     │
│                           encrypted                │
│ shareToken                string?  nanoid(21)      │
│ stage                     enum?   idea..scaling    │
│ category                  enum?   software..other  │
│ primarySkills             string[]?                │
│ proofStatements           string[]?                │
│ skillEvidence             SkillEvidence[]?         │
│ applicationAssets         {bullet, paragraph, …}?  │
│ evidenceBindings          { githubRepo?, … }?      │
│ projectUrl                string?  url             │
│ githubRepoUrl             string?  url             │
│ projectUrlStatus          "live"|"down"|"unknown"? │
│ coverImageUrl             string?  url             │
│ metricLabel/Value         string?  (one headline)  │
│ pageConfig                { showMetrics, … }?      │
│ collaborators             ProjectCollaborator[]?   │
│ collaboratorIds           string[]?  (denormalized)│
│ openRoles                 ProjectRole[]?           │
│ order                     number                   │
│ createdAt                 Date     required        │
│ lastActiveAt              Date     required        │
└────────────────────────────────────────────────────┘
```

### Invariants

- Every Project is owned by exactly one Builder (`builderId`, required).
  Co-builders are tracked as `ProjectCollaborator` in
  `Project.collaborators[]` with denormalized `collaboratorIds[]` for
  Firestore rule checks — they do NOT change `builderId`.
- `privacy` defaults to `"private"`. A Project is NOT publicly readable
  until `privacy ∈ {link, public}`. `encrypted` is for client-side-only
  blobs and MUST NOT be rendered server-side.
- The proof page `/b/[handle]/[project]` MUST 404 for
  `privacy=private` unless the requester is the owner, a collaborator,
  or an admin.
- `evidenceBindings.githubRepo` is the link key for incoming webhook
  deliveries. Two Projects MUST NOT bind the same repo for the same
  Builder.
- `lastActiveAt` is updated by: new Milestone, new WorkEntry, owner
  edit, GitHub webhook delivery. NOT by view count, NOT by Discover
  impressions. See [`lastActiveAt` is load-bearing](#cross-entity-rules).

### Lifecycle (privacy as state)

```
draft (private) ──> link-shared ──> public
        │              │              │
        └──────────────┴──────────────┘
              (can be reverted)
```

- A Project never auto-publishes. Owner action only.
- Reverting `public → private` is allowed; cached OG images may serve
  stale content up to `OG_CACHE_TTL_SECONDS`.

### Constants

- `OG_CACHE_TTL_SECONDS` — **TODO: confirm in `/api/og/*` headers.**
- `MAX_PRIMARY_SKILLS` — **TODO: confirm UI cap.**
- `MAX_EVIDENCE_ITEMS` — **TODO: confirm UI cap.**

---

## Milestone

Two shapes exist. This is real and intentional.

```
┌─────────────────────────────────┐    ┌─────────────────────────────────┐
│ ProjectMilestone (embedded)     │    │ Milestone (collection)          │
│─────────────────────────────────│    │─────────────────────────────────│
│ id?       string                │    │ id          PK   string         │
│ title     string  required      │    │ builderId   FK   → Builder.uid  │
│ note      string?               │    │ projectId   FK?  → Project.id   │
│ date      string  required      │    │ shipped     string              │
└─────────────────────────────────┘    │ learned     string              │
   on Project.milestones[] (legacy)    │ next        string              │
                                       │ source      "manual"|"github"|  │
                                       │             "agent-draft"       │
                                       │ sourceRef   string?  commit SHA │
                                       │ evidenceLinks string[]?         │
                                       │ photoUrls   string[]?           │
                                       │ metric      { label, value, … }?│
                                       │ comments    Comment[]           │
                                       │ agentDrafted boolean?           │
                                       │ publishedAt Date?  null=unpub.  │
                                       │ editDiffPct number?  0–1        │
                                       │ createdAt   Date                │
                                       └─────────────────────────────────┘
                                          builders/{uid}/milestones/{id}
```

### Invariants

- The platform Milestone (collection) is the load-bearing shape today.
  `ProjectMilestone` (embedded) survives on legacy projects.
- Webhook-created Milestones are **idempotent on `(projectId,
  sourceRef)`**. Re-delivery of the same commit MUST NOT create a
  duplicate. Established in commit `0fefb629`.
- A Milestone is render-visible on `/b/[handle]` iff `publishedAt !=
  null`. Owner controls publish via
  `/api/builder/me/milestones/[id]/publish` /
  `/unpublish`.
- A Milestone references the Project via `projectId`. If the Project
  is deleted, Milestones are deleted with it (cascading).
- `agentDrafted` + `editDiffPct` together let the UI show "AI draft,
  edited X%" — the field is honest about provenance, do not strip it.

### Lifecycle

```
GitHub commit tagged → webhook → upsert Milestone (idempotent, source=github)
Owner action          → create Milestone (source=manual)
Coach Agent           → enqueue agent.coach.draft → Milestone (source=agent-draft, agentDrafted=true)
```

### Constants

- `MILESTONE_COMMIT_TAG_PATTERN` — the tag prefix that promotes a
  commit to a Milestone (e.g. `[ship]`, `[milestone]`).
  **TODO: cite the parser in `services/normalizers/github.ts`.**

---

## WorkEntry

```
┌──────────────────────────────────────────────────┐
│ WorkEntry                                        │
│──────────────────────────────────────────────────│
│ id            PK    string                       │
│ builderId     FK    → Builder.uid                │
│ projectId     FK?   → Project.id                 │
│ source        enum  github_commit |              │
│                     github_release |             │
│                     manual                       │
│ githubData    { sha, repoName, repoUrl, … }?     │
│ annotation    string?  owner note                │
│ title         string                             │
│ visibility    "public" | "private"               │
│ dateKey       "YYYY-MM-DD" (grouping)            │
│ occurredAt    Date                               │
│ createdAt     Date                               │
└──────────────────────────────────────────────────┘
```

### Invariants

- `(projectId, source, githubData.sha)` is unique when
  `source != "manual"`. Webhook re-delivery does not duplicate.
- A `manual` WorkEntry has no `githubData.sha` and is owner-editable.
- A `github_*` WorkEntry is read-only in the UI; corrections require a
  new manual entry.

### Lifecycle

```
github_commit/release → webhook → upsert WorkEntry
manual                → owner edit → write WorkEntry
```

---

## Vouch + VouchToken

```
┌────────────────────────────────────┐    ┌────────────────────────────────┐
│ VouchToken                         │    │ Vouch                          │
│────────────────────────────────────│    │────────────────────────────────│
│ token         PK   string          │    │ id            PK   string      │
│ builderId     FK   → Builder.uid   │    │ builderId     FK   → Builder.uid│
│ createdAt     Date                 │ ──>│ projectId     FK?  → Project.id│
│ redeemedVouchId  string?           │    │ token         string           │
│ redeemedAt    Date?  null=pending  │    │ authorName    string? required │
│                                    │    │ authorRole    string?          │
│                                    │    │ relationship  string?          │
│                                    │    │ contribution  string?  ≤ 200ch │
│                                    │    │ outcome       string?  ≤ 300ch │
│                                    │    │ text          string?          │
│                                    │    │ createdAt     Date             │
│                                    │    │ completedAt   Date?            │
└────────────────────────────────────┘    └────────────────────────────────┘
       landing: /vouch/[token]                   created on redemption
```

### Invariants

- A Vouch is created ONLY by redeeming a VouchToken. There is no
  un-tokened vouch path.
- A VouchToken is single-use: `redeemedAt != null` blocks further use.
- `authorName` is supplied by the voucher at redemption time. It is
  trust-by-token, not trust-by-account.
- A Builder cannot self-vouch: the issuer of the token MUST NOT be the
  same as the redeemer. **TODO: confirm enforcement in
  `services/vouchService.ts` or `/api/vouch/[token]`.**
- Vouches displayed on `/b/[handle]` are ordered by `completedAt` desc.

### Lifecycle

```
issued ──> (redeemed → Vouch created, completedAt set)
   │
   ├──> expired       (if TTL is enforced, see Constants)
   │
   └──> revoked       (admin or issuer action)
```

### Constants

- `VOUCH_TOKEN_TTL_DAYS` — **TODO: confirm in vouchService. Reason
  to pin: most vouches land within 72h; longer TTL is stale-trust
  surface area.**
- `MAX_PUBLIC_VOUCHES_ABOVE_FOLD` — **TODO: confirm. Trust degrades
  visually past a small number on the proof page.**

---

## Organization (Discover)

```
┌────────────────────────────────────────────┐
│ Organization                               │
│────────────────────────────────────────────│
│ id           PK    string                  │
│ name               string                  │
│ slug         UQ    string                  │
│ type               OrgType?  accelerator|  │
│                              vc|employer|  │
│                              university|…  │
│ status             OrgStatus? pending|     │
│                              approved|     │
│                              active        │
│ logoUrl            string?  url            │
│ websiteUrl         string?  url            │
│ contactEmail       string?                 │
│ memberUids         string[]                │
│ createdBy          string                  │
│ createdAt          Date                    │
└────────────────────────────────────────────┘
       │ 1
       │ has many seats / contacts
       ∞
┌────────────────────────────────────────────┐
│ Contact (org → builder lookup)             │
│────────────────────────────────────────────│
│ id           PK    string                  │
│ orgId        FK    → Organization.id       │
│ builderId    FK    → Builder.uid (target)  │
│ initiatedBy        string  (org user uid)  │
│ at                 Date                    │
└────────────────────────────────────────────┘
```

### Invariants

- Discover search (`/discover/results`, `/discover/workspace`) MUST
  exclude Builders where `publishedAt == null` or `showInDirectory ==
  false`.
- Only Organizations with `status == "active"` can initiate Contact.
- A Contact write is **engineering substrate** for outcome-priced
  reach. Per `STRATEGY.md` the product is currently free forever for
  all org actions; Contact writes are the meter that could be turned
  on later. Search is free, Contact is free, but the entity semantics
  are preserved so a future flip needs no data migration.
- A Builder MUST be able to mark themselves "not discoverable" and
  disappear from Org search — owner-controlled gate beats org access.

---

## Program (posted opportunities)

```
┌────────────────────────────────────────────────┐
│ Program                                        │
│────────────────────────────────────────────────│
│ id            PK    string                     │
│ title               string                     │
│ summary             string                     │
│ url                 string  url                │
│ source              string  host domain        │
│ host                string?                    │
│ category            ProgramCategory  enum      │
│                     event|hackathon|cohort|    │
│                     internship|fellowship|     │
│                     grant|residency|conference│
│                     |competition|other         │
│ imageUrl            string?  url               │
│ startAt             string?  ISO datetime      │
│ endAt               string?  ISO datetime      │
│ location            string?  free text         │
│ placeSlug           string?  e.g. "buffalo"    │
│ tags                string[]?                  │
│ extractedBy         json-ld|og|ai|manual       │
│ confidence          number?  0–1 (ai only)     │
│ postedBy      FK    → Builder.uid              │
│ postedByHandle      string?                    │
│ createdAt           string  ISO                │
│ updatedAt           string?  ISO               │
└────────────────────────────────────────────────┘
```

### Invariants

- Posted via URL paste, normalized through `/api/programs/parse`.
  Extracted fields carry provenance via `extractedBy`. AI-extracted
  fields carry a `confidence` score; UI should reflect it.
- `placeSlug` is the link key into `/in/[place]` directory routes.
- A Program's `postedBy` is the canonical owner — edits go through
  that builder only.

---

## The artifact lifecycle

The **profile** at `/b/[handle]` is the product. Projects, Milestones,
WorkEntries, and Vouches all feed it. `/b/[handle]/[project]` is a
drill-down off the profile, not a peer surface. The cross-entity flow:

```
0. Builder claims handle → profile draft at /b/[handle]
1. Project created (privacy: private)
   └── owner adds title, link, evidence, optional GitHub binding
   └── OR the agent loop logs it: `buffalo push` from CLI, or
       Claude/Cursor via MCP, or GitHub commit webhook
2. Milestones + WorkEntries accrue against the project
   └── manual + webhook (idempotent on (projectId, source, sourceRef))
   └── roll up into the profile's aggregate signal
3. Owner hits Publish (privacy: public)
   └── /b/[handle]/[project] goes live as drill-down
   └── /b/[handle] reflects the new project in the profile
   └── lastActiveAt updated
4. Owner sends the profile link (the primary share unit)
   └── shareToken not required for public; required for link-only
5. Discover surfaces the profile to orgs
   └── Builder must be publishedAt != null AND showInDirectory == true
6. Past collaborator redeems VouchToken
   └── Vouch created, ordered desc on the profile by completedAt
   └── strengthens profile-level trust signal
7. (Engineering substrate, not currently priced) Org writes Contact
   → outreach to the builder. See Organization invariants.
```

If a feature can't be plotted on this arc, it probably shouldn't ship
this quarter. The profile is the unit; everything else feeds it.

---

## Cross-entity rules

- **Cascade deletes.** Deleting a Builder cascades to: Projects,
  Milestones, WorkEntries, Vouches, VouchTokens, Notifications,
  Programs they posted. Org Contacts referencing a deleted Builder are
  tombstoned, not deleted (audit trail). **TODO: confirm in admin
  delete flow.**
- **Idempotency keys.** All webhook-driven writes (GitHub
  commit/release → Milestone, WorkEntry) MUST use a stable idempotency
  key derived from `(projectId, source, sourceRef)`. Established
  pattern: commit `0fefb629`.
- **Public read surface.** The set of fields exposed by
  `/api/builders/[handle]` is the public contract. Adding a field to
  the Builder schema does NOT make it public — it MUST be explicitly
  added to the public serializer. Default = private.
- **`lastActiveAt` is load-bearing.** Discover ranking, decay scoring,
  and the "active" badge depend on it. Anything that writes to a
  Project should update `lastActiveAt`. Do not let it drift.

---

## Legacy names still load-bearing

Names that reference deleted scope but whose code is alive. Listed so
nobody chases a ghost — and so a future rename has a checklist.

| Field / file | Where it's read or written | What to know |
| --- | --- | --- |
| `CachedScores.cohort_readiness` | `services/scoring.ts`, `/api/builder/scores` | One of six scores actively computed. Renaming requires updating the score writer + the public surface. |
| `email.coachDrafts` on `NotificationPreference` | `/api/builder/me/notifications`, `lib/unsubscribeToken.ts`, `services/notifications/dispatcher.ts` | Coach Agent product chrome was removed; the `agent.coach.draft` queue topic + this preference flag are still in flight. |
| `NotificationPreference.sms`, `.quietHours` | `services/notifications/dispatcher.ts`, `services/notifications/preferences.ts`, `/api/builder/me/notifications` | Twilio sender removed; preference branches still type-checked and read. Don't drop from the type without rewriting the dispatcher. |
| `Builder.evidenceTrack` | `/api/builder/me/page-strength`, `/api/builders/[handle]` | Renames "code/product/content/service/impact" track. Publicly serialized. |

Rule: if you touch one of these names, rewrite the consumer in the same
session. Don't half-rename.

The four field renames above (`cohort_readiness`, `coachDrafts`, `sms`,
`evidenceTrack`) are **post-launch** work. They rename
Firestore-stored fields, so a clean rename needs: writer update, reader
update, public-serializer update, a read-compat shim for the old key,
and a backfill of existing documents. Don't start any of that pre-launch.

`services/acceleratorService.ts` was renamed and removed in commit
`74d4e925`. Domain types live at `apps/web/src/types/domain.ts`.

---

## What this file is NOT

- Not a schema. `apps/web/src/types/domain.ts` and
  `@buffalo/schema` are the schema.
- Not a sitemap. `CLAUDE.md` is the sitemap and route contract.
- Not a changelog. `git log` is the changelog.
- Not a vision doc. There is no vision doc.
