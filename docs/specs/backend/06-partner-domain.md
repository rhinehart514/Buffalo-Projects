# 06 · Partner Domain

> University partners, employer partners, sponsors, outcomes dashboards, agreements, billing. The B2B surface that makes the program legible to institutions and sponsors.

## Purpose

Partners see what they need to see — students (university) or candidates (employer) — without exposing builder internals. Sponsors pay and get attribution. Agreements track commitments.

## Dependencies

- `01-data-model.md` — Organization, PartnerAgreement, Sponsor, EmployerMatch
- `02-auth-rbac.md` — `partner-university`, `partner-employer`, `sponsor` roles
- `05-cohort-domain.md` — cohort outcomes feed partner dashboards
- `04-builder-domain.md` — builder public fields + privacy drive roster visibility
- Existing: `/api/university/roster`, `/api/employer/candidates` (keep + extend)

## Surface map

```
University partner (auth: partner-university):
  /api/partners/[orgId]                      GET      dashboard summary
  /api/partners/[orgId]/roster               GET      student list (scoped to their school)
  /api/partners/[orgId]/outcomes             GET      outcomes over time
  /api/partners/[orgId]/outcomes/export      GET      PDF/CSV export
  /api/partners/[orgId]/cohorts              GET      cohorts running at their school

Employer partner (auth: partner-employer):
  /api/partners/[orgId]                      GET      dashboard summary
  /api/partners/[orgId]/search               GET      candidate search
  /api/partners/[orgId]/saved-searches       GET/POST CRUD
  /api/partners/[orgId]/candidates/[uid]     GET      candidate detail (public-only)
  /api/partners/[orgId]/intros               POST     request warm intro → triggers matcher pipeline
  /api/partners/[orgId]/demo-day-rsvp/[cohortId]  POST  RSVP

Sponsor (auth: sponsor, scoped by chapter):
  /api/sponsors/[sponsorId]                  GET      see own agreement + benefits
  /api/sponsors/[sponsorId]/cohorts          GET      cohorts they sponsored

Organizer (auth: organizer):
  /api/organize/chapters/[chapterId]/sponsors              GET/POST  pipeline
  /api/organize/chapters/[chapterId]/sponsors/[sponsorId]  GET/PATCH/DELETE
  /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/followup  POST  agent-draft
  /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/invoice   POST  mark invoice sent
  /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/mark-paid POST
  /api/organize/chapters/[chapterId]/agreements            GET/POST  partner agreements
  /api/organize/chapters/[chapterId]/partners              GET       list connected orgs

Admin:
  /api/admin/organizations                    GET/POST  org create/approve
  /api/admin/organizations/[orgId]/members    POST      add member
```

---

## 6.1 Organization management

Organizations predate this spec. Extend the existing `Organization` type per `01-data-model.md`.

### Org creation

`POST /api/admin/organizations`

- Auth: admin.
- Body:
  ```ts
  {
    name: string;
    slug: string;                                // URL-safe
    type: 'employer' | 'university' | 'nonprofit' | 'government' | ...;
    contactName?: string;
    contactEmail?: string;
    websiteUrl?: string;
    logoUrl?: string;
    description?: string;
    howToWork?: string;
    initialMemberUids?: string[];
  }
  ```
- Flow:
  1. Validate slug uniqueness.
  2. Write with `status: 'active'`.
  3. For each `initialMemberUids`, grant corresponding partner role via `authClaimsService` (`partnerUniversityOf` or `partnerEmployerOf` claim).
- Response: 201 `{ org }`.

### Member add/remove

`POST /api/admin/organizations/[orgId]/members`

- Auth: admin OR existing member of the org.
- Body: `{ email: string, action: 'add' | 'remove' }`.
- Flow:
  1. Resolve email → uid via Firebase Auth. If no user exists, send invite email; persist pending membership for 14 days.
  2. Update `Organization.memberUids` atomically.
  3. Refresh Firebase custom claims for the affected uid.
- Response: 200.

### Claim organization (self-service, deferred to v2)

