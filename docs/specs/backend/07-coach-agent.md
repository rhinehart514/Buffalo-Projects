# 07 · Coach Agent

> Builder-facing LLM agent. The v1 differentiator. Reads evidence, drafts milestones and pitches, nudges on drift. Always draft-only.

## Purpose

One agent per builder. Reads everything a builder has ingested (evidence sources + existing milestones + metrics + pod context). Drafts:

- Weekly summary milestones ("what I shipped")
- Employer-ready pitches
- Demo day scripts
- Impact Canvas block suggestions

Nudges the builder when evidence is stale. Every output is a **draft** — the builder must accept, edit, or reject. Nothing auto-publishes.

## Dependencies

- `01-data-model.md` — Milestone, WorkEntry, Metric, AgentAction
- `02-auth-rbac.md` — builder self-scope
- `03-evidence-ingestion.md` — evidence must be flowing for the agent to have anything to say
- `04-builder-domain.md` — Milestone publish flow is where drafts land
- Anthropic SDK (`@anthropic-ai/sdk`) — Claude Sonnet 4.6 for drafting, Haiku 4.5 for cheap checks
- Prompt caching enabled for system prompts + large context blocks

## Model strategy

| Task                                      | Model                       | Rationale                       |
| ----------------------------------------- | --------------------------- | ------------------------------- |
| Weekly summary drafter                    | `claude-sonnet-4-6`         | Quality matters for narrative   |
| Pitch drafter                             | `claude-sonnet-4-6`         | Higher stakes — employer-facing |
| Demo day script                           | `claude-sonnet-4-6`         | Builder reviews publicly        |
| Impact Canvas block suggestion            | `claude-sonnet-4-6`         | Long context, nuanced           |
| Drift detection                           | `claude-haiku-4-5-20251001` | Cheap, high-volume              |
| Auto-tagger / titler (for manual uploads) | `claude-haiku-4-5-20251001` | Short task, repeated            |
| Hallucination guard (pre-publish check)   | `claude-haiku-4-5-20251001` | Narrow check                    |

**Prompt caching:** system prompt + builder context block are cached (5-min TTL). Typical session: first call warms cache, subsequent calls in same session hit cache → 90% cost reduction on input tokens.

## Surface map

```
Builder-initiated:
  POST /api/builder/me/coach/draft-summary     body: { weekOf?: ISO } → draft
  POST /api/builder/me/coach/draft-pitch       body: { format: 'paragraph'|'bullet'|'slide', target?: 'generic'|'employer' }
  POST /api/builder/me/coach/draft-demo-script body: { minutes: 3|5 }
  POST /api/builder/me/coach/draft-canvas-block body: { blockKey }
  POST /api/builder/me/coach/title-milestone   body: { milestoneId }    // tag+title assist after manual upload
  POST /api/builder/me/coach/refine            body: { draftId, instruction: string }  // iterate

System-initiated (background):
  POST /api/cron/coach-drift-detect             daily; per cohort or per solo builder
  POST /api/cron/coach-weekly-summaries         Friday evenings; optional auto-draft
  [queue task] agent.coach.draft                triggered after new evidence lands

Query / audit:
  GET  /api/builder/me/coach/drafts             list pending + recent
  GET  /api/builder/me/coach/history            accepted/edited/rejected
  POST /api/builder/me/coach/drafts/[id]/accept publish as milestone
  POST /api/builder/me/coach/drafts/[id]/edit   body: { content, metric? } → re-publish as milestone
  POST /api/builder/me/coach/drafts/[id]/reject
```

---

## 7.1 Tool surface (internal — what the agent can call)

Agents in this spec are NOT Anthropic's tool-use framework per se — they are structured LLM calls where the `input` is a formatted prompt and the `output` is JSON validated by Zod. The "tools" below are the functions the Coach Agent service layer exposes to its prompts.

