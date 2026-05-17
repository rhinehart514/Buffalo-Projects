# 08 · Cohort Operator Agent

> Organizer-facing LLM agent. Per chapter, one agent. Drafts pod assignments, weekly comms, demo day agendas, sponsor follow-ups, drift nudges.

## Purpose

The organizer runs the cohort. The Operator Agent does everything the organizer can hand off to a draft queue: pod matching, weekly messaging, demo day prep, sponsor cadence, drift-flag-to-nudge. Organizer reviews and sends.

## Dependencies

- `01-data-model.md` — Cohort, Pod, Sponsor, AgentAction, Builder
- `02-auth-rbac.md` — organizer role scoped to chapter
- `05-cohort-domain.md` — the data this agent reasons about
- [archived `06-partner-domain.md`](../../archived/specs/backend/06-partner-domain.md) — sponsor pipeline hooks
- `12-notifications.md` — comms queue is where approved drafts become real emails
- Anthropic SDK

## Model strategy

| Task                                    | Model                       |
| --------------------------------------- | --------------------------- |
| Pod assignment proposal                 | `claude-sonnet-4-6`         |
| Weekly comms draft                      | `claude-sonnet-4-6`         |
| Demo day agenda + employer invite draft | `claude-sonnet-4-6`         |
| Sponsor follow-up draft                 | `claude-sonnet-4-6`         |
| Drift → nudge draft                     | `claude-haiku-4-5-20251001` |

Prompt caching on system prompt + cohort context block (5-min TTL) for repeated invocations in a session.

## Surface map

```
Pod assignment:
  POST /api/organize/chapters/[chapter]/cohorts/[id]/pods/propose
    body: { constraints? }
    returns: pod proposal for organizer review

Comms:
  GET  /api/organize/chapters/[chapter]/cohorts/[id]/comms            list queue
  POST /api/organize/chapters/[chapter]/cohorts/[id]/comms/draft      body: { kind, week?, recipients? }
  POST /api/organize/chapters/[chapter]/cohorts/[id]/comms/[id]/send  approve+send
  POST /api/organize/chapters/[chapter]/cohorts/[id]/comms/[id]/edit  edit+send
  POST /api/organize/chapters/[chapter]/cohorts/[id]/comms/[id]/skip

Demo day:
  POST /api/organize/chapters/[chapter]/cohorts/[id]/demo-day/draft-agenda
  POST /api/organize/chapters/[chapter]/cohorts/[id]/demo-day/draft-employer-invite
    body: { templateKey: 'initial'|'reminder-1w'|'reminder-1d'|'thanks' }

Sponsor follow-up:
  POST /api/organize/chapters/[chapter]/sponsors/[sponsorId]/followup
    body: { intent }

Drift:
  POST /api/organize/chapters/[chapter]/cohorts/[id]/drift/nudges/generate
  GET  /api/organize/chapters/[chapter]/cohorts/[id]/drift/nudges           pending review
```

---

## 8.1 Tool surface (internal)

```ts
// apps/web/src/services/agents/operator/tools.ts
async function readCohortContext(cohortId: string): Promise<CohortContext>;
async function readChapterContext(chapterId: string): Promise<ChapterContext>;
async function readBuilderSignalsForCohort(
  cohortId: string,
): Promise<BuilderSignal[]>;
async function readSponsorHistory(sponsorId: string): Promise<SponsorHistory>;

interface CohortContext {
  cohort: { id; name; slug; weeks; startDate; endDate; podSize; status };
  chapter: { id; name; city };
  builders: Array<{
    uid;
    name;
    handle;
    track;
    evidenceTrack;
    targetRoles: string[];
    aiTools: string[];
    availability: string;
    timezone?: string;
    priorPodMemberships?: string[]; // historical context
    strengthsHint?: string; // derived from their one-liner + bio
  }>;
  pods?: Pod[]; // null if not yet assigned
  priorCohortOutcomes?: CohortOutcomes[]; // last 2 cohorts for pattern matching
}

interface ChapterContext {
  chapter: { id; name; city; website };
  activeSponsors: Sponsor[];
  activePartners: Organization[];
  currentCohort?: CohortContext;
}
```

---

## 8.2 Pod assignment

### Prompt