Let a legit partner claim their own org via domain verification (email matches domain, DNS TXT record). Out of scope for v1.

---

## 6.2 University partner surface

### Dashboard summary

`GET /api/partners/[orgId]`

- Auth: `partner-university` scoped to orgId.
- Flow:
  1. Resolve org → derive scope (`school` field if set on org; otherwise infer from roster filter).
  2. Aggregate: active cohort count, enrolled students at that school, ship rate last cohort, 30/90-day employment if computed.
- Response:
  ```ts
  {
    org: { name, type, logoUrl },
    scope: { school?: string },
    headline: {
      activeCohorts: number,
      enrolledStudents: number,
      lastCohortShipRate?: number,
      lastCohortEmploymentAt90d?: number,
    },
    cohorts: Array<{ id, name, status, startDate, endDate, builderCount }>,
  }
  ```

### Roster (extend existing)

`GET /api/partners/[orgId]/roster`

- Auth: `partner-university` scoped.
- Query: `?school=&major=&gradYear=&track=&availability=&cohort=&limit=&cursor=`.
- Flow:
  1. Determine effective scope: if `org.rosterFilter.school` set, hard-pin to that school. Else allow any school filter but require partner-university role to match.
  2. Query builders with privacy filters (public + link + private-but-in-same-school cohort exposure? No — only privacy `public` or `link` are visible externally).
  3. Apply filters.
  4. Project to safe fields (reuse existing `stripForEmployer`-like helper renamed `stripForPartner`).
- Response: `{ school, metrics, roster: RosterEntry[] }` — same shape as current `/api/university/roster`.

### Outcomes

`GET /api/partners/[orgId]/outcomes`

- Auth: partner-university.
- Query: `?from=&to=&cohortId=`.
- Flow:
  1. Read outcomes snapshots across cohorts that include students of their school.
  2. Aggregate: participation %, ship rate, demo day participation, vouches/builder, employment signal.
  3. Return time-series + current totals.
- Response:
  ```ts
  {
    overall: { participation, shipRate, demoDayAttendance, employmentAt30d?, employmentAt90d? },
    byCohort: Array<{ cohortId, name, startDate, endDate, participation, shipRate, employment90d? }>,
    trends: { participation: Point[], shipRate: Point[], employment90d: Point[] },
  }
  ```

### Export

`GET /api/partners/[orgId]/outcomes/export?format=pdf|csv|xlsx`

- Auth: partner-university.
- Rate limit: 10/hour.
- Flow: render via server PDF/CSV renderer; store to Firebase Storage; return signed URL (10-minute expiry).
- Response: `{ url, expiresAt }`.

---

## 6.3 Employer partner surface

### Dashboard summary

`GET /api/partners/[orgId]`

- Auth: `partner-employer` scoped.
- Response:
  ```ts
  {
    org: { name, type, logoUrl },
    headline: {
      availableCandidates: number,   // public + looking
      newThisWeek: number,
      savedSearches: number,
      introsInFlight: number,        // EmployerMatch where status in (sent, responded)
      hiresToDate: number,
    },
    upcomingDemoDays: Array<{ cohortId, date, venue?, rsvp? }>,
  }
  ```

### Candidate search (reframe existing)

Current route: `/api/employer/candidates`. Keep the handler logic; add scoping and additional filters.

`GET /api/partners/[orgId]/search`

- Auth: partner-employer scoped.
- Query: `?q=&school=&role=&availability=&aiTool=&cohort=&track=&evidenceTrack=&minVouches=&limit=`.
- Flow:
  1. Hard filter: `privacy == 'public'`, `openTo` includes `'hiring'` (v1 add — default false → explicit opt-in).
  2. Apply filters (delegate to existing pattern; add `evidenceTrack` + `minVouches`).
  3. Sort: by `lastActiveAt DESC` default; allow `?sort=mostVouched`.
  4. Strip to safe fields (no email, no OAuth tokens, no private WorkEntries).
- Response: `{ candidates: Array<CandidateSummary> }`.