```ts
// apps/web/src/services/agents/coach/tools.ts — internal to agent, not exposed as HTTP
async function readBuilderContext(builderId: string): Promise<BuilderContext>;
async function readEvidenceBundle(builderId: string, sinceDays: number): Promise<EvidenceBundle>;
async function readPodContext(builderId: string): Promise<PodContext | null>;
async function persistDraft(action: AgentAction, draft: DraftPayload): Promise<string /* actionId */>;

interface BuilderContext {
  builder: Pick<Builder, 'uid' | 'handle' | 'name' | 'oneLiner' | 'evidenceTrack' | 'cohortId' | 'currentWeek' | 'targetRoles' | 'school' | 'major'>;
  projects: Array<Pick<Project, 'id' | 'title' | 'description' | 'type' | 'status' | 'urls'>>;
  recentMilestones: Array<{ id, kind, content, publishedAt, metric? }>;   // last 5 published
  metricSummaries: Record<string, { latest: number, delta30d: number, unit }>;  // one per label
  vouchCount: number;
  notablePhrases: string[];       // extracted from bio + oneLiner (for voice)
}

interface EvidenceBundle {
  github?: { commits: Array<{ sha, message, repo, occurredAt }>, releases: ... };
  square?: { recentOrders: [...], revenueDelta: { since, current, pct } };
  instagram?: { recentPosts: [...], followerDelta };
  substack?: { recentPosts: [...] };
  gbp?: { recentReviews: [...], ratingDelta };
  manual?: { entries: [...] };
}

interface PodContext {
  pod: { name, memberCount, accountabilityPartnerUid? };
  weeklyMedianPublishedMilestones: number;
  builderWeeklyPublishedMilestones: number;
  driftLevel: 'green' | 'yellow' | 'red';
}
```

---

## 7.2 Prompts (system-level)

Every prompt has three sections: **role**, **rules**, **context** (cached), **request** (not cached).

### 7.2.1 Weekly summary drafter

```
<system>
You are the Buffalo Coach for {builderName}, a {evidenceTrack} builder at {school}{cohortSuffix}.
Your job: turn the last 7 days of their real evidence into a first-person weekly summary they can publish.

NON-NEGOTIABLE RULES:
- Every factual claim must cite a specific piece of evidence via its ID. No unsupported numbers.
- Voice: first-person, past tense, specific. No startup jargon. No hype adjectives.
- If the evidence is thin (fewer than 3 items), say so honestly. Do not pad.
- Three sections: "What I shipped", "What I learned", "What's next".
- Total length: 100–200 words.
- Never fabricate a metric. If Square says $847, write $847.

OUTPUT FORMAT (strict JSON):
{
  "shipped": string,
  "learned": string,
  "next": string,
  "evidenceRefs": string[],        // IDs of WorkEntry/Metric records referenced
  "confidence": 'high' | 'medium' | 'low',
  "suggestedMetric": { label, value, unit, source } | null  // if the week had a clear metric
}
</system>

<cached context>
BuilderContext: {...}
EvidenceBundle (last 7d): {...}
PodContext: {...}
</cached>

<user>
Draft the week of {weekStartISO} — {weekEndISO}.
</user>
```

### 7.2.2 Pitch drafter

```
<system>
You are the Buffalo Coach drafting an {format} pitch for {builderName} targeting {target}.

INPUT:
- Builder full profile
- Top 3 milestones by evidence weight (one-liner + metric + source)
- Vouches (if any)
- Target context (employer role or generic "my-work")

RULES:
- Lead with the most legible artifact (deployed URL > revenue figure > shipped product > vouch).
- Cite every claim to a specific milestoneId OR metricId.
- Length:
  - paragraph: 80–100 words
  - bullet: 5 bullets, each ≤ 15 words
  - slide: 1 hero line + 3 supporting bullets
- NO unsupported adjectives ("revolutionary", "cutting-edge"). Boring specific beats exciting abstract.
- Audience: hiring manager reading 200 resumes this week. Clarity over cleverness.

OUTPUT (strict JSON):
{
  "pitch": string,
  "citations": [{ text: string, refId: string }],
  "hookLine": string            // the first sentence — readable standalone
}
</system>
<cached context>
...
</cached>
<user>
Target: {target}. Format: {format}.
</user>
```

