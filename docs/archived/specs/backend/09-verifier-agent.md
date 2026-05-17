# 09 · Verifier Agent (v2)

> Platform integrity. Flags vouches, metrics, and evidence claims that look fake, inflated, or implausible. Never removes silently.

## Purpose

As Buffalo accumulates verified artifacts, the incentive to fake one grows. Verifier Agent is the scalable counterparty: it reads every vouch and every high-stakes metric claim, assigns a plausibility score, and flags anomalies to the organizer review queue.

**Not in v1.** Scope is v2 — ship after cohort 1 validates the product, before chapter 2 scales.

## Design stance

- **Flag, never suppress.** Zero content is auto-removed. Every signal goes to a human reviewer.
- **Transparent to the subject.** Builders see flags on their own content.
- **Designed for low FP.** False positives destroy trust faster than false negatives. Target < 5% FP.
- **Explainable.** Every flag includes structured reason codes and a human-readable explanation.

## Dependencies

- `01-data-model.md` — Vouch, Milestone, Metric, VerifierFlag
- `02-auth-rbac.md` — organizer review queue
- `07-coach-agent.md` — pattern for agent service layer
- Anthropic SDK — Claude Haiku 4.5 (cheap, high volume)

## Targets

Three classes of content to verify:

### 1. Vouches

- Vouch plausibility: does the voucher look real? Does the vouch content match the builder's actual work?
- Triangulation: can we find the voucher elsewhere (LinkedIn, past cohort membership, domain affiliation)?

### 2. Metric claims on milestones

- Claimed revenue vs. Square-sourced metric within tolerance.
- Claimed followers vs. Instagram metric.
- Claimed "X users" vs. last metric record with that label.

### 3. URL evidence

- URL resolves.
- Page content matches the claim (title, OG metadata, presence of claimed element).

## Surface map

```
Automatic (triggered on content create):
  [queue]  agent.verifier.checkVouch          after new vouch
  [queue]  agent.verifier.checkMilestone      after milestone publish
  [queue]  agent.verifier.checkMetric         after manual metric record

Organizer review:
  GET  /api/organize/chapters/[chapter]/verifier/queue   pending flags
  POST /api/organize/chapters/[chapter]/verifier/flags/[id]/review
    body: { decision: 'ok' | 'remove' | 'dismiss', note? }

Builder (self):
  GET  /api/builder/me/verifier/flags         flags on own content
  POST /api/builder/me/verifier/flags/[id]/acknowledge

Admin (oversight):
  GET /api/admin/agents/verifier/metrics      FP/FN rates, queue depth
```

---

## 9.1 Tool surface

```ts
// apps/web/src/services/agents/verifier/tools.ts
async function checkVouchPlausibility(vouchId: string): Promise<CheckResult>;
async function checkMetricClaim(milestoneId: string): Promise<CheckResult>;
async function checkUrlEvidence(
  milestoneId: string,
  url: string,
): Promise<CheckResult>;

async function triangulateVoucher(
  voucherEmail?: string,
  voucherName?: string,
  context: { builderId; cohortId? },
): Promise<TriangulationResult>;
async function fetchUrlMetadata(url: string): Promise<UrlMetadata>;
async function readMetricHistory(
  builderId: string,
  label: string,
): Promise<Metric[]>;

interface CheckResult {
  score: number; // 0-1, higher = more plausible
  severity: "info" | "warn" | "block";
  reasons: string[]; // structured codes
  humanExplanation: string; // displayed in review UI
}

interface TriangulationResult {
  found: boolean;
  confidence: number; // 0-1
  sources: Array<{
    source: "linkedin" | "past-cohort" | "email-domain" | "org-membership";
    detail: string;
  }>;
}
```

---

## 9.2 Vouch checks

### Signals computed server-side (no LLM)

- Email domain: is it a real domain (MX record exists)? Disposable-email blacklist check.
- Name: is it plausibly a real name (heuristic — length, chars, shape)?
- IP + fingerprint: does the submit originate from an IP seen on the builder's own sessions? (Self-vouching red flag.)
- Token pattern: was the token redeemed instantly after creation, or after a natural delay?
- Duplicate content: hash the vouch text; has it been submitted elsewhere?

### LLM-assisted signals (Haiku)

