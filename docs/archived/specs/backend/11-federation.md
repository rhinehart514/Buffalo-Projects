# 11 · Federation

> Chapter CRUD, forking, cross-chapter alumni, certification, federation governance.

## Purpose

Buffalo is not a single program. It's a protocol that any city can run. Federation is the infrastructure that:

- Provisions a new chapter from a fork in < 60 days.
- Keeps alumni records queryable across chapters.
- Enforces a minimum quality bar via certification.
- Shares sponsors and employer partners across chapters with reciprocity.

**Not in v1.** v2 — after Buffalo flagship runs cohorts 1 and 2 successfully.

## Dependencies

- `01-data-model.md` — Chapter, PartnerAgreement
- `02-auth-rbac.md` — organizer role, cross-chapter admin
- `05-cohort-domain.md` — cohorts belong to chapters; outcomes feed certification
- `06-partner-domain.md` — sponsor + partner sharing across chapters

## Data model

### Collection paths

```
chapters/{chapterId}
chapters/{chapterId}/certificationHistory/{id}
chapters/{chapterId}/playbook/{version}/*
chapterForkRequests/{id}
federationAgreements/{id}
federationProposals/{id}
playbooks/{version}/*
```

### Interfaces

```ts
interface Chapter {
  id: string; // slug, e.g. 'pittsburgh-001'
  name: string;
  city: string;
  region?: string;
  isFlagship: boolean;
  forkedFrom?: string; // chapter ID
  certification: "certified" | "chapter-unverified";
  status: "pending" | "active" | "suspended";
  playbookVersion: string;
  organizerUids: string[];
  deploymentUrl?: string; // for self-hosted
  createdAt: Date;
  updatedAt: Date;
}

interface ChapterForkRequest {
  id: string;
  chapterId: string; // proposed
  name: string;
  city: string;
  region?: string;
  initialOrganizerEmails: string[];
  playbookVersion: string;
  applicationNotes: string;
  requestedByUid: string;
  status: "pending" | "approved" | "declined";
  reviewNote?: string;
  reviewedByUid?: string;
  createdAt: Date;
  reviewedAt?: Date;
}

interface CertificationHistoryEntry {
  id: string;
  evaluatedAt: Date;
  standardsVersion: string;
  result: "certified" | "unverified";
  previousResult?: "certified" | "unverified";
  metCriteria: string[];
  unmetCriteria: string[];
  overrideBy?: string; // uid if admin override
  overrideNote?: string;
}

interface FederationAgreement {
  id: string;
  chapterA: string;
  chapterB: string;
  scope: (
    | "alumni-search"
    | "sponsor-share"
    | "employer-share"
    | "demo-day-invites"
  )[];
  terms?: string;
  termStart?: Date;
  termEnd?: Date;
  ratifiedByA: boolean;
  ratifiedByB: boolean;
  ratifiedByAAt?: Date;
  ratifiedByBAt?: Date;
  status: "pending" | "active" | "revoked";
  revokedBy?: string; // chapter ID that revoked
  revokedAt?: Date;
  revokedReason?: string;
  createdAt: Date;
}

interface FederationProposal {
  id: string;
  title: string;
  description: string;
  proposedByUid: string;
  proposedByChapter: string;
  votes: Record<string, "yes" | "no" | "abstain">; // chapterId → vote
  status: "draft" | "open" | "passed" | "failed" | "withdrawn";
  quorumRequired: number;
  votingDeadline: Date;
  createdAt: Date;
  closedAt?: Date;
}
```

### Indexes

```
chapters:           (status, certification) — list certified chapters
chapters:           (isFlagship) — flagship lookup
chapterForkRequests:(status, createdAt) — admin review queue
federationAgreements:(chapterA, status) — lookup by chapter
federationAgreements:(chapterB, status) — lookup by chapter
federationAgreements:(status) — active agreements
federationProposals:(status, votingDeadline) — open proposals
```

## Federation model

- **Flagship:** `buffalo-flagship` chapter. Runs the canonical platform; publishes playbook versions; manages certification standards.
- **Chapter:** any other chapter (e.g. `pittsburgh-001`, `rochester-001`). Forks the flagship's playbook version, runs local cohorts, shares alumni to federation directory.
- **Governance:** initially flagship-directed; over time transitions to a multi-chapter council once ≥ 5 certified chapters exist.

## Surface map