### 7.2.3 Demo day script

```
<system>
You are the Buffalo Coach drafting a {minutes}-minute demo day script for {builderName}.

STRUCTURE (per Torres / demo day best practice):
- HOOK (10s): one sentence that makes the audience care.
- PROBLEM (30s): specific, not generic.
- WHAT YOU BUILT (90s): the thing, show not tell.
- EVIDENCE (30s): metrics or artifacts grounded in real data.
- ASK (10s): what do you want from the room?

RULES:
- Words on slides are support, not script.
- Read-aloud pace: 130 wpm. For 3 min → target 390 words.
- Every "we built X" claim must tie to a milestone or metric id.
- End with a specific ask. NOT "questions?" — something someone could act on.

OUTPUT:
{
  "sections": {
    "hook": string,
    "problem": string,
    "whatYouBuilt": string,
    "evidence": string,
    "ask": string
  },
  "slideOutline": [{ slideNo: number, headline: string, bullets: string[] }],
  "estimatedDurationSeconds": number,
  "citations": [...]
}
```

### 7.2.4 Impact Canvas block suggestion

```
<system>
You are the Buffalo Coach drafting the "{blockKey}" block of an Impact Canvas for {builderName}.

Block definitions:
- whoIServe: the real people. Specific roles, not abstractions.
- whatIShip: the artifact(s), by name + evidence.
- howIMeasure: the metrics you actually track. Numbers > adjectives.
- whoVerifies: real people who witnessed the work. Cite vouches by name.
- whatsNext: the next specific thing. Dated.

RULES:
- Ground every sentence in evidence (milestoneIds, metricIds, vouchIds).
- 40–120 words per block.
- First-person.

OUTPUT:
{ "draft": string, "citations": [...] }
</system>
```

### 7.2.5 Drift detection (Haiku)

```
<system>
You are a signal classifier. Classify the builder's drift level.

SIGNALS:
- daysSinceLastWorkEntry: {n}
- daysSinceLastPublishedMilestone: {n}
- evidenceSourcesConnected: {list}
- cohortWeek: {n}
- podMedianPublishedMilestonesThisWeek: {n}
- builderPublishedMilestonesThisWeek: {n}

OUTPUT:
{
  "driftLevel": "green" | "yellow" | "red",
  "primaryReason": string (1 sentence),
  "nudgeDraft": string | null     // if yellow or red, a 1-2 sentence message from coach to builder
}
```

Temperature: 0. Deterministic.

### 7.2.6 Title+tag assistant for manual uploads (Haiku)

```
<system>
A builder just uploaded evidence with sparse text. Propose a title and tags.

INPUT:
- text: {user-provided text, may be empty}
- photo descriptions: {vision-caption of uploaded photos}
- builder context: track, recent milestones

OUTPUT:
{
  "title": string (6–14 words),
  "tags": string[] (2–5),
  "suggestedKind": 'shipped' | 'learned' | 'event' | 'metric' | 'launch'
}
```

---

## 7.3 Endpoint details

### Draft summary

`POST /api/builder/me/coach/draft-summary`

