# 10 · Employer Matcher Agent (v2.5)

> Proposes matches between alumni and employer postings. Drafts warm intro emails from the chapter organizer. Organizer approves outbound.

## Purpose

Post-cohort, Buffalo has a pool of alumni with verified work and an employer partner network with job openings. The Matcher Agent continuously proposes matches, drafts warm introductions, and feeds an accountable recruiting pipeline. Revenue: recruiting fees on successful hires.

**Not in v1.** v2.5 — ship after cohort 2 has alumni to match.

## Design stance

- **Organizer is the bottleneck by design.** Every outbound goes through the chapter organizer. Cheap LLM work produces the drafts; human judgment gates the send.
- **Consent-first.** Only alumni with `openTo` containing `'hiring'` are eligible.
- **Employer-paid.** The match → intro → interview → hire → fee loop is the revenue mechanic.

## Dependencies

- `01-data-model.md` — EmployerMatch, Organization
- `02-auth-rbac.md` — partner-employer, organizer, alumni (builder)
- `04-builder-domain.md` — builder public fields
- `06-partner-domain.md` — employer partner surface; EmployerMatch lifecycle
- [active `08-operator-agent.md`](../../../specs/backend/08-operator-agent.md) — this agent's outputs queue through the same organizer comms flow
- Anthropic SDK

## Model strategy

| Task                                              | Model                                 |
| ------------------------------------------------- | ------------------------------------- |
| Match scoring                                     | `claude-sonnet-4-6` (quality matters) |
| Intro email drafting                              | `claude-sonnet-4-6`                   |
| Posting parsing (normalize employer job postings) | `claude-haiku-4-5-20251001`           |

## Surface map

```
Automatic (scheduled):
  [cron] /api/cron/matcher-rebuild             nightly — compute scores across alumni × postings
  [queue] agent.matcher.newPosting             when an employer adds a posting

Employer (partner-employer):
  GET  /api/partners/[org]/recommended-candidates    top 20 matches for their openings
  POST /api/partners/[org]/intros                    { candidateUid, postingId? } — request intro

Organizer:
  GET  /api/organize/chapters/[chapter]/matcher/queue       pending intro drafts awaiting approval
  POST /api/organize/chapters/[chapter]/matcher/intros/[id]/approve  send
  POST /api/organize/chapters/[chapter]/matcher/intros/[id]/edit     edit + send
  POST /api/organize/chapters/[chapter]/matcher/intros/[id]/skip
  GET  /api/organize/chapters/[chapter]/matcher/outcomes    pipeline: sent → responded → booked → hired

Alumni (builder):
  GET  /api/builder/me/matcher/intros         intros made on their behalf (transparency)
  POST /api/builder/me/matcher/intros/[id]/opt-out   per-intro decline before send
```

---

## 10.1 Data flows

### Postings ingestion

Employers can post openings in two ways:

1. **Structured:** via `POST /api/partners/[orgId]/postings` — body: `{ title, description, url, location, workMode, skills[], level }`.
2. **URL-only:** paste a job posting URL. Matcher Haiku parses it into structured form.

Postings stored in `employerPostings/{id}`:

```ts
interface EmployerPosting {
  id;
  partnerId;
  title;
  description;
  externalUrl?;
  location;
  workMode: "remote" | "hybrid" | "onsite";
  skills: string[];
  level: "intern" | "new-grad" | "mid" | "senior";
  status: "active" | "filled" | "expired";
  createdAt;
  expiresAt;
}
```

### Alumni pool

All builders where `Builder.alumniOf.length > 0` AND `openTo` contains `'hiring'` AND `privacy != 'private'`.

### Match computation

Nightly cron rebuilds a sparse match table:

`POST /api/cron/matcher-rebuild`

- For each `active` posting in each chapter:
  - Select top 100 alumni by light heuristic (skills overlap).
  - For each candidate, invoke scoring prompt.
  - Persist top 20 `EmployerMatch` records with `status: 'proposed'`.