**New field `Builder.openTo`** is the explicit-opt-in control. Without `'hiring'`, a builder never appears in employer search even if `privacy: 'public'`. This is a policy addition in v1.

### Candidate detail

`GET /api/partners/[orgId]/candidates/[uid]`

- Auth: partner-employer.
- Flow:
  1. Verify target builder has `openTo` including `'hiring'`.
  2. Return public builder payload + public project summaries + public milestone count + public vouch sample (first 3).
- Response: rich candidate detail.
- Logs: creates an `employerMatches` record with `status: 'viewed'` for attribution.

### Saved searches

`GET /api/partners/[orgId]/saved-searches`

- Response: list.

`POST /api/partners/[orgId]/saved-searches`

- Body: `{ name, filters: <same as search query> }`.
- Flow: persist. Weekly digest fires per saved search with new matches.

### Intro request

`POST /api/partners/[orgId]/intros`

- Auth: partner-employer.
- Body: `{ candidateUid: string, jobTitle?: string, jobUrl?: string, message?: string }`.
- Rate limit: 10/day per org.
- Flow:
  1. Create `EmployerMatch` doc with `status: 'proposed'` and employer's note.
  2. Enqueue Matcher Agent (v2.5) to draft a warm intro email from chapter organizer.
  3. Notify chapter organizer for approval.
- Response: 202 `{ matchId }`.

### Demo day RSVP

`POST /api/partners/[orgId]/demo-day-rsvp/[cohortId]`

- Auth: partner-employer.
- Body: `{ response: 'yes' | 'no' | 'maybe', attendees?: number }`.
- Flow: update or create an entry in that cohort's DemoDayConfig.employerInvites keyed by orgId.
- Response: 200.

---

## 6.4 Sponsor pipeline (organizer surface)

### Pipeline list

`GET /api/organize/chapters/[chapterId]/sponsors`

- Auth: organizer.
- Query: `?stage=&cohortId=&sort=`.
- Response: `{ sponsors: Sponsor[] }` grouped by stage by default.

### Create

`POST /api/organize/chapters/[chapterId]/sponsors`

- Auth: organizer.
- Body:
  ```ts
  {
    companyName, contactName, contactEmail, contactPhone?,
    stage: 'prospect' | 'meeting' | 'committed' | 'paid',
    tier?, amount (cents), amountCurrency: 'USD',
    demoDayAccess: boolean, recruitingAccess: boolean,
    cohortId?, logoUrl?, websiteUrl?, notes?
  }
  ```
- Flow: create doc; `lastTouch = createdAt`; `lastTouchBy = organizer uid`.
- Response: 201 `{ sponsor }`.

### Update

`PATCH /api/organize/chapters/[chapterId]/sponsors/[sponsorId]`

- Auth: organizer.
- Body: partial Sponsor.
- Flow:
  1. If `stage` changed, append to `sponsors/{id}/stageHistory/{id}`.
  2. Transition events:
     - `→ committed`: set `committedAt = now`. Enqueue welcome email to contact.
     - `→ paid`: set `paidAt = now`. Update `lastCohortSponsorTotal` denormalized on chapter. Grant sponsor role to contactEmail if user exists.

### Follow-up draft (agent)

`POST /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/followup`

- Auth: organizer.
- Body: `{ intent: 'reminder' | 'meeting-scheduling' | 'close-asking' | 'thank-you' }`.
- Flow: invoke Operator Agent with sponsor context; return draft. Organizer edits + sends via comms queue.
- Response: `{ draft: { subject, body }, agentActionId }`.

### Invoice + payment

`POST /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/invoice`

- Auth: organizer.
- Body: `{ invoiceNumber, invoiceUrl? (uploaded PDF), dueDate }`.
- Flow: persist invoice metadata; no payment processor in v1.
- Response: 200.

`POST /api/organize/chapters/[chapterId]/sponsors/[sponsorId]/mark-paid`

- Auth: organizer.
- Body: `{ paidAt: ISO, amountReceived: number (cents), method: 'wire' | 'check' | 'ach' | 'other', reference?: string }`.
- Flow: update stage → paid; log ledger entry in `sponsors/{id}/payments/{id}`.
- Response: 200.

