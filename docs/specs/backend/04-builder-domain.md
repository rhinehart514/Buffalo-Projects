# 04 · Builder Domain

> CRUD + business logic for the central actor: the builder. Profile, projects, milestones, metrics, vouches.

## Purpose

Every builder-facing interaction lands here. The data that renders `/b/[handle]` lives in this domain. Everything downstream (cohort, partner, agents) reads from these collections.

## Dependencies

- `01-data-model.md` — Builder, Project, Milestone, WorkEntry, Metric, Vouch types
- `02-auth-rbac.md` — builder is the default role; self-access + privacy control
- `03-evidence-ingestion.md` — evidence flows create WorkEntry + Metric records
- Existing services to extend:
  - `apps/web/src/services/userDataService.ts` (builder CRUD)
  - `apps/web/src/services/projectService.ts`
  - `apps/web/src/services/milestoneService.ts`
  - `apps/web/src/services/workEntryService.ts`
  - `apps/web/src/services/scoring.ts` (page-strength scoring)

## Surface map

```
Public (unauth):
  GET /api/builders/[handle]                     → public profile data
  GET /api/builders/[handle]/milestones          → published milestones
  GET /api/builders/[handle]/vouches             → public vouches
  POST /api/vouch/[token]                        → submit a vouch

Builder (self, auth):
  GET  /api/builder/me                           → full profile
  PATCH /api/builder/me                          → update profile
  POST  /api/builder/me/handle                   → change handle (rate-limited)
  POST  /api/builder/me/privacy                  → change privacy
  DELETE /api/builder/me                         → account deletion

  GET/POST  /api/builder/me/projects             → list, create
  GET/PATCH/DELETE /api/builder/me/projects/[id] → single project CRUD

  GET/POST  /api/builder/me/milestones           → list, create
  PATCH/DELETE /api/builder/me/milestones/[id]   → edit, delete
  POST /api/builder/me/milestones/[id]/publish   → transition draft → published
  POST /api/builder/me/milestones/[id]/unpublish → revert

  GET /api/builder/me/metrics                    → all metrics (paginated)
  GET /api/builder/me/metrics/[label]            → time-series for a specific label
  POST /api/builder/me/metrics                   → manual metric record

  GET /api/builder/me/workEntries                → raw events (read-only for builder)

  POST /api/builder/me/vouch-tokens              → generate a vouch request link
  GET  /api/builder/me/vouch-tokens              → list active tokens
  DELETE /api/builder/me/vouch-tokens/[id]       → revoke

  POST /api/builder/me/canvas                    → upsert Impact Canvas (cohort)
  GET  /api/builder/me/canvas                    → read canvas

  GET /api/builder/me/page-strength              → scoring breakdown
```

---

## 4.1 Builder profile

### Read

`GET /api/builder/me`

- Auth: `requireAuth`.
- Response: full `Builder` doc with encrypted tokens stripped.

`GET /api/builders/[handle]` (public)

- Auth: none.
- Flow:
  1. Lookup builder by `handle` (single-field index, already built).
  2. Check privacy:
     - `public` → return full public payload.
     - `link` → require `?token=` matching `Builder.shareToken`.
     - `private` → 404 (hide existence).
  3. Strip sensitive fields before returning.
- Response: public builder payload.

### Update

`PATCH /api/builder/me`

- Auth: self.
- Body: partial `Builder` (Zod-validated). Disallowed fields to mutate: `uid`, `email` (auth-gated), `role`, `chapterId` (organizer-set), `createdAt`, `cohortId` (cohort-domain controls), `apiKeyHash`, any `*AccessToken`.
- Flow:
  1. Validate.
  2. If `handle` changed → route to dedicated handler (4.1.3).
  3. Merge-update via `adminDb.collection('builders').doc(uid).update(patch)`.
  4. Invalidate page-strength cache.
  5. Log `builder.profile.updated` PostHog event.
- Response: 200 `{ builder }`.

### Handle change

`POST /api/builder/me/handle`