- Expire old proposals (not sent in 14 days) → `status: 'expired'`.
- Idempotent: deterministic id = `hash(builderId + postingId + week)`.

---

## 10.2 Match scoring prompt

```
<system>
You are the Buffalo Matcher scoring a candidate for an employer opening.

OBJECTIVE: score match from 0-1. 0.7+ = strong; 0.4-0.7 = worth considering; < 0.4 = skip.

SCORING DIMENSIONS (weighted):
- Skills overlap (30%)
- Evidence fit: does their published work demonstrate capability for this role? (35%)
- Availability / location / work-mode match (15%)
- Cohort trajectory: did they ship consistently? have vouches? (15%)
- Level fit (intern/new-grad/mid/senior) (5%)

INPUT:
- Posting: title, description, skills, level, location, workMode
- Candidate: profile, projects, recent milestones, metrics, vouches, evidenceTrack, availability, location

REASONING RULES:
- Ground claims in specific milestones/metrics. Cite by ID.
- Call out mismatches honestly (e.g. "candidate wants remote, posting is onsite").

OUTPUT (strict JSON):
{
  "score": 0-1,
  "dimensionScores": {
    "skills": 0-1,
    "evidence": 0-1,
    "availability": 0-1,
    "trajectory": 0-1,
    "level": 0-1
  },
  "topMatchingEvidence": [{ refId, refType, why }],
  "concerns": string[],
  "reasoning": string       // 1-2 sentences for organizer to read
}
</system>
```

Temperature: 0.2. Some variance desirable for exploring borderline candidates.

---

## 10.3 Intro drafting

Triggered when:

- Employer hits `/api/partners/[orgId]/intros` with a candidate request.
- OR organizer sees a high-score match (≥ 0.7) in queue and decides to pre-draft.

### Prompt

```
<system>
You are drafting a warm introduction email from {organizerName}, organizer of Buffalo {chapterName}, introducing {candidateName} to {employerContactName} at {employerCompany} for the role of {postingTitle}.

STRUCTURE:
- Subject: specific, not generic ("Alumni intro: {candidateName} for {postingTitle}")
- Opening: acknowledge the employer's posting or past engagement.
- Candidate framing: 2 sentences, lead with their most legible artifact (metric, shipped product, vouch).
- Link to candidate's project page: buffalo.build/b/{handle}
- One specific reason they fit THIS role (tie to posting description).
- Ask: "happy to set up a call — what's your preferred Tuesday?" or similar concrete next step.
- Sign off: organizer's name + chapter.

RULES:
- 120–180 words.
- Cite milestones/metrics by ID.
- Do NOT oversell. A boring honest intro beats a pushy one.
- Never claim candidate is "the best" or "perfect fit" — specific beats superlative.

OUTPUT:
{
  "subject": string,
  "body": string,
  "bodyHtml": string,
  "citations": [{ refId, refType }]
}
</system>
```

### Flow

1. Handler loads posting + candidate + employer context.
2. Sonnet drafts.
3. Persist to `EmployerMatch.draftIntroEmail`.
4. Lands in organizer's `/matcher/queue`.
5. Organizer approves/edits/skips.
6. On approve: route through notifications service; set `status: 'sent'`, `sentAt`.
7. Also notify the candidate (alumni transparency): "Buffalo sent an intro on your behalf to {company} for {role}."

---

## 10.4 Candidate opt-out per intro

Alumni receive notification before the intro sends (5-minute delay by default, configurable). They can opt out:

`POST /api/builder/me/matcher/intros/[id]/opt-out`

- Auth: self.
- Body: `{ reason?: string }`.
- Flow: set `EmployerMatch.status: 'declined-by-candidate'`; email organizer to revoke if send not yet fired.

If alumni does nothing in the 5-minute window, send proceeds.

### Opt-out patterns caught

If an alum opts out 3+ times in a row, agent reduces their match volume and notifies organizer to re-check their `openTo` preferences.

---

## 10.5 Outcome tracking

Status lifecycle: `proposed → approved → sent → responded → meeting-booked → hired | declined | expired`.