### Public sponsor display

`GET /api/chapters/[chapterId]/sponsors`

- Auth: none.
- Flow: return sponsors with `stage == 'paid'` and `demoDayAccess || tier != null`; safe fields only.
- Used on: `/sponsors` page, chapter public page, demo day event page.

---

## 6.5 Partner agreements

Distinct from Organizations: an agreement is a contract between a chapter and a partner.

### Create

`POST /api/organize/chapters/[chapterId]/agreements`

- Auth: organizer.
- Body:
  ```ts
  {
    partnerId: string,
    type: 'university-partnership' | 'employer-recruiting' | 'sponsor',
    termStart?, termEnd?,
    terms: string,                 // markdown
  }
  ```
- Flow: create with `stage: 'draft'`.
- Response: 201.

### Sign

`POST /api/organize/chapters/[chapterId]/agreements/[id]/sign`

- Auth: organizer OR partner member (of the party not yet signed).
- Body: `{ side: 'chapter' | 'partner' }`.
- Flow:
  1. Set `signedByChapter/signedBy` fields appropriately.
  2. When both sides signed, transition `stage: 'active'`.
- Response: 200.

### End

`POST /api/organize/chapters/[chapterId]/agreements/[id]/end`

- Auth: admin OR mutual consent from both.
- Flow: set `stage: 'ended'`, `termEnd: now`.

### Visibility

- Full body visible to organizer + partner member + admin.
- Public chapter page shows name + type of active agreements only.

---

## 6.6 Recruiting fee accounting (v2 hook)

When an EmployerMatch reaches `hired`:

`POST /api/organize/chapters/[chapterId]/matches/[matchId]/record-hire`

- Auth: organizer (confirmed by employer contact via email link in v2).
- Body: `{ hiredAt: ISO, role, startDate, recruitingFeeOwed: number (cents) }`.
- Flow:
  1. Update match to `status: 'hired'`.
  2. Create invoice record in `chapters/{id}/receivables/{id}` with `source: 'recruiting-fee'`.
  3. Notify employer (auto-email) with invoice payable terms.
- Response: 200.

Tracking only; no payment flow in v1.

---

## 6.6.1 Indexes

Add to `firestore.indexes.json`:

```
collection: organizations
  fields: type ASC, status ASC, createdAt DESC
  purpose: admin org list by type

collection: organizations
  fields: type ASC, chapterId ASC, status ASC
  purpose: chapter partner list

collectionGroup: sponsors
  fields: chapterId ASC, stage ASC, nextFollowUp ASC
  purpose: organizer pipeline with follow-up priority

collectionGroup: sponsors
  fields: chapterId ASC, stage ASC, amount DESC
  purpose: sponsor list by tier

collection: partnerAgreements
  fields: chapterId ASC, stage ASC, termEnd ASC
  purpose: chapter agreements by status

collection: partnerAgreements
  fields: partnerId ASC, stage ASC
  purpose: org's agreements

collection: employerMatches
  fields: partnerId ASC, status ASC, score DESC
  purpose: employer pipeline by score

collection: employerMatches
  fields: builderId ASC, status ASC, createdAt DESC
  purpose: builder's intro history
```

---

## 6.6.2 Error cases