- Auth: self.
- Body: `{ handle: string }`.
- Rate limit: 3 per 30 days per uid.
- Flow:
  1. Validate handle format: `^[a-z0-9](?:[a-z0-9-]{1,23}[a-z0-9])?$`, 2-25 chars, lowercase.
  2. Check reserved list (admin, api, about, etc. — `apps/web/src/lib/handle.ts`).
  3. Uniqueness check: transactional read of `handleIndex/{handle}` doc.
  4. Transaction:
     - Delete old `handleIndex/{oldHandle}` doc.
     - Create `handleIndex/{newHandle}` doc (`{ uid }`).
     - Update `Builder.handle`.
     - Log handle-change history in `builders/{uid}/handleHistory/{id}`.
  5. Invalidate caches; trigger 301 redirect logic on `/b/[oldHandle]`.
- Response: 200 `{ handle }` or 409 if taken.

**Invariant:** handle is globally unique. `handleIndex/{handle}` is the index collection enforcing it via transaction.

### Privacy change

`POST /api/builder/me/privacy`

- Auth: self.
- Body: `{ privacy: 'private' | 'link' | 'public' }`.
- Flow:
  1. Update `Builder.privacy`.
  2. If transitioning to `link` and no `shareToken` exists, generate nanoid(21).
  3. Purge search indexes if going non-public (future: Algolia integration).
- Response: 200 `{ privacy, shareToken? }`.

### Account deletion

`DELETE /api/builder/me`

- Auth: self + confirmation header `X-Confirm-Delete: <handle>` (fat-finger guard).
- Flow:
  1. Soft-delete: set `Builder.deletedAt`, `privacy: 'private'`, clear OAuth tokens, revoke encrypted tokens at providers.
  2. Hard-delete after 30 days via scheduled job: drop subcollections, drop handle index entry, mark `Milestone`s, `Vouch`es with `authorDeleted: true` (keep artifact, remove attribution).
  3. Cohort assignment: if active cohort member, notify organizer via agent-drafted message.
- Response: 200.

### Page-strength scoring

Existing `apps/web/src/services/scoring.ts` drives the "page strength" indicator. Keep logic; surface via:

`GET /api/builder/me/page-strength`

- Auth: self.
- Response: `{ score: number (0-100), breakdown: { field: string, points: number, max: number, met: boolean, suggestion: string }[], productJudgment }`.
- Caching: 5 min in-memory per uid.

Fields scored (v1):

- Name, avatar, one-liner, bio, handle, at least one project: +5 each (30).
- GitHub or other evidence source connected: +10 (10).
- At least 3 milestones published: +15 (15).
- At least 1 vouch: +15 (15).
- At least 1 metric with source: +10 (10).
- Privacy is `public` or `link`: +10 (10).
- Live preview URL loading: +5 (5).
- Impact Canvas filled (for non-code tracks): +5 (5).

Page strength is a completion score, not product maturity. Product maturity is
reported separately through `productJudgment` from `apps/web/src/services/productJudgment.ts`.
Per `13-product-judgment-and-matching.md`, `hasProduct` is deliberately low bar:
an inspectable artifact is enough. Usage, signal, traction, and leverage are
separate stages.

---

## 4.2 Projects

Existing `Project` subcollection. Extend per `01-data-model.md` with `evidenceBindings` and `pageConfig`.

### List + create

`GET /api/builder/me/projects`

- Auth: self.
- Query: `?includePrivate=1` (default includes all owned).
- Response: `{ projects: Project[] }` sorted by `order ASC, createdAt ASC`.

`POST /api/builder/me/projects`

- Auth: self.
- Body: `{ title, description?, privacy, projectUrl?, githubRepoUrl?, evidenceBindings? }`.
- Validation:
  - Title 3-120 chars.
  - URL fields checked for basic format.
  - `privacy` must be valid `ProjectPrivacy`.
  - Limit: max 10 projects per builder (v1 soft cap).
- Flow:
  1. Generate id via nanoid.
  2. Compute `order = max(existing) + 1`.
  3. Write.
  4. If this is the first project, set `Builder.defaultProjectId`.
  5. If `githubRepoUrl` specified and GitHub connected, retroactively link existing WorkEntries that reference this repo (batch update).
- Response: 201 `{ project }`.

### Read / update / delete

`GET /api/builder/me/projects/[id]`, `PATCH /api/builder/me/projects/[id]`, `DELETE /api/builder/me/projects/[id]`

- Auth: self.
- Delete flow: soft-delete via `deletedAt`; orphaned milestones stay but their `projectId` nulled; after 30 days, hard-delete.

### Public project page (`/b/[handle]/[project]`) — v2