```
Chapter creation:
  POST /api/federation/chapters/fork
    body: { chapterId, name, city, initialOrganizerEmails, playbookVersion }
  POST /api/federation/chapters/[id]/approve-fork  admin only

Chapter lifecycle:
  GET  /api/chapters                          public list
  GET  /api/chapters/[id]                     public chapter page
  GET  /api/federation/chapters/[id]          organizer view with all internals
  PATCH /api/federation/chapters/[id]         chapter-level settings

Certification:
  GET  /api/federation/certification/standards  published standards doc
  POST /api/federation/chapters/[id]/certify    admin action
  GET  /api/federation/chapters/[id]/certification-history

Alumni federation:
  GET  /api/federation/alumni                 cross-chapter search (auth: any organizer + partners)
  POST /api/federation/alumni/reciprocity    { chapterA, chapterB, type: 'sponsors' | 'employers' | 'alumni-introspection' }

Playbook versions:
  GET  /api/federation/playbooks              list available versions
  GET  /api/federation/playbooks/[version]    full playbook (markdown)
  POST /api/federation/chapters/[id]/upgrade-playbook  to a newer version
```

---

## 11.1 Chapter forking

Forking a chapter is a deliberate provisioning workflow, not a pure git fork.

### Request

`POST /api/federation/chapters/fork`

- Auth: any authenticated user (prospective organizer).
- Body:
  ```ts
  {
    chapterId: string;            // proposed, e.g. 'pittsburgh-001'
    name: string;                 // 'Buffalo Pittsburgh'
    city: string;
    region?: string;
    initialOrganizerEmails: string[];  // 1-3 emails
    playbookVersion: string;      // e.g. 'v1.0.0' — must be a published version
    applicationNotes: string;     // why this city, who's running it, initial partners, timeline
  }
  ```
- Flow:
  1. Validate `chapterId` format and uniqueness (including against pending fork requests).
  2. Persist a `chapterForkRequests/{id}` doc with `status: 'pending'`.
  3. Notify flagship admin team via email.
- Response: 201 `{ requestId }`.

### Approval

`POST /api/federation/chapters/[id]/approve-fork`

- Auth: admin only (flagship).
- Body: `{ requestId, decision: 'approve' | 'decline', note?: string }`.
- On approve:
  1. Provision the Chapter doc with `isFlagship: false`, `forkedFrom: 'buffalo-flagship'`, `certification: 'chapter-unverified'`, `status: 'active'`.
  2. Resolve `initialOrganizerEmails` → uid (create accounts or invite new ones).
  3. Grant organizer claims.
  4. Generate a welcome kit:
     - Copy playbook markdown into `chapters/{id}/playbook/{version}` (snapshot).
     - Copy marketing kit assets to `chapters/{id}/assets/*`.
     - Send organizer onboarding email with deploy instructions.
- On decline: notify requestor with note.
- Response: 200.

### One-command deploy (for a self-hosted chapter instance)

Optional. Most chapters run on the flagship infrastructure (just get their own Chapter doc + subdomain). A technically-capable chapter can self-host:

```
npx create-buffalo-chapter pittsburgh-001
  --playbook v1.0.0
  --vercel-team <team>
```

This script:

1. Clones the Buffalo repo to a target dir.
2. Sets env vars for Firebase (separate project per self-hosted chapter) or shared project with chapter-scoped queries.
3. Deploys to Vercel.
4. Registers the deployed URL with the federation: `POST /api/federation/chapters/[id]/register-deployment { url }`.

Federation federation: self-hosted chapters still pull alumni records from flagship via authenticated API — they don't fragment the alumni database.

## 11.2 Chapter public & internal reads

`GET /api/chapters/[id]` (public)

- Response: safe chapter data, current cohort, upcoming demo day, active sponsors (names + logos), certification badge.

`GET /api/federation/chapters/[id]` (organizer or admin)

- Response: chapter + all cohorts + roster aggregates + sponsor pipeline summary + outcomes history.

---

## 11.3 Certification

### Standards

Published doc at `/api/federation/certification/standards` (markdown). Visible to all.

v1 standards:

- ≥ 2 consecutive cohorts complete.
- Each cohort: ship rate ≥ 70%, demo day ≥ 10 employer attendees, vouches median ≥ 3 per builder.
- Chapter organizer has run ≥ 1 cohort themselves (no purely-delegated chapters).
- Chapter has ≥ 1 active PartnerAgreement of type `employer-recruiting` OR `university-partnership`.
- No unresolved VerifierFlag warn/block older than 30 days in the review queue.

### Evaluation

`POST /api/cron/chapter-certification` (daily):

- For each chapter, recompute standards.
- Flip `Chapter.certification` if status changes.
- Log to `chapters/{id}/certificationHistory/{id}` with `evaluatedAt`, `standardsVersion`, `result`, `unmetCriteria`.