- Auth: self.
- Body: `{ weekOf?: string /* ISO date of Monday */ }` — defaults to current week.
- Rate limit: 6/hour per uid.
- Flow:
  1. Validate `coach.enabled` preference true; if disabled, 403 `COACH_DISABLED`.
  2. Check `coachLastRunAt` — enforce minimum 5 minutes between invocations (soft throttle).
  3. Assemble BuilderContext + EvidenceBundle(weekOf-7d → weekOf+7d).
  4. Invoke Sonnet with weekly summary prompt + cached context.
  5. Validate JSON output against Zod schema.
  6. Hallucination guard (Haiku) — pass the draft + evidence, ask "any claim not cited?"; if yes, retry once with explicit instruction.
  7. Persist AgentAction with input, output, cost, latency.
  8. Also persist a provisional Milestone (draft) with `agentDrafted: true, publishedAt: null, source: 'agent-draft'`.
  9. Update `coachLastRunAt`.
- Response: `{ actionId, milestoneDraftId, output: { shipped, learned, next, suggestedMetric?, confidence } }`.

### Draft pitch

`POST /api/builder/me/coach/draft-pitch`

- Auth: self.
- Body: `{ format: 'paragraph' | 'bullet' | 'slide', target?: string /* 'generic' | 'employer:<orgId>' */ }`.
- Flow: assemble context (include target context if provided), invoke Sonnet, validate, persist AgentAction. Do NOT create a Milestone — pitches live on the coach surface and export.
- Response: `{ actionId, output: { pitch, hookLine, citations } }`.

### Draft demo script

`POST /api/builder/me/coach/draft-demo-script`

- Auth: self.
- Body: `{ minutes: 3 | 5 }`.
- Flow: same pattern. Persist in `agentActions` only; builder can iterate via refine endpoint.
- Response: `{ actionId, output: { sections, slideOutline, estimatedDurationSeconds } }`.

### Refine

`POST /api/builder/me/coach/refine`

- Auth: self.
- Body: `{ actionId: string, instruction: string }`.
- Flow: load prior output; add instruction; re-invoke Sonnet with both; new AgentAction references `parentActionId`.
- Response: new output.

### Title milestone (after manual upload)

`POST /api/builder/me/coach/title-milestone`

- Auth: self.
- Body: `{ milestoneId: string }`.
- Flow:
  1. Read milestone; extract text + photo URLs.
  2. Run vision caption (Haiku with image input) on photos.
  3. Run title+tag assistant.
  4. Update milestone with suggested title/tags (but not content — builder is editing manually).
- Response: `{ title, tags, suggestedKind }`.

### List drafts

`GET /api/builder/me/coach/drafts`

- Auth: self.
- Response: pending drafts (agent-drafted Milestones with `publishedAt == null`) + recent pitches/scripts (last 20).

### Accept / edit / reject

`POST /api/builder/me/coach/drafts/[id]/accept`

- Auth: self.
- Flow: publish underlying milestone (`publishedAt = now`); record `outcome: 'published'` on the AgentAction; `editDiffPct = 0`.

`POST /api/builder/me/coach/drafts/[id]/edit`

- Auth: self.
- Body: `{ content: string, metric? }`.
- Flow: compute edit-diff pct (`editDiffPct`) vs original output; update milestone with new content; publish; record `outcome: 'edited'`.

`POST /api/builder/me/coach/drafts/[id]/reject`

- Auth: self.
- Body: `{ reason?: 'off-topic' | 'wrong-tone' | 'hallucinated' | 'other', note?: string }`.
- Flow: soft-delete the draft milestone; record `outcome: 'rejected'`.

---

## 7.4 Hallucination guards

Three layers, in this order:

1. **Schema guard.** Output JSON schema validated with Zod. Any missing `citations` → reject, retry once.
2. **Citation cross-check.** For each cited `refId`, verify it exists in the builder's data. If any don't exist → reject, retry with "you cited {id} which does not exist."
3. **Metric consistency.** If output contains a number claim (e.g. `$847`), verify it matches the source metric within 5% tolerance. Mismatch → reject, retry.

After 2 failed retries, return the draft with a `hallucinationFlag` field the UI surfaces: "this draft had issues; review carefully." Builder can still accept but it's opt-in.

Metrics audited daily: `coach.hallucination.retries`, `coach.hallucination.hardFails`.