Deferred. V1 surfaces project data only through `/b/[handle]`'s sections.

### Milestone linking

Milestones can specify a `projectId`. Backend enforces:

- Write-time: `projectId` must belong to same builder.
- Read-time for project page: query `milestones.where('projectId', '==', projectId)`.

---

## 4.3 Milestones

The unified weekly-narrative entity. V1 critical path.

### Create

`POST /api/builder/me/milestones`

- Auth: self.
- Body:
  ```ts
  {
    projectId?: string;
    kind: 'shipped' | 'learned' | 'next' | 'event' | 'metric' | 'launch';
    content: string;                 // markdown, 5000 char max
    evidenceLinks?: string[];
    photoUrls?: string[];            // must be under builders/{uid}/evidence/*
    metric?: { label, value, unit };
    source?: 'manual' | 'agent-draft';  // must be one of these on manual create
    sourceRef?: string;
    publishImmediately?: boolean;    // if true and source === 'manual', set publishedAt = now
  }
  ```
- Flow:
  1. Validate.
  2. If `photoUrls` provided, verify each is under `builders/{uid}/evidence/` (prevents cross-builder injection).
  3. Create milestone with server timestamps.
  4. If cohort member, infer `cohortId`, `podId`, `week` from current state.
  5. If agent-draft, `agentDrafted: true`, `publishedAt: null`.
  6. If `publishImmediately`, run Verifier Agent v2 check async (doesn't block publish in v1).
- Response: 201 `{ milestone }`.

### Update / publish / unpublish

`PATCH /api/builder/me/milestones/[id]`

- Auth: self.
- Body: partial milestone (content, evidenceLinks, photoUrls, metric).
- Flow:
  1. If already published, compute edit diff and update `editedAt`.
  2. If was an agent-draft being edited, compute `editDiffPct` against original output stored in `agentActions/{actionId}.output`.
  3. Write.
- Response: 200.

`POST /api/builder/me/milestones/[id]/publish`

- Auth: self.
- Flow:
  1. Verify milestone exists and `publishedAt == null`.
  2. Set `publishedAt = now`.
  3. If Verifier Agent v2 live: invoke, attach scores/flags.
  4. Emit PostHog `milestone.published` event.
- Response: 200.

`POST /api/builder/me/milestones/[id]/unpublish`

- Auth: self.
- Flow: set `publishedAt = null`. Emit event.
- Response: 200.

### Delete

`DELETE /api/builder/me/milestones/[id]`

- Auth: self.
- Flow: hard-delete within 1 hour of creation; soft-delete (`deletedAt`) after that, purged by scheduled job after 30 days.
- Response: 204.

### Public reads

`GET /api/builders/[handle]/milestones`

- Auth: none; respects builder privacy.
- Query: `?projectId=<id>&week=<n>&limit=<n>&cursor=<ts>`.
- Response: only `publishedAt != null` milestones. Include linked project summary.
- Pagination: cursor-based on `publishedAt DESC`.

### Invariants

- A milestone must have content OR photos (not both empty).
- `editedAt >= createdAt`.
- `publishedAt`, once set, can only be cleared via `/unpublish` or admin action.
- Milestones with `verifierFlags.severity === 'block'` are hidden on public reads (returned to owner only, with flag visible).

---

## 4.4 Metrics

### Automatic (via evidence ingestion)

Webhooks from Square/Instagram/Substack/GBP create Metric records directly. Rules:

- Nightly aggregation job rolls up point metrics into period metrics (e.g. 30 daily revenue points → one `monthly_revenue` metric).
- Raw source Metrics kept for 90 days; aggregates kept 2 years.

### Manual

`POST /api/builder/me/metrics`

- Auth: self.
- Body: `{ projectId?, label, customLabel?, value, unit, recordedAt?, source: 'manual' }`.
- Validation:
  - `label` must be a known enum OR `'custom'` with `customLabel` set.
  - `value` must be non-negative number.
  - `unit` must match label convention (revenue→usd, followers→count, etc.).
- Flow: persist with server timestamps.
- Response: 201.

### Read

`GET /api/builder/me/metrics`

- Auth: self.
- Query: `?label=&since=&limit=&cursor=`.
- Response: `{ metrics: Metric[] }`.

`GET /api/builder/me/metrics/[label]`

- Auth: self.
- Response: sparkline-ready time series, `{ points: [{ recordedAt, value }], aggregation: { min, max, avg, latest, delta30d } }`.

### Public metric display

Project page reads aggregate metrics only (most recent of each label). No raw source records exposed publicly.

---

## 4.5 Work entries (raw evidence events)

Builder-facing view only. Builders can't edit raw events (they're immutable feed items).