```
<system>
Classify this vouch's plausibility. A real vouch from a real person usually:
- Mentions specific things the builder did (cite specifics, not just generic praise)
- Carries a coherent relationship context (classmate, customer, colleague)
- Uses natural language (not template-y, not LLM-generated looking)

A fake/inflated vouch often:
- Is generic praise ("incredible talent", "best I've worked with")
- Has no specifics about what the builder actually did
- Has a too-perfect tone or awkward grammar

INPUT:
- Vouch content: {content}
- Voucher: {authorName}, {authorRole}
- Builder: {name}, evidenceTrack {track}
- Builder's published milestones (titles only): {list}

OUTPUT:
{
  "plausibilityScore": 0-1,
  "reasons": string[],             // e.g. ["too_generic", "no_specifics", "possible_llm_generated"]
  "humanExplanation": string
}
</system>
```

Temperature: 0. Deterministic.

### Composite scoring

```
composite = 0.4 * serverSideScore + 0.6 * llmScore

if composite < 0.4 → severity: 'warn'
if composite < 0.2 → severity: 'block' (hidden from public display until reviewed)
else → severity: 'info' (just a score in the audit trail)
```

### Triangulation (optional, higher-confidence)

If voucher email is provided:

- Check against cohort roster (is this a pod member? co-cohort?).
- Check against LinkedIn (if we have a cached LinkedIn URL for that email).
- Check against past vouches (has this voucher vouched for others? pattern?).

Triangulation is opportunistic — if we find a signal, it raises confidence. No hit is not a fail.

---

## 9.3 Metric claim checks

When a milestone is published with a metric (e.g. `metric: { label: 'monthly_revenue', value: 1847, unit: 'usd' }`), check:

1. **Source exists.** If `source !== 'manual'`, is there a recent `Metric` record from that source in the right window? If not, flag.
2. **Source agrees.** If source is e.g. 'square', compare value to Square-sourced aggregate for same period. Tolerance: ±5%.
3. **Manual metrics get scrutiny.** Manual metrics are lower-trust by default. If a builder claims a number that:
   - Is 10x any prior manual or source metric in the last 30 days → flag `suspicious_jump`.
   - Has no evidence source connected that could plausibly produce it → flag `unsupported_source_claim`.
4. **Pattern anomalies.** If a builder's metrics are all round numbers (1000, 5000, 10000) when their source-backed peers show irregular numbers → flag `suspicious_roundness`.

### Implementation

- Server-side computes signals.
- Haiku call optional for judgment on borderline cases: "given the builder's profile and public milestones, does {claim} fit?"

---

## 9.4 URL evidence checks

When a milestone has `evidenceLinks` or a photo URL:

### URL resolves

- HEAD request with 5s timeout.
- 2xx → `url_live`.
- 3xx to same domain → follow and re-check.
- 4xx/5xx → `url_dead`.

### Content plausibility

- Fetch HTML, parse OG tags + title + h1 text.
- Haiku check:
  ```
  The milestone says: "{shipped content}"
  The URL leads to: title="{title}", og:description="{desc}", h1="{h1}"
  Does the URL support the claim?
  ```
- Output: `{ supports: 'yes' | 'partial' | 'no', reason: string }`.

### Photo-URL checks (v2.5 if time allows)

- Reverse image search (via vision model) — does this photo appear on third-party sources? If it's a stock photo, flag.
- OCR check: if photo contains watermarks matching the builder's claimed source? (E.g. claims "Square dashboard screenshot" but watermark says "Shopify".)

---

## 9.5 Flag persistence

Every check produces a `VerifierFlag`:

```ts
interface VerifierFlag {
  id;
  targetType: "vouch" | "milestone" | "metric";
  targetId;
  builderId; // whose content
  chapterId; // organizer jurisdiction
  agentActionId;
  severity: "info" | "warn" | "block";
  reasons: string[]; // structured codes
  reasonNotes?: string;
  status: "open" | "reviewed-ok" | "reviewed-removed" | "dismissed";
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt;
}
```

- `info` flags exist only in the audit trail; not surfaced to UI.
- `warn` flags appear in the organizer's review queue; content remains visible.
- `block` flags hide the content from public view until an organizer reviews.

---

## 9.6 Review queue

`GET /api/organize/chapters/[chapter]/verifier/queue`

- Auth: organizer.
- Query: `?severity=&status=&since=`.
- Response: flags sorted by severity desc, createdAt desc, with preview of the underlying content + structured reasons + human explanation.

`POST /api/organize/chapters/[chapter]/verifier/flags/[id]/review`

