# DOMAIN.md

Domain logic for Buffalo Projects. Invariants, lifecycles, and named
constants. The Zod schemas in `@buffalo/schema` describe **shape**;
this file describes **rules**.

Format per entity:
1. ERD box (fields with type / PK / FK / nullable markers)
2. **Invariants** — rules enforced in code, cite `file:line`
3. **Lifecycle** — state machine as arrows
4. **Constants** — named numbers with the reason they exist

If an invariant has no enforcement, it is a wish. Either add the code
or delete the line.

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

                            ┌──────────────────────┐
                            │     Organization     │   (Discover side)
                            └──────────┬───────────┘
                                       │ 1
                                       ∞
                            ┌──────────────────────┐
                            │  Contact / Search    │ ──> Builder
                            └──────────────────────┘
```

Cross-cutting: `Vouch` references both `Builder` and optionally `Project`.
`WorkEntry.source` may reference an external GitHub commit/release SHA.

---

## Builder

```
┌────────────────────────────────────────────────┐
│ Builder                                        │
│────────────────────────────────────────────────│
│ id              PK    string                   │
│ handle          UQ    string  min(2)           │
│ name                  string                   │
│ email                 string                   │
│ role                  "builder" | "admin"      │
│ mode                  "solo" | "alumni"        │
│ avatarUrl             string?  url             │
│ oneLiner              string?                  │
│ bio                   string?                  │
│ school                string?                  │
│ githubLogin           string?  (1:1 GitHub)    │
│ linkedInId            string?  (1:1 LinkedIn)  │
│ publishedAt           Date?    null=draft      │
└────────────────────────────────────────────────┘
```

### Invariants

- `handle` is globally unique and case-insensitive. URL is `/b/[handle]`.
- `handle` is the only stable public identifier — never expose `id`.
- A Builder with `publishedAt == null` MUST NOT appear in Discover search.
- A Builder cannot have two GitHub accounts linked. The pair
  `(githubLogin, builderId)` is 1:1.
- `role = "admin"` is set manually in Firestore. There is no in-product
  promotion flow. Do not add one.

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
- `published → paused`: builder hides profile; Discover excludes.

### Constants

- `MIN_HANDLE_LENGTH = 2` — schema minimum (`@buffalo/schema` profileSchema).
- `RESERVED_HANDLES = [admin, api, app, b, discover, ...]` — handles that
  collide with route segments. **TODO: cite enforcer.**

---

## Project

```
┌────────────────────────────────────────────────────┐
│ Project                                            │
│────────────────────────────────────────────────────│
│ id                  PK    string                   │
│ builderId           FK    → Builder.id  required   │
│ slug                      string?                  │
│ title                     string  required         │
│ description               string  default=""       │
│ privacy                   enum    default=private  │
│                           private|link|public|     │
│                           encrypted                │
│ stage                     enum?   idea..scaling    │
│ category                  enum?   software..other  │
│ templateType              enum?                    │
│ primarySkills             string[]?                │
│ proofStatements           string[]?                │
│ skillEvidence             SkillEvidence[]?         │
│ evidence                  ProjectEvidence[]?       │
│ milestones                ProjectMilestone[]?      │
│ evidenceBindings          { githubRepo?, ... }     │
│ projectUrl                string?  url             │
│ githubRepoUrl             string?  url             │
│ coverImageUrl             string?  url             │
│ metricLabel/Value         string?  (one headline)  │
│ createdAt                 Date     required        │
│ lastActiveAt              Date     required        │
└────────────────────────────────────────────────────┘
```

### Invariants

- Every Project is owned by exactly one Builder (`builderId`, required).
  Co-builders are tracked separately as `ProjectCollaborator`, not by
  changing `builderId`.
- `privacy` defaults to `"private"`. A Project is NOT publicly readable
  until `privacy ∈ {link, public}`. Encrypted is for client-side-only
  blobs and MUST NOT be rendered server-side.
- The proof page `/b/[handle]/[project]` MUST 404 for `privacy=private`
  unless the requester is the owner or admin.
- `evidenceBindings.githubRepo` is the link key for incoming webhook
  deliveries. Two Projects MUST NOT bind the same repo for the same
  Builder.
- `lastActiveAt` is updated by: new Milestone, new WorkEntry, owner
  edit, GitHub webhook delivery. NOT by view count, NOT by Discover
  impressions.
- `milestones` and `evidence` are embedded arrays. They are NOT a
  separate collection at the schema level. See WorkEntry for the
  collection-shaped sibling.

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

- `OG_CACHE_TTL_SECONDS = ?` — **TODO: confirm in `/api/og/*`.**
- `MAX_PRIMARY_SKILLS = ?` — **TODO: confirm UI cap.**
- `MAX_EVIDENCE_ITEMS = ?` — **TODO: confirm UI cap.**

---

## Milestone

Two shapes exist. This is real and intentional.

```
┌─────────────────────────────────┐    ┌─────────────────────────────────┐
│ ProjectMilestone (embedded)     │    │ Milestone (collection)          │
│─────────────────────────────────│    │─────────────────────────────────│
│ id?       string                │    │ id          PK   string         │
│ title     string  required      │    │ projectId   FK   → Project.id   │
│ note      string?               │    │ builderId   FK   → Builder.id   │
│ date      string  required      │    │ source      enum github|manual  │
└─────────────────────────────────┘    │ sourceRef   string  commit SHA  │
   embedded in Project.milestones[]    │ title       string              │
                                       │ occurredAt  Date                │
                                       └─────────────────────────────────┘
                                          standalone, written by webhook
```

### Invariants

- `ProjectMilestone` (embedded) is owner-authored, free-form.
- `Milestone` (collection) is created by the GitHub webhook handler from
  tagged commits.
- Webhook-created Milestones are **idempotent on `(projectId, sourceRef)`**.
  Re-delivery of the same commit MUST NOT create a duplicate. Established
  in commit `0fefb629`.
- A Milestone references the Project via `projectId`. If the Project is
  deleted, Milestones are deleted with it (cascading).

### Lifecycle

```
GitHub commit tagged → webhook → upsert Milestone (idempotent)
Owner action          → append to Project.milestones[]
```

### Constants

- `MILESTONE_COMMIT_TAG_PATTERN = ?` — **TODO: cite the parser. The tag
  prefix that promotes a commit to a Milestone (e.g. `[milestone]`).**

---

## WorkEntry

```
┌──────────────────────────────────────────┐
│ WorkEntry                                │
│──────────────────────────────────────────│
│ id            PK    string               │
│ projectId     FK    → Project.id         │
│ builderId     FK    → Builder.id         │
│ source        enum  github_commit |      │
│                     github_release |     │
│                     manual               │
│ sourceRef     string? (SHA / tag / null) │
│ title         string                     │
│ body          string?                    │
│ occurredAt    Date                       │
└──────────────────────────────────────────┘
```

### Invariants

- `(projectId, source, sourceRef)` is unique when `source != "manual"`.
  Webhook re-delivery does not duplicate.
- A `manual` WorkEntry has `sourceRef == null` and is owner-editable.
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
┌─────────────────────────────────────┐    ┌────────────────────────────────┐
│ VouchToken                          │    │ Vouch                          │
│─────────────────────────────────────│    │────────────────────────────────│
│ id            PK   string           │    │ id            PK  string       │
│ builderId     FK   → Builder.id     │    │ builderId     FK  → Builder.id │
│ projectId     FK?  → Project.id     │ ──>│ projectId     FK? → Project.id │
│ issuedAt      Date                  │    │ authorName    string  required │
│ expiresAt     Date                  │    │ authorRole    string?          │
│ redeemedAt    Date?  null=pending   │    │ text          string  required │
│ revokedAt     Date?                 │    │ completedAt   Date?            │
└─────────────────────────────────────┘    └────────────────────────────────┘
        landing: /vouch/[token]                created when token redeemed
```

### Invariants

- A Vouch is created ONLY by redeeming a VouchToken. There is no
  un-tokened vouch path.
- A VouchToken is single-use: `redeemedAt != null` blocks further use.
- A VouchToken expires after `VOUCH_TOKEN_TTL_DAYS`. After expiry it
  cannot be redeemed even if `redeemedAt == null`.
- `authorName` is supplied by the voucher at redemption time. It is
  trust-by-token, not trust-by-account.
- A Builder cannot self-vouch: the issuer of the token MUST NOT be the
  same as the redeemer. **TODO: confirm enforcement.**
- Vouches displayed on `/b/[handle]` are ordered by `completedAt` desc.

### Lifecycle

```
issued ──> (redeemed → Vouch created)
   │
   ├──> expired       (after VOUCH_TOKEN_TTL_DAYS)
   │
   └──> revoked       (admin or issuer action)
```

### Constants

- `VOUCH_TOKEN_TTL_DAYS = ?` — **TODO: confirm. Reason to pin: most
  vouches land within 72h; longer TTL is stale-trust surface area.**
- `MAX_PUBLIC_VOUCHES_ABOVE_FOLD = ?` — **TODO: confirm. Trust
  degrades visually past a small number on the proof page.**

---

## Organization (Discover)

```
┌────────────────────────────────────────────┐
│ Organization                               │
│────────────────────────────────────────────│
│ id           PK    string                  │
│ name               string                  │
│ orgType            enum  (university,      │
│                          company, ...)     │
│ status             enum  pending|approved| │
│                          active            │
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
│ builderId    FK    → Builder.id  (target)  │
│ initiatedBy        string  (org user id)   │
│ at                 Date                    │
└────────────────────────────────────────────┘
```

### Invariants

- Discover search (`/discover/results`, `/discover/workspace`) MUST
  exclude Builders where `publishedAt == null`.
- Only Organizations with `status == "active"` can initiate Contact.
- A Contact write is the billable event (outcome-priced), not search
  itself. Search is free; reaching a builder is the SKU.
- A Builder MUST be able to mark themselves "not discoverable" and
  disappear from Org search — owner-controlled gate beats org access.

---

## Cross-entity rules

These rules touch more than one entity and have no clean home above.

- **Cascade deletes.** Deleting a Builder cascades to: Projects,
  Milestones, WorkEntries, Vouches, VouchTokens, Notifications. Org
  Contacts referencing a deleted Builder are tombstoned, not deleted
  (audit trail). **TODO: confirm in admin delete flow.**
- **Idempotency keys.** All webhook-driven writes (GitHub
  commit/release → Milestone, WorkEntry) MUST use a stable idempotency
  key derived from `(projectId, source, sourceRef)`. Established
  pattern: commit `0fefb629`.
- **Public read surface.** The set of fields exposed by
  `/api/builders/[handle]` is the public contract. Adding a field to
  the Builder schema does NOT make it public — it MUST be explicitly
  added to the public serializer. Default = private.
- **`lastActiveAt` is load-bearing.** Discover ranking, decay scoring,
  and the "active" badge all depend on it. Anything that writes to a
  Project should update `lastActiveAt`. Do not let it drift.

---

## What this file is NOT

- Not a schema. `@buffalo/schema` is the schema.
- Not a sitemap. `CLAUDE.md` is the sitemap and route contract.
- Not a changelog. `git log` is the changelog.
- Not a vision doc. There is no vision doc.
