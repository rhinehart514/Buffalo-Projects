# 01 · Data Model

> Firestore collections, entity types, indexes, migration plan. Foundation for every other doc.

## Purpose

Single source of truth for persistent data. Every collection, every field, every index. If it's not in this doc, it shouldn't be in production.

## Dependencies

- `firebase-admin` 13.x
- `apps/web/src/types/accelerator.ts` (existing entity type definitions)
- `firestore.rules` (enforces these shapes)
- `firestore.indexes.json` (composite indexes)

## Entity inventory

Existing (keep, may extend): `Builder`, `Project`, `Milestone`, `WorkEntry`, `Pod`, `Cohort`, `Session`, `Resource`, `Vouch`, `Opportunity`, `OpportunityApplication`, `Organization`, `Application`.

New (v1): `Chapter`, `Sponsor`, `EvidenceSource`, `Metric`, `AgentAction`, `EmployerMatch`, `PartnerAgreement`, `WebhookDelivery`, `VerifierFlag`, `NotificationPreference`, `InboundMessage`.

Deprecated (retire in v1 migration): `WeeklyMilestone` (replaced by `Milestone`), `Builder.projectTitle`/`projectDescription` (replaced by `projects` subcollection).

## Collection map

```
builders/{uid}                          Builder
  ├── projects/{projectId}              Project
  ├── milestones/{milestoneId}          Milestone
  ├── workEntries/{entryId}             WorkEntry
  ├── metrics/{metricId}                Metric                          [NEW]
  ├── evidenceSources/{sourceId}        EvidenceSource                  [NEW]
  └── notificationPrefs/default         NotificationPreference          [NEW]

vouches/{vouchId}                       Vouch
vouchTokens/{token}                     VouchToken (redemption map)

chapters/{chapterId}                    Chapter                          [NEW]
  └── sponsors/{sponsorId}              Sponsor                          [NEW]

cohorts/{cohortId}                      Cohort
  ├── sessions/{sessionId}              Session
  ├── pods/{podId}                      Pod
  └── demoDay/config                    DemoDayConfig                   [NEW]

organizations/{orgId}                   Organization
partnerAgreements/{agreementId}         PartnerAgreement                 [NEW]

opportunities/{opportunityId}           Opportunity
  └── applications/{applicationId}      OpportunityApplication

employerMatches/{matchId}               EmployerMatch                    [NEW]

applications/{applicationId}            Application (cohort admission)

agentActions/{actionId}                 AgentAction                      [NEW]
verifierFlags/{flagId}                  VerifierFlag                     [NEW]
webhookDeliveries/{deliveryId}          WebhookDelivery                  [NEW]
inboundMessages/{messageId}             InboundMessage (SMS/email)       [NEW]

resources/{resourceId}                  Resource

analytics/
  └── pageViews/{viewId}                PageView
```

Subcollections vs top-level: builder-owned data that never leaves the builder context lives under `builders/{uid}/*`. Cross-builder or admin-owned data is top-level. This keeps security rules simple: "you can read/write anything under your own `builders/{uid}` doc."

## Extended and new entity types

### Builder (extend existing)

Add fields — all optional for backward compatibility:

```ts
interface Builder {
  // ... all existing fields ...

  /** Which chapter this builder is affiliated with. Default 'buffalo-flagship' on signup. */
  chapterId?: string;

  /** Evidence-source aware track. Coexists with existing `track` field. */
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";

  /** Coach Agent preferences. */
  coach?: {
    enabled: boolean; // opt-out possible but on by default
    nudgeFrequency: "weekly" | "biweekly" | "off";
    autoDraftMilestones: boolean; // default true
    autoDraftPitch: boolean; // default false (higher-stakes)
  };

  /** Last Coach Agent run timestamp — rate-limits future invocations. */
  coachLastRunAt?: Date;

  /** Alumni marker — set when the builder's cohort ends successfully. */
  alumniOf?: string[]; // array of cohort IDs

  /** Builder-maintained availability, independent of cohort status. */
  openTo?: Array<"hiring" | "collab" | "mentoring" | "feedback">;
}
```

**Migration note:** `evidenceTrack` is inferred on first read for legacy builders from `track` + evidence sources they've connected. Default mapping: `builder → code`, `creator → content`, `explorer → impact`, `operator → service`. Write-back happens lazily on next builder edit.

