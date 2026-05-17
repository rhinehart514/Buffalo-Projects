# 05 · Cohort Domain

> Chapters, cohorts, pods, sessions, demo days. The structure that runs the 5-week program.

## Purpose

Everything about running a cohort. Creation, pod assignment, session scheduling, demo day orchestration, alumni transition. Organizer-driven; Cohort Operator Agent (see `08-operator-agent.md`) is the agent that assists here.

## Dependencies

- `01-data-model.md` — Chapter, Cohort, Pod, Session, Builder (for cohortId)
- `02-auth-rbac.md` — organizer role is chapter-scoped
- `04-builder-domain.md` — builders join cohorts; their milestones get cohortId stamped
- `12-notifications.md` — comms out to cohort members
- Existing: `apps/web/src/services/acceleratorService.ts` (cohort-level ops; extend)

## Surface map

```
Organizer (auth, chapter-scoped):
  /api/organize/chapters/[chapter]/cohorts              GET/POST
  /api/organize/chapters/[chapter]/cohorts/[id]         GET/PATCH/DELETE
  /api/organize/chapters/[chapter]/cohorts/[id]/publish POST    (move from upcoming → active)
  /api/organize/chapters/[chapter]/cohorts/[id]/close   POST    (active → completed; alumni flip)
  /api/organize/chapters/[chapter]/cohorts/[id]/roster  GET
  /api/organize/chapters/[chapter]/cohorts/[id]/invite  POST    (batch invite)
  /api/organize/chapters/[chapter]/cohorts/[id]/drift   GET
  /api/organize/chapters/[chapter]/cohorts/[id]/pods    GET/POST
  /api/organize/chapters/[chapter]/cohorts/[id]/pods/[podId]  GET/PATCH/DELETE
  /api/organize/chapters/[chapter]/cohorts/[id]/pods/propose  POST   (Operator Agent)
  /api/organize/chapters/[chapter]/cohorts/[id]/sessions       GET/POST
  /api/organize/chapters/[chapter]/cohorts/[id]/demo-day       GET/PATCH
  /api/organize/chapters/[chapter]/cohorts/[id]/demo-day/invites POST
  /api/organize/chapters/[chapter]/cohorts/[id]/export         GET    (outcomes PDF)

Builder (auth, self):
  /api/builder/me/cohort                      GET    (current cohort summary)
  /api/builder/me/cohort/apply                POST   (if Application flow)
  /api/builder/me/cohort/accept-invite/[token] POST

Public:
  /api/cohorts/[season]-[year]                GET   (public showcase data)
  /api/cohorts/[cohortId]/demo-day            GET   (public event page)
  /api/chapters                               GET   (directory)
  /api/chapters/[slug]                        GET   (chapter public page)
```

---

## 5.1 Chapter CRUD

Chapters are the top-level federation unit.

### Create (admin only, v1)

`POST /api/admin/chapters`

- Auth: admin.
- Body:
  ```ts
  {
    id: string;             // 'buffalo-flagship', 'pittsburgh-001'
    name: string;
    city: string;
    region?: string;
    website?: string;
    logoUrl?: string;
    isFlagship: boolean;
    forkedFrom?: string;    // parent chapter id if fork
    playbookVersion: string; // 'v1.0.0'
    initialOrganizerUids: string[];
  }
  ```
- Flow:
  1. Validate id format (slug, max 64 chars).
  2. Ensure uniqueness.
  3. Write Chapter doc.
  4. For each `initialOrganizerUids` → grant organizer claim via `authClaimsService`.
  5. Init stats: `{ totalBuilders: 0, totalAlumni: 0 }`.
- Response: 201 `{ chapter }`.

### Update

`PATCH /api/organize/chapters/[chapterId]`

- Auth: organizer on that chapter.
- Body: subset of Chapter fields.
- Flow: merge-update. Organizer roster changes go through dedicated endpoint (below).

### Organizer management

`POST /api/organize/chapters/[chapterId]/organizers`

- Auth: organizer on chapter OR admin.
- Body: `{ uid: string, action: 'add' | 'remove' }`.
- Flow:
  1. Update `Chapter.organizerUids` atomically (transaction).
  2. Refresh Firebase custom claims via `authClaimsService.refreshClaims(uid)`.
  3. Audit log (admin action).
- Response: 200.

**Invariant:** every chapter must have ≥ 1 organizer. Last organizer cannot remove themselves (must add a replacement first).