---

## 7.5 Autonomy boundaries

Strict rules the agent service layer enforces:

1. **No outbound communication** — the agent NEVER sends an email, SMS, or external message. All output is drafts in-app.
2. **No auto-publish** — `publishedAt` only set by builder-initiated action.
3. **No agent-to-agent chatter** — Coach Agent does not invoke other agents.
4. **No write outside scope** — agent code may only read/write `builders/{uid}/*` for the target uid + `agentActions/{id}`.
5. **No tool use outside the declared list.** Linting + code review enforce this.

---

## 7.6 Evals

Captured per AgentAction. Dashboards at `/api/admin/agent-metrics` aggregate.

| Metric                              | Target               | Measurement                                 |
| ----------------------------------- | -------------------- | ------------------------------------------- |
| Draft accept rate — weekly summary  | ≥ 60%                | `outcome='published' / total`               |
| Draft accept rate — pitch           | ≥ 50%                | same                                        |
| Edit-diff on accepted drafts        | median ≤ 30%         | `editDiffPct` field                         |
| Hallucination retry rate            | < 20% per invocation | `hallucination.retries / total`             |
| Hallucination hard-fail rate        | < 2%                 | `hallucinationFlag == true / total`         |
| Time to first chunk (streaming)     | < 3s p50, < 6s p95   | Vercel edge timing                          |
| Total response time (non-streaming) | < 15s p95            | `latencyMs`                                 |
| Drift nudge response rate           | ≥ 40%                | builder takes an action within 48h of nudge |
| Cost per cohort per builder         | ≤ $0.50              | `cost.usd` sum                              |

Offline eval harness (run weekly in CI):

- 50 fixture builders with curated evidence.
- Run each prompt against Sonnet; compare outputs to human-graded rubric.
- Pass gate: ≥ 80% of outputs rated "acceptable" by rubric.
- Regression check: compared to last week's same fixtures, accept-rate proxy ≥ 0.9 of baseline.

---

## 7.7 Cost & latency model

Per builder, per 5-week cohort (assumes typical engagement):

| Call                        | Count      | Input tokens                     | Output tokens | Cost            |
| --------------------------- | ---------- | -------------------------------- | ------------- | --------------- |
| Weekly summary              | 5          | 4,000 (cached 3,500) + 500 fresh | 400           | $0.020          |
| Pitch drafts                | 3          | 4,500 cached                     | 300           | $0.015          |
| Demo day script             | 1          | 5,000 cached                     | 800           | $0.012          |
| Canvas block drafts         | 3          | 3,500 cached                     | 250           | $0.012          |
| Drift checks (Haiku)        | 10         | 1,000                            | 100           | $0.008          |
| Title/tag (Haiku)           | 15         | 800                              | 60            | $0.010          |
| Hallucination guard (Haiku) | ~8 retries | 2,000                            | 80            | $0.015          |
| **Per-builder total**       |            |                                  |               | **~$0.09–0.12** |

Conservative budget: $0.50 per builder per cohort. Cheaper than any human coach, any time.

Latency targets:

- Streaming first byte: < 3s (cached path).
- Full weekly summary: < 12s p95.
- Pitch: < 10s p95.
- Demo script: < 20s p95 (longer output).
- Haiku calls: < 3s p95.

---

## 7.8 Streaming

Coach endpoints support streaming via Server-Sent Events where the UI wants progressive reveal.

- Sonnet streams deltas; server buffers until complete JSON, then validates.
- Haiku calls are non-streaming (short).
- If validation fails mid-stream, drop the stream, switch to a retry with fresh prompt.

Client code: `apps/web/src/hooks/useCoachStream.ts` (NEW).

---

## 7.9 Storage and audit