### Project (extend existing)

```ts
interface Project {
  // ... existing fields ...

  /** Which evidence sources feed THIS project specifically. */
  evidenceBindings?: {
    githubRepo?: string; // e.g. "user/repo"
    squareCatalogCategory?: string; // Square catalog category id
    instagramHandle?: string; // @handle for this project
    substackUrl?: string;
    customUrls?: string[]; // arbitrary URLs to health-check
  };

  /** Page-section visibility overrides. */
  pageConfig?: {
    showMetrics: boolean;
    showActivity: boolean;
    showCanvas: boolean;
    featuredMilestoneIds: string[]; // pinned to top of journey
  };
}
```

### Milestone (extend existing — critical)

```ts
interface Milestone {
  // ... existing fields (id, builderId, projectId, shipped, learned, next, evidenceLinks, comments, cohortId, podId, week, createdAt) ...

  /** Primary source that produced this milestone. */
  source?:
    | "manual"
    | "github"
    | "square"
    | "instagram"
    | "substack"
    | "gbp"
    | "linkedin"
    | "sms"
    | "email"
    | "agent-draft";

  /** Provider-specific reference to enable idempotency / dedup. */
  sourceRef?: string; // commit SHA, order id, post id, webhook delivery id

  /** Photo URLs (Firebase Storage). */
  photoUrls?: string[];

  /** Numeric metric (if this milestone carries one). */
  metric?: {
    label: string; // e.g. 'monthly_revenue', 'followers'
    value: number;
    unit: "usd" | "count" | "percent";
  };

  /** Was this drafted by an agent? Tracks attribution + eval. */
  agentDrafted?: boolean;

  /** If agent-drafted, when did the builder accept/publish? */
  publishedAt?: Date; // null = still a draft

  /** Edit distance from original agent draft (for eval). */
  editDiffPct?: number; // 0 = accepted as-is, 1.0 = fully rewritten

  /** Verifier agent score for any numeric claim (v2). */
  verifierScore?: number; // 0-1
  verifierFlags?: string[];
}
```

**Invariant:** a Milestone is `published` iff `publishedAt != null`. Only published milestones render on `/b/[handle]`.

### WorkEntry (extend existing)

Add sources for new evidence types:

```ts
type WorkEntrySource =
  | "github_commit"
  | "github_release"
  | "gbp_review"
  | "gbp_milestone"
  | "linkedin_import"
  | "linkedin_post"
  | "square_order"
  | "square_catalog" // NEW
  | "instagram_post"
  | "instagram_metric" // NEW
  | "substack_post"
  | "substack_subscriber" // NEW
  | "manual"
  | "sms"
  | "email"; // NEW
```

### NEW: Chapter

```ts
interface Chapter {
  id: string; // e.g. 'buffalo-flagship', 'pittsburgh-001'
  name: string; // 'Buffalo'
  city: string;
  region?: string; // 'WNY', 'Western PA'
  website?: string;
  logoUrl?: string;
  organizerUids: string[]; // user IDs with organizer role for this chapter
  isFlagship: boolean;
  certification: "buffalo-certified" | "chapter-unverified";
  certificationLastEvaluatedAt?: Date;
  forkedFrom?: string; // parent chapter ID if forked
  playbookVersion: string; // 'v1.0.0' — which curriculum version they're running
  startedAt: Date;
  status: "active" | "paused" | "archived";
  stats?: {
    // denormalized, updated nightly
    activeCohortId?: string;
    totalBuilders: number;
    totalAlumni: number;
    lastCohortShipRate?: number;
  };
}
```

### NEW: Sponsor

```ts
interface Sponsor {
  id: string;
  chapterId: string;
  cohortId?: string; // optional — sponsors can sponsor a chapter or a specific cohort
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  stage: "prospect" | "meeting" | "committed" | "paid" | "declined";
  tier?: "bronze" | "silver" | "gold" | "custom";
  amount: number; // USD cents
  amountCurrency: "USD";
  demoDayAccess: boolean;
  recruitingAccess: boolean;
  logoUrl?: string;
  websiteUrl?: string;
  notes?: string;
  lastTouch?: Date;
  lastTouchBy?: string; // organizer UID
  committedAt?: Date;
  paidAt?: Date;
  invoiceUrl?: string; // uploaded PDF
  createdAt: Date;
  createdBy: string;
}
```