| Endpoint                                                          | Code | Condition                                    |
| ----------------------------------------------------------------- | ---- | -------------------------------------------- |
| `GET /api/partners/[orgId]`                                       | 403  | User not member of org                       |
| `GET /api/partners/[orgId]`                                       | 404  | Org not found                                |
| `GET /api/partners/[orgId]/roster`                                | 403  | Org type not `university`                    |
| `GET /api/partners/[orgId]/search`                                | 403  | Org type not `employer`                      |
| `GET /api/partners/[orgId]/candidates/[uid]`                      | 403  | Builder does not have `openTo: 'hiring'`     |
| `GET /api/partners/[orgId]/candidates/[uid]`                      | 404  | Builder not found or private                 |
| `POST /api/partners/[orgId]/intros`                               | 400  | Missing builderId or message                 |
| `POST /api/partners/[orgId]/intros`                               | 409  | Intro already pending for this builder       |
| `POST /api/partners/[orgId]/intros`                               | 429  | Rate limited (max 10 intros per day per org) |
| `POST /api/partners/[orgId]/saved-searches`                       | 400  | Invalid search criteria                      |
| `POST /api/partners/[orgId]/saved-searches`                       | 429  | Max 20 saved searches per org                |
| `GET /api/organize/chapters/[chapterId]/sponsors`                 | 403  | Not organizer of chapter                     |
| `POST /api/organize/chapters/[chapterId]/sponsors`                | 400  | Missing required fields (name, contact)      |
| `PATCH /api/organize/chapters/[chapterId]/sponsors/[id]`          | 400  | Invalid stage transition                     |
| `POST /api/organize/chapters/[chapterId]/sponsors/[id]/mark-paid` | 400  | Stage not `committed`                        |
| `POST /api/organize/chapters/[chapterId]/agreements`              | 400  | Missing partnerId or type                    |
| `POST /api/organize/chapters/[chapterId]/agreements/[id]/sign`    | 400  | Already signed by this party                 |
| `POST /api/admin/organizations`                                   | 400  | Missing required fields                      |
| `POST /api/admin/organizations/[orgId]/members`                   | 404  | User email not found                         |

---

## 6.7 Business rules

1. **Partner scope is strict.** A partner-university can only see builders in its school. A partner-employer sees only builders with `openTo` = 'hiring'.
2. **Builder opt-in is required for employer visibility.** `openTo` is the consent control; privacy alone is not enough.
3. **Sponsor stage transitions are ordered.** Only forward transitions allowed except admin override: prospect → meeting → committed → paid; `declined` allowed from any non-paid stage.
4. **Agreements require both parties.** No unilateral activation.
5. **Partner dashboards never return encrypted fields.** Enforced by a dedicated response serializer.
6. **Intros are organizer-gated.** An employer request does not send any email to the builder automatically.

---

## 6.8 Testing

### Unit

**Happy path:**

- `stripForPartner` returns only public fields for valid builder.
- Employer search returns builders with `openTo: 'hiring'` and matching criteria.
- Sponsor stage transition from `prospect` to `meeting` succeeds.

**Edge cases:**

- `stripForPartner` with builder missing optional fields returns valid partial object.
- Search with zero matches returns empty array, not error.
- Sponsor with `amount: 0` (in-kind sponsor) handles correctly.

### Integration

**Happy path:**

- University partner flow: admin creates org → adds member → member hits `/partners/[orgId]` → receives roster for their school only.
- Employer partner flow: saved search → digest email fires with new matches → click intro → EmployerMatch created → organizer reviews → matcher agent drafts intro.
- Sponsor lifecycle: prospect → meeting → committed → invoice → paid → appears on public sponsors list.

**Edge cases:**

- Partner with zero roster entries gets empty state, not error.
- Expired agreement still visible in history but marked inactive.
- Sponsor with multiple cohort sponsorships aggregates correctly.

### Adversarial

- Partner-employer of org A queries `/partners/[orgB]/search` → 403.
- University partner tries to query builders from a different school → 403.
- Sponsor role attempts to hit organizer endpoints → 403.
- Builder without `openTo = 'hiring'` appears in employer search → fail.

---

## 6.9 Estimate

| Area                                                    | Days |
| ------------------------------------------------------- | ---- |
| Org CRUD + member mgmt                                  | 2    |
| University dashboard + roster + outcomes + export       | 4    |
| Employer dashboard + search extensions + saved searches | 3    |
| Intro request flow + EmployerMatch                      | 2    |
| Sponsor pipeline CRUD + stage transitions               | 2    |
| Sponsor followup agent hook                             | 1    |
| Partner agreements + sign flow                          | 2    |
| Sponsor public display + invoicing                      | 2    |
| Builder `openTo` consent + enforcement                  | 1    |

**Total: ~19 engineering-days**.