`GET /api/builder/me/workEntries`

- Auth: self.
- Query: `?projectId=&source=&since=&limit=`.
- Response: `{ workEntries: WorkEntry[] }` sorted by `occurredAt DESC`.
- Used for: the activity feed on `/dashboard`, Coach Agent's context assembly.

Builders can mark a work entry as `visibility: 'private'` (already in schema) — excludes it from public page.

`POST /api/builder/me/workEntries/[id]/visibility`

- Auth: self.
- Body: `{ visibility: 'public' | 'private' }`.
- Response: 200.

---

## 4.6 Vouches

### Public submission

`POST /api/vouch/[token]`

- Auth: token only (public endpoint).
- Body:
  ```ts
  {
    authorName: string;       // 2-80 chars
    authorRole?: string;      // up to 80 chars
    text: string;             // 10-500 chars
    turnstileToken: string;   // Cloudflare Turnstile capture
  }
  ```
- Rate limit: 5/hour per IP.
- Flow:
  1. Validate Turnstile token (Cloudflare API).
  2. Look up token in `vouchTokens/{token}` — must exist, not expired, not redeemed.
  3. Resolve builder via token's `builderId`.
  4. Create `vouches/{id}` with `completedAt = now`.
  5. Mark token redeemed (single use).
  6. Invoke Verifier Agent v2 async.
  7. Notify builder (email if preferences allow).
- Response: 200 `{ success: true }` (no details to avoid enumeration).

### Token generation

`POST /api/builder/me/vouch-tokens`

- Auth: self.
- Body: `{ note?, expiresInDays? }` (default 30 days, max 90).
- Flow: create `vouchTokens/{token}` doc with `builderId, createdAt, expiresAt, redeemed: false`.
- Response: 201 `{ token, url: 'https://buffalo.build/vouch/<token>' }`.

### List + revoke

`GET /api/builder/me/vouch-tokens`

- Response: active + redeemed tokens with state.

`DELETE /api/builder/me/vouch-tokens/[id]`

- Flow: mark redeemed (unusable) without creating a vouch.

### Display

Vouches render on project page. Ordering: most recent first; pinned cohort-member vouches surface above generic ones.

### Security

- Never return builder identity from `GET /vouch/[token]` pre-submission — a vouch requestor should know who they're vouching for (builder links them) but the endpoint shouldn't enable enumeration.
- Disable submission if builder account is deleted or suspended.

---

## 4.7 Impact Canvas

For non-code builders (evidenceTrack !== 'code'). Simpler/different than BMC.

### Schema

Stored at `builders/{uid}/canvas/default` (single doc).

```ts
interface ImpactCanvas {
  builderId: string;
  blocks: {
    whoIServe: string; // markdown, up to 2000 chars
    whatIShip: string;
    howIMeasure: string;
    whoVerifies: string;
    whatsNext: string;
  };
  versions: Array<{
    // version history (max 10)
    timestamp: Date;
    blocks: ImpactCanvas["blocks"];
  }>;
  updatedAt: Date;
}
```

### Endpoints

`GET /api/builder/me/canvas` — auth: self — response: canvas or null.

`POST /api/builder/me/canvas` — auth: self — body: `{ blocks }` — flow: upsert, append to versions (cap 10), set updatedAt.

`POST /api/builder/me/canvas/draft-block` — auth: self — body: `{ blockKey: 'whoIServe' | ... }` — flow: enqueue Coach Agent draft for that block; returns `{ actionId }` to poll.

---

## 4.7.1 Error cases