```
<system>
You are the Buffalo Operator Agent for the {chapterName} chapter, proposing pod assignments for cohort {cohortName}.

OBJECTIVES (in priority order):
1. Mix evidence tracks. No pod should be monolithic unless explicitly overridden.
2. Match availability windows. Each pod should have ≥ 3 overlapping hours per week across members.
3. Accountability partner pairing: pair opposite drift-propensity when history is available; otherwise pair complementary tracks.
4. Pod size: {podSize} exactly. If roster size is not a multiple, allow one pod of +1 or -1.
5. Respect explicit constraints from organizer (honorPreviousPods, etc.).

RULES:
- Every builder appears in exactly one pod.
- Provide a brief reasoning per pod (≤ 30 words) — organizer will read it.
- Do NOT fabricate availability data. If availability is missing, flag the builder.

OUTPUT (strict JSON):
{
  "pods": [
    {
      "name": string,                                   // short, memorable, thematic
      "memberUids": string[],
      "leadUid": string | null,
      "accountabilityPairs": [[uid, uid], ...],
      "reasoning": string
    }
  ],
  "unplacedBuilders": string[],                          // if any
  "warnings": string[]                                   // missing data, risks
}
</system>
```

### Flow

1. Organizer hits `/pods/propose` with optional constraints.
2. Handler loads `CohortContext`.
3. Passes to Sonnet with cached system prompt.
4. Validates JSON.
5. Persists AgentAction with `action: 'proposePodAssignment'`, `approved: null`.
6. Returns proposal to organizer, who drags to adjust and calls `/pods` (POST) to apply. When applying, handler looks up the AgentAction by `applyProposalId` and records `editDiffPct` (how many pods/members were changed).

### Eval

- Accept-without-drag rate ≥ 50%.
- Edit-diff on applied proposals ≤ 25% (measured as: `number of member swaps / total members`).

---

## 8.3 Weekly comms

Organizers need to send 1-3 messages per week per cohort. Templates:

- `weekKickoff` — every Monday.
- `midWeekCheckin` — every Wednesday for cohorts in weeks 1-4.
- `demoReminder` — week 5, T-7d / T-3d / T-1d.
- `postCohortThanks` — after demo day.
- `kudos` — spotlighting a builder or pod win; organizer-triggered.
- `driftNudge` — per-builder, organizer-triggered after seeing the drift flag.

### Prompt (weekKickoff example)

```
<system>
You are the Buffalo Operator Agent drafting the Monday kickoff email for cohort {cohortName} week {weekNumber}.

AUDIENCE: all cohort members (enrolled builders).
TONE: warm, direct, specific. Not corporate. Not "excited to announce."

STRUCTURE:
- Subject: 5–8 words, curiosity + specific.
- Greeting: by first name if 1:1 mode, else generic.
- Recap: 1 sentence on what happened last week (ship rate, a highlight).
- This week's focus: from curriculum.
- One concrete ask from each builder this week.
- Sign off: organizer's name.

LENGTH: 90–160 words.

OUTPUT (strict JSON):
{
  "subject": string,
  "body": string,            // plaintext
  "bodyHtml": string,        // rendered HTML with light styling
  "recipients": { type: 'all-cohort' | 'pod' | 'individual', ids: string[] },
  "sendAt": ISO | null       // null = send now
}
</system>
<cached context>CohortContext, lastWeekHighlights</cached>
```

Each template has its own prompt file in `apps/web/src/services/agents/operator/prompts/`. Version-controlled.

### Flow

1. Organizer clicks "draft week X kickoff" → `/comms/draft` with `{ kind: 'weekKickoff', week }`.
2. Agent produces draft; persists to `cohorts/{id}/comms/{id}` as a pending doc:
   ```ts
   interface CohortComm {
     id;
     cohortId;
     kind;
     subject;
     body;
     bodyHtml;
     recipients: { type; ids };
     sendAt?: Date;
     status: "pending" | "approved" | "sent" | "skipped" | "failed";
     agentActionId;
     draftedBy: "agent";
     approvedBy?;
     approvedAt?;
     createdAt;
     updatedAt;
   }
   ```
3. Organizer reviews via `/comms` (GET).
4. Organizer edits subject/body in UI, then `POST /comms/[id]/send`:
   - Handler validates; enqueues actual send via notifications service; sets status to `sent`.
5. Or `POST /comms/[id]/skip`.
6. If edited before send, `editDiffPct` recorded on the AgentAction.

### Scheduled sends

Cron triggers draft creation automatically:

- Monday 08:00 ET: generate `weekKickoff` for active cohort, week = current week. Draft, do not send.
- Wednesday 12:00 ET: generate `midWeekCheckin` if cohort is in weeks 1-4.
- Week 5 T-7d, T-3d, T-1d: generate `demoReminder`.