### NEW: EvidenceSource

Per-builder record of each connected external source.

```ts
interface EvidenceSource {
  id: string; // provider name: 'github', 'square', 'instagram', 'substack', 'gbp', 'stripe'
  builderId: string;
  provider:
    | "github"
    | "square"
    | "instagram"
    | "substack"
    | "gbp"
    | "stripe"
    | "shopify"
    | "linkedin";
  status: "connected" | "stale" | "disconnected" | "error";
  externalId: string; // provider's user/merchant/account id
  externalHandle?: string; // user-facing name ('@handle', merchant name)
  encryptedAccessToken?: string; // encrypted via tokenEncryption
  encryptedRefreshToken?: string;
  tokenExpiresAt?: Date;
  scopes?: string[];
  webhookId?: string; // provider's webhook registration id
  lastSyncedAt?: Date;
  lastSyncError?: string;
  syncCount: number; // running tally for debugging
  connectedAt: Date;
  disconnectedAt?: Date;
}
```

**Security:** `encryptedAccessToken` and `encryptedRefreshToken` are **never** returned to the client. API handlers strip them before serialization.

### NEW: Metric (time-series)

```ts
interface Metric {
  id: string;
  builderId: string;
  projectId?: string;
  label:
    | "monthly_revenue"
    | "followers"
    | "subscribers"
    | "orders"
    | "reviews"
    | "rating"
    | "users"
    | "mrr"
    | "custom";
  customLabel?: string; // when label === 'custom'
  value: number;
  unit: "usd" | "count" | "percent" | "rating";
  source:
    | "square"
    | "instagram"
    | "substack"
    | "gbp"
    | "stripe"
    | "manual"
    | "shopify";
  recordedAt: Date;
  periodStart?: Date; // for range metrics (e.g. monthly revenue)
  periodEnd?: Date;
  sourceRef?: string;
}
```

**Indexing:** `(builderId, label, recordedAt desc)` for sparkline queries. Retention: 2 years (older rolled up to monthly buckets via scheduled job).

### NEW: AgentAction (audit log)

```ts
interface AgentAction {
  id: string;
  agentType: "coach" | "operator" | "verifier" | "matcher";
  invokedBy?: string; // user UID if manually triggered
  invokedFor: {
    builderId?: string;
    cohortId?: string;
    chapterId?: string;
    partnerId?: string;
  };
  action: string; // 'draftMilestone', 'proposePodAssignment', etc.
  input: Record<string, unknown>; // redacted if sensitive
  output: Record<string, unknown>; // structured output
  approved: boolean | null; // null = no approval needed, true = approved, false = rejected
  approvedBy?: string;
  approvedAt?: Date;
  outcome?: "published" | "edited" | "rejected" | "sent" | "failed";
  editDiffPct?: number; // if the human edited before accepting
  cost: {
    inputTokens: number;
    outputTokens: number;
    cachedInputTokens?: number;
    usd: number; // computed at invocation time
    model: string; // 'claude-sonnet-4-6', 'claude-haiku-4-5-20251001'
  };
  latencyMs: number;
  createdAt: Date;
}
```

**Retention:** 90 days rolling for `coach` and `operator` (high volume). 1 year for `verifier` and `matcher` (compliance/audit).

### NEW: EmployerMatch

```ts
interface EmployerMatch {
  id: string;
  builderId: string;
  partnerId: string; // employer org id
  jobPostingTitle?: string;
  jobPostingUrl?: string;
  score: number; // 0-1 from matcher agent
  reasoning: string; // agent's explanation
  status:
    | "proposed"
    | "approved"
    | "sent"
    | "responded"
    | "meeting-booked"
    | "hired"
    | "declined"
    | "expired";
  draftIntroEmail?: string; // agent-drafted, organizer-edited
  approvedBy?: string; // organizer UID
  approvedAt?: Date;
  sentAt?: Date;
  respondedAt?: Date;
  hiredAt?: Date;
  recruitingFeeOwed?: number; // USD cents if hired
  recruitingFeeStatus?: "unbilled" | "invoiced" | "paid";
  createdAt: Date;
}
```

### NEW: PartnerAgreement

Separate from `Organization` — an agreement records a _commitment_ between a partner and a chapter.