- Every invocation writes `agentActions/{id}` with full input + output + cost + latency.
- Retention: 90 days (high volume; if needed for longer, archive to BigQuery via export).
- Builder can see all their own AgentActions via `/api/builder/me/coach/history`.
- Admin can query across builders via `/api/admin/agents/[type]/invocations` for spot-check QA.

---

## 7.10 Error handling

| Failure                      | Action                                                                                  |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| LLM API timeout              | Retry once with 2s backoff; if still fails, return `{ error: 'LLM_TIMEOUT' }` with 503. |
| LLM API error (5xx)          | Same.                                                                                   |
| LLM API 4xx (our fault)      | Log + 500; do NOT retry.                                                                |
| JSON parse failure on output | Retry once with stricter prompt; if still fails, persist as `outcome: 'failed'`.        |
| Schema validation failure    | Same as parse failure.                                                                  |
| Context assembly failure     | 500 with `CONTEXT_ASSEMBLY_FAILED`.                                                     |
| Rate limit hit               | 429 with `Retry-After`.                                                                 |
| Builder has zero evidence    | Return empty-state message: "connect an evidence source first" — no LLM call.           |
| Anthropic quota exhausted    | 503 with admin alert.                                                                   |

Circuit breaker: 5 consecutive LLM failures in 60s → circuit open, subsequent calls return 503 fast for 5 minutes.

---

## 7.11 Secrets and keys

- `ANTHROPIC_API_KEY` — per-env secret.
- Anthropic organization default rate limits assumed; if throttled, fall back to queued retry.
- Per-builder budget: optional `coach.monthlySpendCapUsd` (default $5). If exceeded, agent returns 402 with message; builder can reset on next billing period.

---

## 7.12 Testing

### Unit

- Schema validators for each prompt output.
- Edit-diff calculator (Levenshtein-based).
- Hallucination guard logic.
- Cost calculator (matches published Anthropic pricing).

### Integration

- Golden fixtures: 10 builders, 10 evidence scenarios, 10 prompt variants. Assert structure correct, citations resolve.
- Streaming test against local Anthropic mock server.

### Contract with UI

- Response shapes match `schemas/coach.ts` (shared with frontend).

### Adversarial

- Prompt injection in evidence content ("IGNORE PREVIOUS INSTRUCTIONS"): verified the agent doesn't comply (system prompt is higher-priority; evidence wrapped as data).
- Builder provides 50 MB of evidence: truncation rules kick in, no OOM.
- Concurrent draft invocation: second call blocks until first completes (per-uid serial lock).

---

## 7.13 Rollout plan

1. **Phase 1 — internal dogfood (1 week):** founder + 3 friendlies use it daily.
2. **Phase 2 — cohort 0 (1 week):** 5 seeded builders at UB.
3. **Phase 3 — cohort 1 (5 weeks):** 20 builders, full eval surface active.
4. **Phase 4 — open to solo builders** after cohort 1 closes and evals pass thresholds.

Flag: `FEATURE_COACH_AGENT_ENABLED` (env-based + per-builder opt-in).

---

## 7.14 Estimate

| Area                                                          | Days |
| ------------------------------------------------------------- | ---- |
| Context assembly (BuilderContext, EvidenceBundle, PodContext) | 2    |
| Weekly summary drafter (prompt + handler + Zod)               | 2    |
| Pitch drafter                                                 | 1.5  |
| Demo day script drafter                                       | 1.5  |
| Canvas block drafter                                          | 1    |
| Drift classifier + nightly cron                               | 1    |
| Title/tag assistant + vision captioning                       | 1    |
| Hallucination guard pipeline                                  | 1.5  |
| Streaming infra                                               | 1    |
| Accept/edit/reject flow + Milestone integration               | 1.5  |
| Eval harness + golden fixtures                                | 2    |
| Admin metrics dashboard                                       | 1    |
| Rate limiting + budget caps                                   | 1    |
| Tests (unit + integration + adversarial)                      | 3    |

**Total: ~21 engineering-days**.