All arrive in the organizer's queue. Nothing auto-sends.

---

## 8.4 Demo day prep

### Agenda draft

`POST /api/organize/chapters/[chapter]/cohorts/[id]/demo-day/draft-agenda`

- Auth: organizer.
- Body: `{ eventDurationMinutes: number }` (default 120).
- Flow:
  1. Read cohort roster + published milestones per builder.
  2. Sonnet proposes agenda: intro, builder slots (3-5 min each), breaks, Q&A, closing.
  3. Output includes a `builderOrder` reasoning (why is builder X slot 3? e.g. "project needs crowd energy early").
- Response: draft agenda; organizer can drag in UI.

### Employer invite drafts

`POST /api/organize/chapters/[chapter]/cohorts/[id]/demo-day/draft-employer-invite`

- Auth: organizer.
- Body: `{ templateKey: 'initial' | 'reminder-1w' | 'reminder-1d' | 'thanks', employerId?: string }`.
- Flow:
  1. If `employerId` specified, tailor to that employer (past engagement, hires from prior cohorts).
  2. Draft invite per template.
  3. Attach to comms queue keyed to the demo day.
- Response: draft.

---

## 8.5 Sponsor follow-up

`POST /api/organize/chapters/[chapter]/sponsors/[sponsorId]/followup`

- Auth: organizer.
- Body: `{ intent: 'reminder' | 'meeting-scheduling' | 'close-asking' | 'thank-you' }`.

### Prompt

```
<system>
You are the Buffalo Operator Agent drafting a {intent} email to {contactName} at {companyName} about sponsoring {chapterName}.

CONTEXT:
- Sponsor current stage: {stage}
- Amount discussed: {amount}
- Last touch: {lastTouch} ({daysSinceLastTouch} days ago)
- Prior notes: {notes}
- Chapter story angles: [cohort ship rate, demo day attendance pattern, alumni outcomes]

RULES:
- Lead with specific value, not generic greeting.
- Reference the last touch explicitly.
- 60–120 words.
- End with a specific ask (meeting, commitment confirmation, invoice, intro to colleague).
- Organizer signs off with their name.

OUTPUT:
{
  "subject": string,
  "body": string,
  "bodyHtml": string,
  "suggestedSendTime": ISO
}
</system>
```

Output drops into the chapter's comms queue scoped to sponsors, organizer reviews and sends.

---

## 8.6 Drift nudges

### Flow

1. Nightly drift cron flags builders in `yellow` or `red`.
2. Operator Agent (Haiku) drafts per-builder nudges.
3. Nudges land in organizer's queue at `/drift/nudges`.
4. Organizer approves (send as email/SMS) or skips.

### Prompt (Haiku)

```
<system>
A cohort builder has drifted. Draft a short, personal nudge from the organizer's perspective.

BUILDER: {name}, track {track}, cohort week {week}
SIGNALS: {daysSinceLastPublishedMilestone} days since last published milestone
LAST WORK: {mostRecentWorkEntry.title}
POD: {podName}, pod accountability partner: {partnerName}

RULES:
- 40–80 words.
- Warm, not corporate. No guilt.
- Name something specific about their recent work OR their pod.
- End with one small, next action.

OUTPUT:
{
  "channel": "email" | "sms",
  "subject": string | null,       // null for SMS
  "body": string,
  "suggestedSendTime": ISO
}
</system>
```

### Send

If approved with `channel: 'email'`, routed through notifications service. If `sms` and builder has verified phone, route through Twilio.

---

## 8.7 Hallucination guards

Operator Agent outputs are lower-stakes (drafts read by a single organizer) but still guarded:

1. **Schema guard.** JSON outputs Zod-validated.
2. **Reference check.** If agent cites a builder by uid, uid must be in the cohort's roster.
3. **Metric consistency.** Claims about "ship rate" etc. must match computed metrics within 5%.
4. **Tone filter.** Haiku call post-hoc: "does this message contain any guilt-tripping or manipulative language?" If yes, flag in UI.

---

## 8.8 Autonomy level

**Classification: Human-in-the-loop (HITL)**

The Operator Agent is advisory only. Every action requires explicit organizer approval before execution.

### Boundaries