Manual re-evaluation:
`POST /api/federation/chapters/[id]/certify`

- Auth: admin.
- Body: `{ force?: 'certified' | 'unverified', note }` — admin override with audit trail.

### Display

- Public chapter page shows `certification` badge.
- Certification is not permanent — drops automatically if standards missed for 2 consecutive cohorts.

---

## 11.4 Alumni federation

### Cross-chapter alumni directory

`GET /api/federation/alumni`

- Auth: any organizer OR any partner with a reciprocity agreement.
- Query: `?chapter=&track=&graduatedAfter=&availability=&openTo=&limit=&cursor=`.
- Flow: query across all chapters. Apply `privacy` + `openTo` filters. Strip sensitive fields.
- Response: list of alumni summaries with source chapter.

### Reciprocity

Sharing between chapters is opt-in and bidirectional.

`POST /api/federation/reciprocity`

- Auth: organizers of both chapters; both must ratify.
- Body:
  ```ts
  {
    chapterA: string, chapterB: string,
    scope: ('alumni-search' | 'sponsor-share' | 'employer-share' | 'demo-day-invites')[],
    terms?: string,
    termStart?, termEnd?
  }
  ```
- Flow: create `federationAgreements/{id}` with `ratifiedByA`, `ratifiedByB` booleans. Active when both true.
- Effects:
  - `alumni-search`: chapter B organizers can search chapter A alumni (with privacy + `openTo` still enforced).
  - `sponsor-share`: if M&T Bank is a paid sponsor of Buffalo flagship, they appear in Pittsburgh's sponsor suggestions with reciprocity note.
  - `employer-share`: employer partnerships flow as referrals with attribution.
  - `demo-day-invites`: each chapter's demo day invites appear in the other's employer directory.

### Governance

- Before 5 certified chapters: flagship-directed governance.
- After: federation council (1 org per chapter). Proposals require council vote.
- Proposals doc in `federationProposals/{id}`:
  ```ts
  { title, description, proposedBy (uid), votes: Record<chapterId, 'yes'|'no'|'abstain'>, status, createdAt }
  ```

v2 scope: just the data model + read surfaces. Voting UI is v3.

---

## 11.5 Playbook versioning

Playbook = the combination of curriculum, cohort template, evaluation rubric, marketing kit.

Stored as a snapshotted set of markdown + structured config:

```
playbooks/
  v1.0.0/
    curriculum/
      week-1.md
      week-2.md
      ...
    evaluation-rubric.md
    cohort-template.json       # default pod size, weekly rhythms
    marketing-kit/
      landing-copy.md
      email-templates/
      social-cards/
    changelog.md
```

### Endpoints

`GET /api/federation/playbooks`

- Auth: none.
- Response: list of published versions with changelog summary.

`GET /api/federation/playbooks/[version]`

- Auth: none.
- Response: full structured content.

`POST /api/federation/chapters/[id]/upgrade-playbook`

- Auth: organizer on chapter.
- Body: `{ toVersion: string, applyToNextCohort: boolean }`.
- Flow:
  1. Validate target version is published.
  2. Update `Chapter.playbookVersion`.
  3. Snapshot to `chapters/{id}/playbook/{version}`.
  4. If `applyToNextCohort`, the next Cohort created uses this template.
- Response: 200.

### Publishing a new version (admin only)

`POST /api/admin/federation/playbooks`

- Auth: admin.
- Body: `{ version, changelog, source: 'github-tag' | 'manual' }`.
- Flow: materialize from repo tag or admin-supplied content; snapshot into Storage at `playbooks/{version}/*`.
- Response: 201.

---

## 11.6 Federation financial transparency

Federation publishes an aggregate financial state.

`GET /api/federation/financials/public`

- Auth: none.
- Response:
  ```ts
  {
    currentYear: {
      totalSponsorship: number,       // USD cents
      totalRecruitingRevenue: number,
      totalGrants: number,
      totalOperatingCosts: number,    // platform + inference + personnel
      totalBuildersServed: number
    },
    perChapter: Array<{ chapterId, name, totalSponsorship, totalBuilders }>,
    trailingTwelveMonths: {...},
    notes?: string
  }
  ```

No individual sponsor amounts exposed (aggregates only) unless sponsor opts in.

Data sources: `sponsors.amount where stage=paid`, `employerMatches.recruitingFeeOwed where recruitingFeeStatus=paid`, manual grant ledger.

---

## 11.7 Cross-chapter comms