```ts
interface PartnerAgreement {
  id: string;
  chapterId: string;
  partnerId: string; // organizations/{id}
  type: "university-partnership" | "employer-recruiting" | "sponsor";
  stage: "draft" | "signed" | "active" | "ended";
  termStart?: Date;
  termEnd?: Date;
  terms?: string; // markdown
  signedBy?: string; // UID of the partner signer
  signedAt?: Date;
  signedByChapter?: string; // organizer UID
  signedByChapterAt?: Date;
  // denormalized for list views
  partnerName?: string;
  chapterName?: string;
  createdAt: Date;
}
```

### NEW: WebhookDelivery (audit/replay)

```ts
interface WebhookDelivery {
  id: string; // `${provider}_${providerEventId}` for idempotency
  provider:
    | "github"
    | "square"
    | "instagram"
    | "substack"
    | "twilio"
    | "resend-inbound";
  providerEventId: string;
  receivedAt: Date;
  signatureValid: boolean;
  bodyStoragePath?: string; // Firebase Storage path for large payloads
  bodyInline?: Record<string, unknown>; // small payloads inline
  processedAt?: Date;
  processedStatus?: "ok" | "skipped" | "failed";
  processError?: string;
  createdMilestoneIds?: string[];
  createdWorkEntryIds?: string[];
}
```

**Retention:** 30 days.

### NEW: VerifierFlag

```ts
interface VerifierFlag {
  id: string;
  targetType: "vouch" | "milestone" | "metric";
  targetId: string;
  builderId: string; // whose content this is about
  chapterId: string; // organizer jurisdiction for review
  agentActionId: string; // link back to the invocation that produced the flag
  severity: "info" | "warn" | "block";
  reasons: string[]; // structured reason codes
  reasonNotes?: string;
  status: "open" | "reviewed-ok" | "reviewed-removed" | "dismissed";
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
}
```

### NEW: NotificationPreference

```ts
interface NotificationPreference {
  builderId: string;
  email: {
    transactional: boolean; // password resets, invites — always true
    coachDrafts: boolean; // when agent has drafts to review
    podActivity: boolean;
    vouchRequests: boolean;
    viewNotifications: boolean;
    weeklyDigest: boolean;
    alumniNetwork: boolean;
  };
  sms: {
    enabled: boolean;
    phoneNumber?: string; // E.164
    phoneVerified: boolean;
    phoneVerifiedAt?: Date;
    driftNudge: boolean;
    demoDayReminder: boolean;
  };
  quietHours?: {
    start: string; // '22:00' local to timezone
    end: string;
    timezone: string; // IANA
  };
  updatedAt: Date;
}
```

### NEW: InboundMessage

Normalized record for inbound SMS + email (forwarded receipts, `log@buffalo.build` captures).

```ts
interface InboundMessage {
  id: string;
  channel: "sms" | "email";
  from: string; // phone E.164 or email address
  matchedBuilderId?: string; // resolved via phone/email lookup
  subject?: string; // email only
  body: string; // plaintext
  attachments?: Array<{
    storagePath: string;
    mimeType: string;
    bytes: number;
    originalName?: string;
  }>;
  providerEventId: string;
  receivedAt: Date;
  processedAt?: Date;
  processedStatus?:
    | "created-milestone"
    | "skipped-no-match"
    | "skipped-duplicate"
    | "failed";
  createdMilestoneId?: string;
  processError?: string;
}
```

## Composite indexes

New indexes required (add to `firestore.indexes.json`):

```
collection: builders
  fields: privacy ASC, chapterId ASC, school ASC, __name__ ASC
  purpose: /partners/[uni]/roster filtered by school

collection: builders
  fields: privacy ASC, chapterId ASC, mode ASC, lastActiveAt DESC
  purpose: employer candidate search

collection: builders
  fields: chapterId ASC, alumniOf ARRAY_CONTAINS, lastActiveAt DESC
  purpose: chapter alumni directory

collectionGroup: milestones
  fields: builderId ASC, publishedAt DESC
  purpose: published milestone feed for project page

collectionGroup: milestones
  fields: cohortId ASC, week ASC, publishedAt DESC
  purpose: cohort weekly view

collectionGroup: metrics
  fields: builderId ASC, label ASC, recordedAt DESC
  purpose: sparklines on project page

collection: vouches
  fields: builderId ASC, completedAt DESC
  purpose: vouch list on project page

collection: agentActions
  fields: agentType ASC, invokedFor.builderId ASC, createdAt DESC
  purpose: builder agent history

collection: agentActions
  fields: agentType ASC, invokedFor.cohortId ASC, createdAt DESC
  purpose: cohort-scoped agent audit

collection: employerMatches
  fields: partnerId ASC, status ASC, createdAt DESC
  purpose: employer recruit pipeline

collection: sponsors
  fields: chapterId ASC, stage ASC, lastTouch DESC
  purpose: organizer sponsor pipeline

collection: verifierFlags
  fields: chapterId ASC, status ASC, createdAt DESC
  purpose: organizer review queue
```