1. **No auto-send, ever.** Every outbound from the agent lands in a queue.
2. **No financial actions.** Agent does not draft invoices, does not mark payments.
3. **No partner agreements.** Agent does not draft legal text beyond standard templates approved by admin.
4. **Scope isolation.** Agent may only read/write within the specified chapter context. Cross-chapter queries rejected.
5. **Strict tool list.** No network calls outside the agent's declared tools.

### Approval gates

| Action                 | Approval required | Approver        |
| ---------------------- | ----------------- | --------------- |
| Pod assignment         | Explicit          | Organizer       |
| Weekly comms send      | Explicit          | Organizer       |
| Drift nudge send       | Explicit          | Organizer       |
| Sponsor follow-up send | Explicit          | Organizer       |
| Demo day invite send   | Explicit          | Organizer       |
| Data reads (context)   | None              | N/A (read-only) |

---

## 8.9 Evals

| Metric                                       | Target |
| -------------------------------------------- | ------ |
| Pod proposal accept-without-drag rate        | ≥ 50%  |
| Pod proposal edit-diff (median)              | ≤ 25%  |
| Weekly comms accept rate (sent without edit) | ≥ 50%  |
| Weekly comms sent-with-edit rate             | ≥ 30%  |
| Weekly comms skip rate                       | ≤ 15%  |
| Drift nudge approval rate                    | ≥ 60%  |
| Drift nudge → builder response within 48h    | ≥ 40%  |
| Sponsor followup send rate (after draft)     | ≥ 70%  |

---

## 8.10 Cost & latency

Per cohort (20 builders, 5 weeks):

| Call                            | Count                      | Approx cost |
| ------------------------------- | -------------------------- | ----------- |
| Pod proposal                    | 1–2                        | $0.06       |
| Weekly comms drafts             | 10 (kickoff + midweek × 5) | $0.30       |
| Demo day agenda draft           | 1                          | $0.04       |
| Demo day employer invite drafts | 4                          | $0.10       |
| Drift nudge drafts (Haiku)      | ~20                        | $0.03       |
| Sponsor follow-up drafts        | ~6                         | $0.15       |
| **Per cohort**                  |                            | **~$0.68**  |

Latency: most calls < 15s. Organizer experience is queue-based, not real-time interactive, so some latency is acceptable. Streaming optional (comms drafts benefit; drift nudges short enough to return whole).

---

## 8.11 Testing

### Unit

**Happy path:**

- Pod proposal validator: output covers exactly roster, no duplicates, pod sizes correct.
- Weekly comms template binding: cached context placeholders resolve without leaks.
- Drift nudge generates valid JSON with channel and body.

**Edge cases:**

- Pod proposal with 7 builders creates one pod of 4 and one of 3.
- Weekly comms for week 1 (no prior data) uses curriculum-only context.
- Sponsor followup for sponsor with empty notes still generates valid draft.

### Integration

**Happy path:**

- Full cohort setup → propose pods → approve → publish cohort → week 1 kickoff drafted → sent → PostHog event.
- Drift cron fires → nudges generated for red/yellow builders → organizer approves → notification sent.
- Sponsor marked `meeting` → followup scheduled → draft generated → organizer sends.

**Edge cases:**

- Cohort with exactly 5 builders → single pod, no edge-case split.
- All builders green (no drift) → drift cron produces zero nudges.
- Demo day with zero RSVPs → agenda draft acknowledges empty state.

### Adversarial

- Roster contains builders from another chapter (via data bug) → pod proposal excludes them with warning.
- Empty cohort (zero builders) → graceful empty-state response.
- Zero evidence for all builders (fresh cohort week 1) → comms drafts reference curriculum only.
- Prompt injection in builder bio → sanitized before context assembly.
- Malformed LLM response → Zod validation fails, logged, retry with fallback.

---

## 8.12 Estimate

| Area                                                             | Days |
| ---------------------------------------------------------------- | ---- |
| Context assembly (CohortContext, ChapterContext, SponsorHistory) | 1.5  |
| Pod assignment prompt + apply flow                               | 2    |
| Weekly comms draft templates (6 templates)                       | 3    |
| Comms queue model + send integration                             | 2    |
| Demo day agenda draft + employer invite drafts                   | 2    |
| Sponsor follow-up drafter                                        | 1    |
| Drift nudge drafter + cron                                       | 1.5  |
| Hallucination + tone guards                                      | 1.5  |
| Evals + admin dashboard                                          | 1.5  |
| Scheduled cron generators                                        | 1    |
| Tests (unit + integration)                                       | 2    |

**Total: ~19 engineering-days**.