When a chapter's action has cross-chapter implications, operator agents can draft federation-scoped messages:

- Cohort welcome email mentioning cross-chapter alumni network if reciprocity is active.
- Demo day invite to employers in reciprocal chapters.
- Alumni broadcast to all chapters (e.g. "M&T is hiring — 3 chapters' alumni eligible").

Same queue-and-approve pattern as within-chapter comms.

---

## 11.8 Business rules

1. **Chapter IDs are globally unique, lowercase, slug format.**
2. **Flagship has elevated governance** until federation council activates (≥ 5 certified chapters).
3. **Alumni records are chapter-owned** but queryable across federation with reciprocity. Alumni can always opt out of cross-chapter visibility.
4. **Playbook upgrades are additive.** An upgrade does not mutate historical cohorts' curriculum records.
5. **Certification is transparent.** Every evaluation logged with reasons; drop events notified to organizers in advance (14 days warning).
6. **Reciprocity requires both sides.** No unilateral data pulls.
7. **Unilateral revocation ends the agreement.** Either chapter can revoke a reciprocity agreement at any time. On revocation:
   - `FederationAgreement.status` → `'revoked'`, `revokedBy` set to revoking chapter.
   - Immediate effect: all scoped access terminates (no grace period).
   - Notify organizers of both chapters via email.
   - 30-day cooldown before the same pair can create a new agreement (prevents on/off gaming).
   - Historical data accessed under the agreement remains (can't un-ring the bell), but no new queries.

---

## 11.8.1 Error cases

| Endpoint                                              | Code | Condition                                        |
| ----------------------------------------------------- | ---- | ------------------------------------------------ |
| `POST /api/federation/chapters/fork`                  | 400  | Invalid chapterId format, missing fields         |
| `POST /api/federation/chapters/fork`                  | 409  | chapterId already exists or pending              |
| `POST /api/federation/chapters/[id]/approve-fork`     | 403  | Not admin                                        |
| `POST /api/federation/chapters/[id]/approve-fork`     | 404  | Request not found or already processed           |
| `GET /api/federation/chapters/[id]`                   | 403  | Not organizer of chapter or admin                |
| `GET /api/federation/chapters/[id]`                   | 404  | Chapter not found                                |
| `PATCH /api/federation/chapters/[id]`                 | 403  | Not organizer of chapter                         |
| `POST /api/federation/chapters/[id]/certify`          | 403  | Not admin                                        |
| `GET /api/federation/alumni`                          | 403  | Not organizer or partner with reciprocity        |
| `POST /api/federation/reciprocity`                    | 400  | Invalid scope, missing fields                    |
| `POST /api/federation/reciprocity`                    | 403  | Not organizer of one of the chapters             |
| `POST /api/federation/reciprocity`                    | 409  | Active agreement already exists between chapters |
| `POST /api/federation/reciprocity`                    | 429  | Within 30-day cooldown after revocation          |
| `POST /api/federation/chapters/[id]/upgrade-playbook` | 403  | Not organizer                                    |
| `POST /api/federation/chapters/[id]/upgrade-playbook` | 404  | Target version not published                     |
| `DELETE /api/federation/reciprocity/[id]`             | 403  | Not organizer of either chapter                  |

---

## 11.9 Testing

### Unit

- Chapter ID validator + uniqueness transaction.
- Certification evaluation with fixture cohorts.
- Reciprocity ratification transition.

### Integration

- Full fork: request → admin approve → organizer invites accepted → first cohort created → outcomes recorded → certification evaluated.
- Reciprocity: create agreement → both sides ratify → alumni search from chapter B sees chapter A alumni.

### Adversarial

- Chapter A organizer tries to edit chapter B's Chapter doc → 403.
- Reciprocity A ↔ B but query includes unratified chapter C → excluded.
- Alumni with `privacy == 'private'` → never appears in federation directory.

---

## 11.10 Estimate

| Area                                     | Days |
| ---------------------------------------- | ---- |
| Chapter fork request + approval flow     | 2    |
| Chapter provisioning + organizer invite  | 2    |
| One-command deploy script (self-host)    | 3    |
| Certification evaluator + cron + history | 2    |
| Alumni federation search                 | 2    |
| Reciprocity agreements + enforcement     | 2    |
| Playbook versioning + upgrade flow       | 3    |
| Financial transparency endpoint          | 1.5  |
| Governance proposal model (data only)    | 1    |
| Tests                                    | 2    |

**Total: ~20 engineering-days** (v2 — build after cohort 1+2 succeed at flagship).