## Migration plan (v1 cutover)

### Step 1 — Add new collections and fields (non-breaking)

- Deploy Firestore rules allowing new collections (no reads/writes without auth for agent/delivery/flag collections).
- Add new index definitions; deploy.
- Backfill `Builder.chapterId = 'buffalo-flagship'` for all existing builders. Backfill script in `scripts/migrate-v1-chapter-id.mjs`.
- Backfill `Builder.evidenceTrack` by inferring from existing `track` + connected GitHub.

### Step 2 — Dual-write new Milestone fields

- All new Milestones write `source`, `sourceRef`, `publishedAt = createdAt` (existing docs are treated as pre-published).
- Ship read path tolerant of missing fields.

### Step 3 — Deprecate `WeeklyMilestone`

- `submissions/{builderId}_week{week}` collection is read-only after migration.
- One-time job moves all `WeeklyMilestone` docs into `builders/{uid}/milestones/{id}` with inferred `week` + `cohortId` + `publishedAt = submittedAt`.
- After 30-day sunset, drop the `submissions` collection.

### Step 4 — Drop deprecated `Builder.projectTitle` / `projectDescription`

- Already deprecated. Last callers live in legacy views.
- Migration: ensure a `defaultProjectId` exists per builder (one project matching the deprecated title/description).
- Then hard-delete the fields via `FieldValue.delete()`.

## Business rules (invariants)

1. **Every Milestone belongs to exactly one Builder**, optionally to one Project. Orphaned milestones are impossible.
2. **`publishedAt` is append-only** — once set, may only be cleared by the author (un-publish) or by a Verifier-driven admin action.
3. **Metrics are immutable after creation** — corrections create a new Metric record with `source: 'manual'` that supersedes.
4. **Evidence tokens encrypted at rest** — the only way to touch them is through `apps/web/src/lib/tokenEncryption.ts` helpers.
5. **Chapter affiliation is 1:1** — a builder belongs to exactly one chapter at a time. Transfers are logged.
6. **Vouches are permanent** — never delete; mark `deletedAt` if legally required.
7. **Agent actions are append-only** — even for rejected drafts, we keep the record.

## Testing

### Unit

**Happy path:**

- Builder schema validates complete builder document with all optional fields.
- Metric schema accepts all valid metric types and sources.
- VerifierFlag schema validates all severity levels and status transitions.

**Edge cases:**

- Builder with `alumniOf` containing 10+ cohort IDs validates correctly.
- Metric with value at boundary (0, MAX_SAFE_INTEGER) passes validation.
- NotificationPreference with complex quietHours timezone validates.

### Integration

**Happy path:**

- Create Builder → add Project → add Milestone → verify all relationships resolve.
- Create Chapter → add Sponsor → create PartnerAgreement → verify cross-references.

**Edge cases:**

- Concurrent writes to same Builder document → last-write-wins, no corruption.
- Transaction rollback on partial failure leaves no orphaned documents.

### Rules tests

`@firebase/rules-unit-testing` coverage:

- Every new collection (EvidenceSource, Metric, AgentAction, VerifierFlag, etc.) has allow/deny tests for each role (builder, organizer, partner, admin).
- Cross-builder access denied for subcollection reads.
- Organizer can read but not write builder-owned data.

### Migration tests

- Run backfill script against seeded emulator database.
- Assert idempotency: running twice produces identical state.
- Assert backward compatibility: old docs without new fields still read correctly.

## Estimate

- New collection types + type exports: **1 day**
- Firestore rules updates + tests: **1.5 days**
- Index deploy + backfill script: **1 day**
- Migration runbook + dual-read tolerance: **1 day**

**Total: ~4.5 engineering-days** before any feature can be built on top.