### Certification status

Computed by scheduled job, not manually set.

`POST /api/cron/chapter-certification` (daily)

- Auth: cron.
- Flow: for each chapter:
  1. Compute last 2 cohorts' stats (ship rate, demo day attendance, vouches per builder).
  2. Thresholds for `buffalo-certified`:
     - Last 2 cohorts complete.
     - Each with ship rate ≥ 70%.
     - Each with demo day ≥ 10 employer attendees.
     - Median 3+ vouches per builder.
  3. Update `Chapter.certification`; log to `chapters/{id}/certificationHistory/{id}`.
- Response: 200.

---

## 5.2 Cohort lifecycle

States: `upcoming → active → completed`. Transitions are explicit.

### Create (draft)

`POST /api/organize/chapters/[chapterId]/cohorts`

- Auth: organizer on chapter.
- Body:
  ```ts
  {
    name: string;              // 'Spring 2026'
    slug: string;              // 'spring-2026'
    startDate: string;         // ISO
    endDate: string;
    weeks: number;             // default 5
    tracks: Track[];
    podSize: number;           // default 4, range 3-6
    demoDay: { date: string, venue?: string, capacity?: number };
    description?: string;
  }
  ```
- Flow:
  1. Validate dates (start < end, weeks matches span).
  2. Validate unique slug within chapter.
  3. Create with `status: 'upcoming'`.
  4. Create `cohorts/{id}/demoDay/config` child doc.
- Response: 201 `{ cohort }`.

### Publish (upcoming → active)

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/publish`

- Auth: organizer.
- Guard: must have ≥ 1 builder enrolled; `startDate <= now + 14 days`.
- Flow:
  1. Transition status to `active`.
  2. Emit cohort-kickoff notifications to all enrolled builders.
  3. Enqueue Operator Agent to draft Week 1 kickoff comms.
- Response: 200.

### Close (active → completed)

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/close`

- Auth: organizer.
- Guard: `endDate <= now`.
- Flow:
  1. Transition status to `completed`.
  2. For each builder in cohort: set `Builder.mode = 'alumni'`, append `cohortId` to `Builder.alumniOf`.
  3. Trigger outcomes snapshot: compute ship rate, demo day metrics, vouch counts → store in `cohorts/{id}/outcomes`.
  4. Enqueue post-cohort digest emails to builders and partners.
  5. Update `Chapter.stats` aggregates.
- Response: 200.

### Delete

Only allowed while `status === 'upcoming'` and zero enrolled builders. Otherwise hard-fail.

### Read public

`GET /api/cohorts/[season]-[year]`

- Auth: none.
- Flow: resolve cohort by slug; return `{ cohort, builderSummaries[] }` where builder summaries are public-only fields. Only builders with `privacy != 'private'` appear.
- Response: cohort showcase data.

---

## 5.3 Cohort enrollment

Two paths: invite-based and application-based.