### Employer-side updates

`POST /api/partners/[orgId]/matches/[id]/respond`

- Auth: partner-employer.
- Body: `{ response: 'interested' | 'not-now' | 'decline', note? }`.
- Flow: update status to `responded` with detail.

`POST /api/partners/[orgId]/matches/[id]/booked`

- Body: `{ meetingAt: ISO, notes? }`.

`POST /api/partners/[orgId]/matches/[id]/hired`

- Body: `{ hiredAt: ISO, role, startDate, recruitingFeeOwed? }`.
- Flow:
  1. Status → `hired`.
  2. Organizer confirms (out-of-band verification).
  3. Trigger recruiting-fee invoice flow (see `06-partner-domain.md` §6.6).
  4. Publicly attribute on alumni outcomes for cohort.

### Organizer override

Organizer can update status manually if employer doesn't:

`POST /api/organize/chapters/[chapter]/matcher/matches/[id]/status`

- Auth: organizer.
- Body: `{ status, note? }`.

---

## 10.6 Autonomy boundaries

1. **No auto-send without organizer approval.** Every intro is gated.
2. **Candidate opt-out overrides.** Candidate veto is absolute.
3. **No direct employer contact by agent.** Agent drafts; organizer sends.
4. **No scoring override.** Organizer can skip a match but cannot silently boost it — any override is logged.
5. **Scoped data access.** Matcher reads only eligible alumni within the chapter context + that chapter's employer partners.

---

## 10.7 Evals

| Metric                             | Target                                                               |
| ---------------------------------- | -------------------------------------------------------------------- |
| Score precision at 0.7 threshold   | ≥ 70% (employers find ≥ 7 of 10 high-scored candidates worth a call) |
| Intro draft send-without-edit rate | ≥ 50%                                                                |
| Intro draft edit-diff median       | ≤ 30%                                                                |
| Intro → employer response rate     | ≥ 30%                                                                |
| Response → meeting-booked rate     | ≥ 40%                                                                |
| Meeting-booked → hired rate        | ≥ 15% (lower bound; industry typical)                                |
| Candidate opt-out rate             | < 10% (if higher, tuning problem)                                    |
| False "hired" rate (reversals)     | < 2%                                                                 |

Weekly eval loop:

- For each completed match (hired or declined), organizer rates the quality of the initial score in retrospect.
- Inputs feed back into prompt tuning.

---

## 10.8 Cost

- Scoring call per candidate per posting: ~$0.010 (Sonnet, heavy input tokens).
- Intro draft: ~$0.008.
- Posting parse (Haiku): ~$0.002.

Monthly at 3 chapters × 10 active postings × 100 candidates scored = 3,000 scoring calls = ~$30.
Plus ~50 intro drafts/month = $0.40.

Economically negligible vs. recruiting fee revenue.

---

## 10.9 Testing

### Unit

- Matching score aggregation from dimension scores.
- Intro draft citations resolve to real milestones.
- Status transition guards.

### Integration

- Full loop: posting added → matches computed → organizer drafts intro → candidate opt-out window → employer responds → booked → hired → fee tracked.

### Adversarial

- Candidate has `openTo == []` → never appears in matches.
- Candidate `privacy == 'private'` → never appears.
- Posting from org A appears in scoring for alumni of different chapter → isolated per chapter unless federation share enabled.

---

## 10.10 Estimate

| Area                                        | Days |
| ------------------------------------------- | ---- |
| Postings ingestion (structured + URL-parse) | 2    |
| Match scoring prompt + pipeline             | 3    |
| Nightly match rebuild cron                  | 1.5  |
| Intro drafter prompt + queue integration    | 2    |
| Outcome lifecycle endpoints                 | 2    |
| Candidate opt-out surface                   | 1.5  |
| Recruiting fee invoice hook                 | 1    |
| Evals + feedback loop                       | 2    |
| Tests                                       | 2    |

**Total: ~17 engineering-days** (v2.5 — built after cohort 2).