- Auth: organizer.
- Body: `{ decision: 'ok' | 'remove' | 'dismiss', note?: string }`.
- Flow:
  - `ok`: set `status: 'reviewed-ok'`; if content was blocked, unblock.
  - `remove`: set `status: 'reviewed-removed'`; soft-delete target (`deletedAt`); notify builder via email.
  - `dismiss`: set `status: 'dismissed'`; content stays as-is.
- Record reviewer decision in AgentAction to feed eval loop.
- Response: 200.

---

## 9.7 Builder-facing transparency

Builders see flags on their own content:

`GET /api/builder/me/verifier/flags`

- Auth: self.
- Response: flags on own content with explanation.

Purpose: transparency. A builder whose vouch is flagged knows and can intervene (e.g. ask the voucher to revise).

`POST /api/builder/me/verifier/flags/[id]/acknowledge`

- Auth: self.
- Flow: no data change, just logs that builder saw it. Used for tracking "did we communicate this clearly?"

---

## 9.8 Eval

Regressions matter here more than features. Hold harness with seeded adversarial examples:

### Fixture set

`apps/web/tests/fixtures/verifier/` contains:

- 30 legitimate vouches (expect `severity: 'info'`).
- 30 obviously-fake vouches (generic, template-y, LLM-generated; expect `severity: 'warn'` or `block`).
- 20 borderline cases (human-labeled: OK, FLAG).

### Metrics

| Metric                                 | Target                        |
| -------------------------------------- | ----------------------------- |
| FP rate (legit flagged as warn/block)  | < 5%                          |
| FN rate (fake passed as info)          | < 10%                         |
| Latency per check                      | < 5s p95                      |
| Organizer disagreement rate with agent | tracked; drives prompt tuning |

Weekly: replay full fixture set; assert FP and FN within thresholds. Block deploy if regression.

---

## 9.9 Cost

Per check:

- Server-side signals: $0
- Haiku judgement: ~$0.002
- URL fetch + parse: ~$0.001

Expected per builder per cohort: ~5 vouches × $0.002 + 10 milestones with URLs × $0.003 = $0.04.

Total per cohort of 20: ~$0.80.

---

## 9.10 Autonomy boundaries

1. **No auto-remove.** Even severity `block` only hides from public view — it does not delete the content.
2. **No builder contact.** Verifier does not email the builder; only the organizer's review action triggers communication.
3. **No data outside declared tools.** No web search beyond declared URL fetch + LinkedIn API when connected.
4. **Explainability required.** Every flag includes `humanExplanation`; flags without explanations are rejected by the service.

---

## 9.11 Testing

### Unit

- Each signal computation (disposable-email check, domain check, triangulation) isolated test.
- Composite scoring with table-driven inputs.

### Integration

- Full flow: submit vouch → check fires → flag persists → organizer reviews → decision → content updates.
- URL check: URL returns 200 with matching content → info; URL returns 404 → warn `url_dead`.

### Adversarial

- Prompt injection in vouch content trying to override system prompt → rejected.
- Voucher email from a trusted domain but content is generic → should still warn.
- Metric claim that matches Square data exactly → passes with `info`.
- Metric claim 50% above Square data → warns.

---

## 9.12 Rollout

1. **Phase 1:** deploy with severity `block` disabled — all flags land as `info` or `warn`, review queue populates without affecting public display.
2. **Phase 2:** enable `block` severity for vouches only, after 2 weeks of queue review shows < 5% FP.
3. **Phase 3:** enable `block` for metric claims, same gate.
4. **Phase 4:** enable `block` for URL evidence.

Kill switch: `FEATURE_VERIFIER_AGENT_BLOCK_ENABLED` env to revert to flag-only mode.

---

## 9.13 Estimate

| Area                                                                   | Days |
| ---------------------------------------------------------------------- | ---- |
| Server-side signals (domain, disposable email, fingerprint, duplicate) | 2    |
| LLM vouch plausibility prompt + validator                              | 1.5  |
| Metric consistency checks                                              | 1.5  |
| URL evidence check (HEAD + content Haiku)                              | 2    |
| Triangulation stub (LinkedIn / past cohort)                            | 1    |
| Flag persistence + review queue                                        | 2    |
| Builder-facing transparency surface                                    | 1    |
| Eval harness + fixtures                                                | 2    |
| Tests (adversarial-heavy)                                              | 2    |

**Total: ~15 engineering-days** (v2 — not in 90-day plan).