### Invite flow (v1 default)

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/invite`

- Auth: organizer.
- Body: `{ invites: [{ email: string, name?: string }] }` (max 50 per call).
- Rate limit: 5 calls/hour.
- Flow:
  1. Validate emails.
  2. For each: generate `cohortInvites/{token}` doc `{ cohortId, email, name?, expiresAt, redeemed: false, invitedBy: uid }`.
  3. Enqueue invite email via notification service.
- Response: 200 `{ sentCount, skippedCount }`.

`POST /api/builder/me/cohort/accept-invite/[token]`

- Auth: Firebase session (user must be signed in).
- Flow:
  1. Look up invite by token; must not be expired or redeemed.
  2. Verify signed-in user's email matches invite email (or admin override).
  3. Transaction: set `Builder.cohortId = invite.cohortId`, `Builder.mode = 'cohort'`, `Builder.currentWeek = 1`; mark invite redeemed; append to `Cohort.builderIds`.
  4. Emit `cohort.enrolled` event.
- Response: 200.

### Application flow (existing, keep)

Already handled by `Application` type + `/api/apply/*` routes. Post-acceptance, organizer calls invite flow for accepted applicants.

---

## 5.4 Roster

`GET /api/organize/chapters/[chapterId]/cohorts/[id]/roster`

- Auth: organizer.
- Query: `?track=&driftLevel=&sort=`.
- Flow: query `builders` where `cohortId == id`; enrich with drift signal (see 5.7) and milestone counts.
- Response:
  ```ts
  {
    builders: Array<{
      uid;
      handle;
      name;
      avatarUrl;
      track;
      podId?;
      drift: "green" | "yellow" | "red";
      lastActiveAt;
      publishedMilestoneCount;
      vouchCount;
      evidenceSourceCount;
    }>;
  }
  ```

---

## 5.5 Pod management

### Auto-propose (Operator Agent)

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/pods/propose`

- Auth: organizer.
- Body: `{ constraints?: { mixTracks?: boolean, honorPreviousPods?: boolean } }`.
- Flow: invokes Operator Agent's `proposePodAssignment` tool. Returns proposal without writing.
- Response: `{ proposal: { pods: [{ name, builderUids, accountabilityPairs: [[uid, uid]], reasoning }] }, agentActionId }`.

### Apply proposal

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/pods`

- Auth: organizer.
- Body: `{ pods: [{ name, leadUid?, memberUids[], accountabilityPairs? }], applyProposalId?: string }`.
- Flow:
  1. Validate: each builder appears in at most one pod; pod size ≤ chapter's `cohort.podSize + 1`.
  2. Transaction: create/update Pod docs; set `Builder.podId` accordingly.
  3. If `applyProposalId` provided, mark corresponding AgentAction approved with computed edit-diff vs proposal.
- Response: 200 `{ pods: Pod[] }`.

### Single pod ops

`PATCH /api/organize/chapters/[chapterId]/cohorts/[id]/pods/[podId]`

- Auth: organizer.
- Body: name, lead change, membership edits.
- Flow: transaction to keep `Builder.podId` in sync.

`DELETE /api/organize/chapters/[chapterId]/cohorts/[id]/pods/[podId]`

- Auth: organizer.
- Flow: clear `Builder.podId` for members; delete pod.

### Pod visibility for members

Builders see their pod via `/api/builder/me/cohort` which includes a `pod` summary if they're in one.

### Pod comments (existing)

Existing surface. Extend only to gate by pod membership + organizer.

---

## 5.6 Sessions

Cohort meetings: kickoff, weekly workshops, office hours, peer review, demo day.

### CRUD

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/sessions`

- Auth: organizer.
- Body:
  ```ts
  { week: number, type: SessionType, title: string, description?: string,
    zoomLink: string, scheduledAt: ISO }
  ```
- Flow: create session doc; if within 7 days of start, enqueue reminder emails.
- Response: 201.

`PATCH` / `DELETE` — straightforward, same auth.

### Recording upload

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/sessions/[sessionId]/recording`

- Auth: organizer.
- Body: `{ recordingUrl: string }` (external URL, not upload — Zoom or similar).
- Response: 200.

### Public read

Session list is visible to cohort members only via `/api/builder/me/cohort/sessions`.

---

## 5.7 Drift detection

Drift = builder appears to have stalled; they need attention.

Signals:

- Days since last published milestone.
- Days since last WorkEntry (any source).
- Days since last evidence-source sync (connected but quiet).
- Has NOT connected any evidence sources 48h+ after cohort start.

Scoring:

- `green` — activity within 3 days, ≥ 1 published milestone last week.
- `yellow` — 4-7 days silent OR no published milestone this week.
- `red` — 8+ days silent OR no published milestone in 2+ weeks.

### Endpoint

`GET /api/organize/chapters/[chapterId]/cohorts/[id]/drift`

- Auth: organizer.
- Flow: compute real-time (cheap; iterates cohort roster).
- Response: `{ builders: [{ uid, handle, name, driftLevel, daysSinceLastActivity, signals: [...] }] }`.

### Nightly job

`POST /api/cron/drift-detect` (nightly)

- Auth: cron.
- Flow: for each active cohort, compute drift; if builder newly enters `yellow` or `red`, invoke Operator Agent to draft a nudge. Organizer approves via comms queue.

---

## 5.8 Demo day

The culminating event. Structured enough to be runbook-able.

### Config

`GET/PATCH /api/organize/chapters/[chapterId]/cohorts/[id]/demo-day`

- Auth: organizer.
- Shape:
  ```ts
  interface DemoDayConfig {
    date: Date;
    venue?: string;
    livestreamUrl?: string;
    capacity?: number;
    agenda: Array<{
      slot: number; // ordered
      builderId?: string; // null for breaks, intros
      durationMinutes: number;
      title?: string; // for non-builder slots
    }>;
    employerInvites: Array<{
      orgId?: string;
      email: string;
      name?: string;
      rsvp: "invited" | "yes" | "no" | "maybe" | "attended";
      notes?: string;
    }>;
    publicEventPageSlug?: string; // /events/[slug]
  }
  ```

### Employer invites

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/demo-day/invites`

- Auth: organizer.
- Body: `{ invites: [{ orgId?, email, name? }], templateKey: 'initial' | 'reminder-1w' | 'reminder-1d' }`.
- Flow: enqueue emails via notification service with demo day event payload.

### Public event page

`GET /api/cohorts/[cohortId]/demo-day`

- Auth: none.
- Flow: read public fields of DemoDayConfig + cohort roster (public-only).
- Response: renderable event data.

### Post-event

`POST /api/organize/chapters/[chapterId]/cohorts/[id]/demo-day/record`

- Auth: organizer.
- Body: `{ attendanceCount: number, employerAttendances: [{ orgId, attended: boolean }], meetings: [{ builderId, employerOrgId, outcome: string }] }`.
- Flow: persist outcomes; feed `cohorts/{id}/outcomes`; notify demo-day-matched candidates via matcher-agent-like intro flow (v2).

### Outcomes snapshot

Computed on cohort close. Stored at `cohorts/{id}/outcomes`:

```ts
interface CohortOutcomes {
  cohortId: string;
  shipRate: number; // % with ≥ 1 published milestone week 5
  demoDayAttendance: number;
  employerAttendance: number;
  vouchMedian: number;
  evidenceSourceMedian: number;
  employmentAt30d?: number; // filled async from followup survey
  employmentAt90d?: number;
  snapshotAt: Date;
}
```

---

## 5.9 Cohort export

For partners/sponsors/dean reports.

`GET /api/organize/chapters/[chapterId]/cohorts/[id]/export?format=pdf|csv|json`

- Auth: organizer.
- Flow:
  1. Read cohort + roster + outcomes.
  2. For PDF, render via server-side template (React PDF or a hosted service). For v1, produce an HTML-to-PDF via Puppeteer-less approach (e.g. `@react-pdf/renderer`).
  3. Store in Firebase Storage at `chapters/{id}/exports/{cohortId}-{format}-{timestamp}`.
  4. Return signed URL.
- Rate limit: 10/hour.

---

## 5.10 Business rules

1. **Cohort membership is time-bound.** `mode: 'cohort'` during active window; flips to `alumni` on close. `alumniOf` array grows per cohort.
2. **A builder can only be active in one cohort at a time.** Enforce on invite redemption.
3. **Pod membership is 1:1 per cohort.** Enforce in pod update transactions.
4. **Session `scheduledAt` within cohort window.** Validate at write.
5. **Demo day agenda total minutes** must not exceed allowed event length (default 3 hours).
6. **Drift is advisory.** Organizer approves any builder-facing action. No auto-emails.
7. **Deleting a builder in an active cohort** soft-removes them (mark `status: 'withdrawn'`), notifies organizer, does NOT cascade-delete milestones.

---

## 5.11 Testing

### Unit

- Date-window validations.
- Pod size + membership invariants under concurrent edits (transaction tests).
- Drift classifier: table-driven tests (date patterns → expected level).
- Outcomes snapshot calculation.

### Integration

- Full lifecycle: create cohort → invite 3 → 2 accept → publish → week 2 milestone → drift flag on 1 missing → close → outcomes snapshot → alumni transition.
- Demo day: create config → invite 10 employers → 5 RSVP yes → record 4 attendance → outcomes reflects.

### Adversarial

- Organizer from chapter A tries to edit chapter B's cohort → 403.
- Builder accepts an invite but email mismatches → 403.
- Pod with 10 members → write rejected.

## 5.12 Estimate

| Area                                     | Days |
| ---------------------------------------- | ---- |
| Chapter CRUD + organizer mgmt            | 2    |
| Cohort CRUD + lifecycle + transitions    | 3    |
| Roster read + enrichment                 | 1    |
| Pod CRUD + proposal apply                | 2    |
| Sessions CRUD                            | 1    |
| Drift detection + nightly job            | 2    |
| Demo day config + invites + public event | 3    |
| Outcomes snapshot + export (PDF, CSV)    | 2    |
| Invite + application linkage             | 1    |

**Total: ~17 engineering-days**.