| Endpoint                                       | Code | Condition                                       |
| ---------------------------------------------- | ---- | ----------------------------------------------- |
| `GET /api/builders/[handle]`                   | 404  | Handle not found or builder is private          |
| `GET /api/builders/[handle]`                   | 403  | Privacy `link` and no valid token               |
| `PATCH /api/builder/me`                        | 400  | Invalid field values, disallowed field mutation |
| `POST /api/builder/me/handle`                  | 400  | Invalid handle format (chars, length)           |
| `POST /api/builder/me/handle`                  | 409  | Handle already taken                            |
| `POST /api/builder/me/handle`                  | 429  | Rate limited (max 2 changes per 30 days)        |
| `DELETE /api/builder/me`                       | 400  | Builder has active cohort enrollment            |
| `POST /api/builder/me/projects`                | 400  | Missing required fields, invalid URL format     |
| `POST /api/builder/me/projects`                | 429  | Max 20 projects per builder                     |
| `PATCH /api/builder/me/projects/[id]`          | 404  | Project not found or not owned by builder       |
| `POST /api/builder/me/milestones`              | 400  | Missing projectId or invalid milestone data     |
| `POST /api/builder/me/milestones/[id]/publish` | 400  | Milestone already published                     |
| `POST /api/builder/me/milestones/[id]/publish` | 400  | Project is private (cannot publish)             |
| `POST /api/builder/me/metrics`                 | 400  | Invalid metric type, value, or label            |
| `POST /api/builder/me/metrics`                 | 429  | Rate limited (max 100 manual metrics per day)   |
| `POST /api/vouch/[token]`                      | 400  | Invalid Turnstile token                         |
| `POST /api/vouch/[token]`                      | 404  | Vouch token not found or expired                |
| `POST /api/vouch/[token]`                      | 429  | Rate limited (max 5 vouches per IP per hour)    |
| `POST /api/builder/me/vouch-tokens`            | 429  | Max 10 active tokens per builder                |
| `POST /api/builder/me/canvas`                  | 400  | Block content exceeds 2000 chars                |

---

## 4.8 Business rules (invariants)

1. **Handle uniqueness is transactional.** No admin path bypasses `handleIndex`.
2. **Publish is a one-way transition per milestone, at a time.** Multiple publish/unpublish cycles are allowed but each is its own event.
3. **Deletion is soft for 30 days.** No exception (admin included) unless legal basis (GDPR/DSR requests) invoked via admin script.
4. **Photos are scoped.** A Milestone/WorkEntry cannot reference a Storage path outside `builders/{ownerUid}/evidence/`.
5. **Metric sources are trust-tiered.** Public metric display labels each value's source; manual-source metrics are lower-trust than webhook-sourced, and v2 Verifier Agent weighs accordingly.
6. **Private projects are invisible.** If a Project is `privacy: 'private'`, its milestones and metrics never appear on public reads even if the parent Builder is public.
7. **Vouches are permanent.** Even if a voucher later requests deletion, the vouch artifact stays; attribution becomes "Anonymous".

## 4.9 Caching

- Page-strength cached 5 min in-memory per uid (LRU, capped at 1000 entries).
- Public `/b/[handle]` payload cacheable at CDN edge with 60s TTL and `stale-while-revalidate: 600s`. Invalidated on milestone publish/unpublish or profile update via Vercel `revalidatePath`.

## 4.10 Testing

### Unit

- Handle validator: invalid chars, reserved names, too short/long.
- Privacy transitions: every pair of (from, to).
- Milestone publish idempotency: calling publish twice → single event.
- Metric rollup aggregation: 30 daily points → 1 monthly metric; idempotency under re-run.

### Integration

- Full lifecycle: create builder → add project → connect GitHub → milestone drafted → published → appears on `/b/[handle]`.
- Vouch flow: generate token → anonymous submit with valid Turnstile → vouch displays on page.

### Adversarial

- Cross-builder photo reference in Milestone body → rejected.
- Handle squatting (reserved name, case variant) → rejected.
- Vouch spam: same IP submits 6× in an hour → 429.
- Deleted builder's old handle: redirect for 30 days, then 404.

## Estimate

| Area                                                      | Days |
| --------------------------------------------------------- | ---- |
| Builder profile + handle change                           | 2    |
| Projects CRUD + evidence bindings                         | 2    |
| Milestone lifecycle + publish/unpublish                   | 3    |
| Metrics ingestion + query                                 | 2    |
| Vouch generation + redemption + Turnstile                 | 2    |
| Impact Canvas                                             | 2    |
| Page-strength scoring + breakdown                         | 1    |
| Public read handlers + caching                            | 2    |
| Cleanup scheduled jobs (soft-delete purge, metric rollup) | 1    |

**Total: ~17 engineering-days**.
