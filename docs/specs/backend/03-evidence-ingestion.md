# 03 · Evidence Ingestion

> Every pathway by which real-world work becomes a `WorkEntry` → `Milestone` on a builder's project page. The heart of the v1 product.

## Purpose

Define the six ingestion pathways: **GitHub** (existing), **Square** (NEW), **Instagram** (NEW), **Substack** (NEW), **GBP** (existing, extend), **Manual upload** (extend), and **SMS/Email inbound** (NEW). Each has its own OAuth/auth model, its own webhook/poll cadence, and its own normalization rules — all converging on the same `WorkEntry` and `Milestone` schemas.

## Dependencies

- `01-data-model.md` (WorkEntry, Milestone, EvidenceSource, WebhookDelivery, Metric)
- `02-auth-rbac.md` (who can connect sources)
- `apps/web/src/lib/tokenEncryption.ts` (existing)
- `apps/web/src/services/workEntryService.ts` (existing — extend for new sources)
- `apps/web/src/services/milestoneService.ts` (existing)
- `@octokit/rest` (existing)
- New provider SDKs:
  - `squareup` (Square Node SDK) for Square
  - Meta's official Instagram Graph API (plain fetch — no SDK)
  - `rss-parser` for Substack polling
  - `twilio` for SMS
  - Inbound email provider (Resend inbound webhooks or Postmark)

## Architecture

```
                                        ┌──────────────────────┐
Provider webhook / OAuth / upload  ───> │ /api/webhook/[src]   │ signature verify
                                        │ /api/oauth/[src]     │ idempotency dedup
                                        │ /api/evidence/*      │ persist raw
                                        └────────┬─────────────┘
                                                 │ enqueue
                                                 ▼
                                        ┌──────────────────────┐
                                        │ normalizationService │ provider-specific → WorkEntry
                                        └────────┬─────────────┘
                                                 │
                              ┌──────────────────┼──────────────────┐
                              ▼                  ▼                  ▼
                     builders/{uid}/       builders/{uid}/    (optional)
                     workEntries/{id}      metrics/{id}       Coach Agent invocation
                                                                   → draft Milestone
```

Everything non-trivial is async. Webhook handlers return 2xx in < 500ms and queue the work.

## Queue infrastructure

Use Upstash QStash (Vercel-friendly) for async processing. Alternative: Firestore-polled Cloud Function cron if QStash is overkill for v1.

`apps/web/src/services/queue.ts` (NEW):

```ts
export async function enqueue(
  topic: string,
  payload: unknown,
  opts?: { delaySeconds?: number },
): Promise<string>;
export async function enqueueDLQ(
  topic: string,
  payload: unknown,
  error: Error,
): Promise<string>;
```

Topics:

- `evidence.normalize` — every webhook delivery dispatches here
- `agent.coach.draft` — after normalization, trigger Coach Agent draft
- `evidence.health-check` — hourly URL health check
- `metric.rollup` — nightly metric aggregation

DLQ: failed deliveries retry 3× with exponential backoff, then land in `webhookDeliveries` with `processedStatus: 'failed'`.

---

## 3.1 GitHub (existing — hardening)

### Current state (from codebase survey)

- OAuth flow exists (`apps/web/src/services/firebaseAuth.ts` + `apps/web/app/api/github/*`).
- `Builder.githubAccessToken` stored encrypted.
- `GitHubStats` populated via `apps/web/src/services/githubStatsService.ts`.
- Commits and releases flow into `WorkEntry` via existing handlers.
- Webhook endpoint likely at `/api/github/webhook` — verify it validates signatures.

### v1 hardening

1. **Move token storage** from `Builder.githubAccessToken` to `builders/{uid}/evidenceSources/github` per new schema. Dual-read for one release, then migrate.
2. **Tighten commit-to-milestone inference rule**:
   - Default: commits update `lastActiveAt` only; create `WorkEntry` but not `Milestone`.
   - Promote to milestone when commit message contains `[log]`, `[ship]`, `[launch]` tags OR commit is part of a release.
   - Rationale: reduces noise; every push used to spam the feed.
3. **Signature verification** (if missing): verify `X-Hub-Signature-256` against `GITHUB_WEBHOOK_SECRET` env. Reject mismatches with 401.
4. **Idempotency**: `WebhookDelivery.id = "github_${delivery_id_header}"`. Duplicate delivery → 200 noop.
5. **Add event types:**
   - `push` — existing
   - `release` — existing
   - `deployment_status` — existing (updates project status to live/down)
   - `issues.closed` — NEW, optional (only if builder opts in; creates milestone for "closed issue X")

### Endpoint contracts

`POST /api/webhook/github`

- Auth: HMAC signature header only.
- Body: GitHub webhook payload.
- Side effects: WebhookDelivery record, WorkEntry per commit/release, optional Milestone draft via Coach Agent.
- Response: `{ status: 'ok' | 'skipped' }`.

`POST /api/oauth/github/callback`

- Auth: state param + Firebase session cookie.
- Flow: exchange code for tokens → encrypt → upsert `evidenceSources/github`.
- Response: redirect to `/dashboard/evidence?connected=github`.

---

## 3.2 Square (NEW)

### Why

Core evidence source for physical-product builders (bakers, makers, local retail). Free dev API, OAuth based, generous webhook coverage.

### OAuth

Standard OAuth 2.0. App registered in Square Dev Dashboard. Scopes:

- `MERCHANT_PROFILE_READ` — merchant name, address
- `ORDERS_READ` — order history
- `ITEMS_READ` — catalog
- `PAYMENTS_READ` — revenue aggregation

### Endpoints

`GET /api/oauth/square/start`

- Auth: Firebase session.
- Response: 302 redirect to Square authorize URL with state.

`POST /api/oauth/square/callback`

- Auth: state param + Firebase session.
- Body: Square returns `code`.
- Flow: exchange for access + refresh → encrypt → upsert `evidenceSources/square` with `merchantId` → register webhook subscription.
- Response: redirect to `/dashboard/evidence?connected=square`.

`POST /api/webhook/square`

- Auth: verify `X-Square-HMACSHA256-Signature` against `SQUARE_WEBHOOK_SIGNATURE_KEY`.
- Events: `order.created`, `order.updated`, `payment.created`, `catalog.version.updated`.
- Dedup: `WebhookDelivery.id = "square_${event_id}"`.
- Side effects:
  - `order.created` → WorkEntry with `source: 'square_order'`, `occurredAt: order.created_at`, title includes order total and item count.
  - `catalog.version.updated` → pull catalog diff, create WorkEntry per new item (`source: 'square_catalog'`).
  - Aggregate metric: nightly job computes `monthly_revenue` Metric.

### Normalization rules

| Square event                            | WorkEntry fields                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------ |
| `order.created` (state: COMPLETED)      | `source='square_order'`, `title='Order: 4 items, $47.25'`, `occurredAt=order.completed_at` |
| `order.fulfilled`                       | Update existing WorkEntry to mark fulfilled                                                |
| `catalog.version.updated` with new item | `source='square_catalog'`, `title='Listed: Chocolate Chip Cookies (6pk)'`                  |
| `payment.created`                       | Aggregated only — no WorkEntry per payment (too noisy)                                     |

### Metrics

Nightly job at 02:00 America/New_York (`apps/web/scripts/cron-metrics-rollup.mjs`). All writes use the `Metric` enum from `01-data-model.md`; custom labels go through `label: 'custom'` + `customLabel`.

```
For each builder with Square connected:
  rolling 30d revenue   → Metric { label: 'monthly_revenue', value, unit: 'usd', source: 'square', periodStart, periodEnd }
  unique customer count → Metric { label: 'custom', customLabel: 'customers', value, unit: 'count', source: 'square' }
  repeat-customer share → Metric { label: 'custom', customLabel: 'repeat_rate', value, unit: 'percent', source: 'square' }
```

### Testing

- Sandbox merchant ID provisioned in dev env.
- Replay fixture: 10 orders, 1 catalog update, 2 refunds → assert 12 WorkEntries + 3 Metrics.
- Idempotency: replay the same delivery → 0 new entries.

### Estimate

**5 engineering-days** (OAuth + webhook + normalization + tests).

---

## 3.3 Instagram Graph API (NEW)

### Why

Core for content builders and service providers who live on IG. Official API is constrained (Business accounts only, Meta review required) but free.

### OAuth

Facebook Login via Instagram Graph API. User must have:

- Instagram Business or Creator account
- Connected to a Facebook Page

Scopes:

- `instagram_basic`
- `instagram_manage_insights`
- `pages_show_list`
- `pages_read_engagement`

### Meta App Review gate

Meta requires app review for production use of these scopes. Process:

1. Register Meta developer account, create app.
2. Submit for review with screencast showing use case ("verified accelerator program showing public business engagement").
3. Review takes 2-4 weeks.
4. **Start submission Week 1 of build.** Non-approved app is development-mode only (up to 5 test users).

### Endpoints

`GET /api/oauth/instagram/start`

- Auth: Firebase session.
- Response: 302 redirect to Meta OAuth.

`POST /api/oauth/instagram/callback`

- Auth: state + Firebase session.
- Flow: exchange short-lived token for long-lived (60-day) token → encrypt → upsert `evidenceSources/instagram`.
- Response: redirect to `/dashboard/evidence?connected=instagram`.

### Polling strategy

Instagram webhooks are limited and unreliable. Poll instead:

`POST /api/cron/instagram-sync` (Vercel cron, every 6 hours)

- Auth: `x-vercel-cron-signature` or secret header.
- Flow: for each connected builder, fetch:
  - `/{user-id}/media?fields=id,caption,media_type,media_url,permalink,timestamp,like_count,comments_count&since=<last-sync>`
  - `/{user-id}?fields=followers_count,media_count`
- Create WorkEntry per new post (`source: 'instagram_post'`).
- Update `followers` Metric.
- Dedup: `WorkEntry.id` includes post id.

### Normalization rules

| IG item                  | WorkEntry fields                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| New post                 | `source='instagram_post'`, `title=caption (first 120 chars)`, `occurredAt=timestamp`, `photoUrls=[media_url]`, `evidenceLinks=[permalink]` |
| Follower count delta > 0 | Not a WorkEntry — Metric only                                                                                                              |
| Reel                     | Same as post; `media_type` stored                                                                                                          |

Special rule: post caption contains `#shipped`, `#launched`, `#ship` → Coach Agent auto-promotes to Milestone draft.

### Token refresh

Long-lived tokens expire in 60 days. Nightly job refreshes tokens that expire in < 14 days via `/refresh_access_token` endpoint.

### Estimate

**7 engineering-days** (includes Meta review overhead).

---

## 3.4 Substack / Beehiiv / Ghost (NEW, RSS-based)

### Why

Content builders need this and their APIs vary too much. RSS is universal.

### Approach

No OAuth — builder pastes their publication's RSS feed URL.

`POST /api/evidence/substack/connect`

- Auth: Firebase session.
- Body: `{ feedUrl: string }` — validated by Zod.
- Flow:
  1. Fetch feed, validate it's a valid RSS with ≥ 1 item.
  2. Probe for publication name, author, latest post title.
  3. Upsert `evidenceSources/substack` with `externalId: <hash of feedUrl>`, `externalHandle: <publication name>`.
- Response: `{ source: EvidenceSource, recentPosts: [...] }`.

### Polling

`POST /api/cron/substack-sync` (Vercel cron, daily at 08:00 ET)

- For each connected feed, fetch, diff against last-seen GUID.
- Create WorkEntry per new post (`source: 'substack_post'`).
- Upsert `Metric { label: 'custom', customLabel: 'post_count', value, unit: 'count', source: 'substack' }` (cumulative count of posts seen).

### Subscriber count

RSS doesn't carry subscriber counts. Workaround:

1. Best effort: scrape the public profile page (`https://<pub>.substack.com/about`) — fragile.
2. Fallback: manual entry, quarterly reminder via notification.

Don't make subscriber count load-bearing in v1.

### Normalization

| RSS item | WorkEntry fields                                                                                     |
| -------- | ---------------------------------------------------------------------------------------------------- |
| New item | `source='substack_post'`, `title=item.title`, `occurredAt=item.pubDate`, `evidenceLinks=[item.link]` |

### Testing

- Feed URL validation (rejects non-RSS, rejects feeds with 0 items).
- Dedup by GUID (re-poll same feed → no new entries).
- Resilience: feed temporarily 5xx → mark source `stale`, not `disconnected`.

### Estimate

**3 engineering-days**.

---

## 3.5 Google Business Profile (existing — keep)

Already integrated per `GBPStats` type. Serves the baker/restaurant/local-service use case: reviews, ratings, impressions, bookings.

### v1 adjustments

1. Migrate token storage from `Builder.gbpAccessToken` to `evidenceSources/gbp` (dual-read for one release, then drop the legacy field).
2. Keep existing WorkEntry sources `gbp_review` and `gbp_milestone`.
3. Convert the existing `weeklyEngagement` array into `Metric` rows so the project page renders a sparkline/heatmap from a single source.

### Polling

GBP webhooks are unreliable. Continue with polling.

`POST /api/cron/gbp-sync` (Vercel cron, every 6 hours)

- Auth: `x-vercel-cron-signature` or shared secret header.
- For each connected location, fetch `accounts/{accountId}/locations/{locationId}/reviews` since `lastSyncedAt` and the `locations/{locationId}` insights endpoint for the trailing 7 days.
- Dedup: `WorkEntry.id = hash(builderId + 'gbp_review' + reviewId)`.

### Normalization rules

| GBP item                      | Output                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| New review                    | WorkEntry `source='gbp_review'`, `title='New review: 5★ — "great cookies"'`, `occurredAt=review.createTime`, `evidenceLinks=[review.url]`   |
| Daily impressions / actions   | `Metric { label: 'custom', customLabel: 'gbp_impressions', value, unit: 'count', source: 'gbp', periodStart, periodEnd }` (one row per day) |
| Average rating change         | `Metric { label: 'rating', value, unit: 'rating', source: 'gbp' }` whenever the rolling rating moves                                        |
| Booking confirmed (if scoped) | WorkEntry `source='gbp_milestone'`                                                                                                          |

### Testing

- Sandbox account with seeded reviews → assert WorkEntry per review + idempotent re-poll.
- Insights endpoint returns 0 rows → no Metric row written (don't pollute the time-series with zeros from gaps).
- Token revoked at provider → mark source `stale`, surface reconnect banner.

### Estimate

**1 engineering-day** (token migration + metric write path; polling already exists).

---

## 3.6 Manual Upload (extend existing)

### Why

Catch-all for evidence that doesn't come from an integrated source — photos of physical work, receipts, event attendance, testimonials in screenshots.

### Endpoints

`POST /api/evidence/manual`

- Auth: Firebase session.
- Content-Type: `multipart/form-data` (or JSON if URL-only).
- Fields:
  - `projectId?: string` — link to project
  - `title: string` (3-120 chars)
  - `description?: string` (up to 500 chars)
  - `evidenceUrls?: string[]` (optional supporting URLs; max 5)
  - `metricLabel?: string`, `metricValue?: number`, `metricUnit?`: the builder can log a number
  - `occurredAt?: ISO date` — defaults to now
  - `photos?: File[]` — up to 5, 10MB each, image/\*
- Flow:
  1. Rate-limit (30/min).
  2. Validate with Zod.
  3. Upload photos to Firebase Storage at `builders/{uid}/evidence/{uuid}.{ext}`.
  4. Create WorkEntry with `source: 'manual'`, `occurredAt`, `photoUrls`.
  5. If `metricLabel` provided, create Metric record.
  6. If `Builder.coach.autoDraftMilestones === true` (see `01-data-model.md` Builder schema), enqueue `agent.coach.draft` so the Coach Agent generates a Milestone draft.
- Response: `{ workEntry, metric?, storagePaths: string[] }`.

### Photo handling

- Client pre-compresses with `browser-image-compression` (already installed) to ≤ 1280px longest edge, 80% quality.
- Server validates magic bytes match claimed MIME (reject polyglot uploads).
- Server stores originals in Storage; generates and stores thumbnail (512px).
- URL for display uses signed-URL or Firebase public URL depending on `privacy` of parent Builder.

### UX affordances (not backend, but drives backend choices)

- Mobile PWA: deep-link shortcut `/dashboard/evidence/manual?quick=1` opens form with camera tab.
- Agent-assisted titling: if `title` is blank and photos present, Coach Agent suggests a title on submit.

### Estimate

**4 engineering-days** (file handling, storage, thumbnail generation, agent-assist hook).

---

## 3.7 SMS / Email inbound (NEW)

### Why

Lowest friction capture. Baker can text a photo from behind the counter. Revenue receipt forwarded from email becomes a metric.

### SMS (Twilio)

**Setup:**

- Provision one phone number (US, for v1 — `+1-xxx-BUFFALO`).
- Configure Twilio messaging webhook to `POST /api/webhook/twilio-sms`.

`POST /api/webhook/twilio-sms`

- Auth: Twilio signature validation (`X-Twilio-Signature` via `twilio.validateRequest`).
- Body: Twilio-formatted form data (`From`, `Body`, `NumMedia`, `MediaUrl0..N`).
- Flow:
  1. Verify signature.
  2. Look up sender in `notificationPrefs` where `phoneNumber === From && phoneVerified === true`.
  3. If no match: persist `InboundMessage` with `processedStatus: 'skipped-no-match'`; reply with `"Number not linked. Go to buffalo.build/link to register."`.
  4. If match: download media (Twilio URLs expire) → upload to Firebase Storage.
  5. Create WorkEntry (`source: 'sms'`), create Milestone draft via Coach Agent, reply with `"Logged. Review at buffalo.build/dashboard/coach"`.
  6. Persist `InboundMessage` with `processedStatus: 'created-milestone'`.
- Response: TwiML `<Response><Message>...</Message></Response>`.

**Phone verification flow** (separate):

- Builder enters phone in `/dashboard/profile/notifications` → server sends 6-digit code via Twilio → user enters code → `phoneVerified: true`.

### Email inbound

**Setup:**

- Domain: `log@buffalo.build` (or `@<chapter>.buffalo.build` for chapters).
- Provider: Resend inbound webhooks (preferred — same provider as outbound) OR Postmark inbound.
- MX records configured; provider forwards parsed email to our webhook.

`POST /api/webhook/email-inbound`

- Auth: provider-specific signature (Resend HMAC).
- Body: parsed email (from, subject, text, attachments[]).
- Flow:
  1. Match `from` against a registered builder email. If no match, skip.
  2. Parse body with heuristics:
     - `Subject: Receipt for $47.25` → `Metric { label: 'monthly_revenue', value: 47.25, unit: 'usd', source: 'manual' }` (single-receipt deltas roll into the nightly Square/manual revenue rollup).
     - Attachment image/\* → photo.
     - Plain body → description text.
  3. Create WorkEntry (`source: 'email'`) + optional Metric + Milestone draft.
  4. Persist `InboundMessage`.
- Response: 200 fast.

**Security:** email `From` can be spoofed. Mitigations:

- Require DKIM pass (Resend verifies).
- Match against `Builder.email` exact-match; no fuzzy matching.
- Rate-limit per matched builder (max 10 inbound/hour).

### Estimate

SMS: **2 engineering-days** (Twilio wiring + verification flow).
Email: **3 engineering-days** (provider setup + parsing + security hardening).

---

## 3.8 Evidence-source management (unified)

User-facing surface in `/dashboard/evidence`. Backend endpoints:

`GET /api/evidence/sources`

- Auth: Firebase session.
- Response: `{ sources: EvidenceSource[] }` with tokens stripped.

`POST /api/evidence/sources/:provider/disconnect`

- Auth: Firebase session (self-only).
- Flow: revoke token at provider if possible → mark `status: 'disconnected'` → clear encrypted tokens.
- Response: 200.

`POST /api/evidence/sources/:provider/sync-now`

- Auth: Firebase session (self-only).
- Rate limit: 2/hour per source per builder.
- Flow: enqueue immediate sync job for that provider.
- Response: 202 with `{ jobId }`.

`GET /api/evidence/sources/:provider/sync-status/:jobId`

- Auth: Firebase session.
- Response: `{ status: 'pending' | 'running' | 'done' | 'failed', lastSyncAt, itemsFound }`.

---

## 3.9 Deduplication and idempotency

Universal rule: a single piece of external evidence creates at most one WorkEntry and at most one Metric record per day per (builder, source, sourceRef).

Implementation:

- WorkEntry id is deterministic: `hash(builderId + source + sourceRef)`.
- `adminDb.collection('builders/{uid}/workEntries').doc(id).set(data, { merge: false })` — second write fails (idempotent).
- For metrics that are aggregates (e.g. `monthly_revenue`), one record per (builder, label, period) — upsert by deterministic id `metric_${builderId}_${label}_${periodStart}`.

## 3.10 URL health checking

`Project.projectUrlStatus` (`'live' | 'down' | 'unknown'`) already exists per `01-data-model.md`. v1 widens the surface from project URL only to every URL on a published milestone.

### Cron

`POST /api/cron/url-health` (Vercel cron, hourly; queue topic `evidence.health-check`)

- Auth: `x-vercel-cron-signature` or shared secret header.
- Pulls every distinct URL from `Project.projectUrl`, `Project.githubRepoUrl`, and `Milestone.evidenceLinks[]` where `publishedAt != null`.
- Per-host rate limit: max 1 request / 5s per registrable domain (avoid being mistaken for an attacker).
- Probe: `HEAD` first, fall back to `GET` (range 0-1024) if `HEAD` returns 405. 10s timeout. Treat 2xx/3xx as live, 4xx (except 429) and 5xx and timeouts as down.

### Side effects

- Update `Project.projectUrlStatus` and `projectUrlLastChecked`.
- For each `Milestone` whose `evidenceLinks` contain a dead URL: set `verifierFlags` (or a peer field) to include `'url-unreachable'` and persist a `VerifierFlag { severity: 'warn', reasons: ['url-unreachable'] }`. Don't unpublish — visible-but-flagged is the right UX so the builder fixes it.
- Recovery: when a previously-down URL returns 2xx for two consecutive checks, clear the flag.

### Service

`apps/web/src/services/urlHealthService.ts` (NEW). Pure function `checkUrl(url): Promise<{ status, latencyMs, finalUrl }>`. Cron handler is a thin loop over the URL set.

## 3.11 Error handling

Per `00-README.md` convention 7, every error returned to a caller carries a stable `code` field.

| Failure                   | Code                           | HTTP  | Action                                                                                                                        |
| ------------------------- | ------------------------------ | ----- | ----------------------------------------------------------------------------------------------------------------------------- |
| OAuth token expired       | `EVIDENCE_TOKEN_STALE`         | 200\* | Mark `evidenceSources/{provider}.status = 'stale'`. Email builder to reconnect. Surface in `/dashboard/evidence` with banner. |
| OAuth callback state bad  | `EVIDENCE_OAUTH_STATE_INVALID` | 400   | Reject; force restart from `/api/oauth/{provider}/start`.                                                                     |
| Webhook signature invalid | `EVIDENCE_WEBHOOK_BAD_SIG`     | 401   | Log + 401. Monitor: > 5 failures/hour pages an admin.                                                                         |
| Provider rate-limited us  | `EVIDENCE_PROVIDER_RATE_LIMIT` | 200   | Back off exponentially; retry via queue. Surface to builder only after 3 retries fail.                                        |
| Large payload (> 1MB)     | n/a                            | 200   | Persist to Firebase Storage, inline reference in `WebhookDelivery.bodyStoragePath`.                                           |
| Duplicate event           | n/a                            | 200   | Idempotent noop.                                                                                                              |
| Unknown event type        | n/a                            | 200   | Noop; log at info level.                                                                                                      |
| Normalization failed      | `EVIDENCE_NORMALIZE_FAILED`    | n/a   | Persist `WebhookDelivery.processedStatus = 'failed'` with `processError`; route to DLQ after 3 retries.                       |
| Sync-now over rate limit  | `EVIDENCE_SYNC_RATE_LIMITED`   | 429   | Reject; tell user when window resets.                                                                                         |
| Manual upload too large   | `EVIDENCE_UPLOAD_TOO_LARGE`    | 413   | Reject; client compresses harder.                                                                                             |
| Manual MIME mismatch      | `EVIDENCE_MIME_MISMATCH`       | 400   | Reject (magic bytes don't match claimed type — likely polyglot upload).                                                       |

\* Webhook handlers always return 2xx so the provider doesn't retry; the failure is recorded server-side and surfaced to the builder out-of-band.

## 3.12 Observability

PostHog events (server-side):

- `evidence.webhook.received` — provider, eventType
- `evidence.webhook.skipped` — reason
- `evidence.milestone.drafted` — source, builderId, draftId
- `evidence.sync.failed` — provider, builderId, error code
- `evidence.source.connected` — provider
- `evidence.source.disconnected` — provider, reason

## Testing

### Unit

**Happy path:**

- GitHub commit webhook normalizes to WorkEntry with correct sourceRef.
- Square payment webhook extracts revenue metric accurately.
- Instagram media webhook creates WorkEntry with photo URL.
- Substack RSS poll creates WorkEntry for new posts only.

**Edge cases:**

- GitHub commit with empty message → WorkEntry with fallback title.
- Square payment with refund (negative amount) → metric handled correctly.
- Instagram webhook with multiple media items → multiple WorkEntries created.

### Integration

**Happy path:**

- OAuth flow: start → callback → token stored encrypted → source connected.
- Webhook delivery: receive → verify signature → create WebhookDelivery → normalize → WorkEntry created.
- Sync-now: trigger → job queued → items fetched → WorkEntries created → status returned.

**Edge cases:**

- OAuth callback with expired state → redirect to restart flow.
- Duplicate webhook delivery (same providerEventId) → idempotent noop.
- Token refresh during sync → refreshed token stored, sync continues.

### Adversarial

- Invalid HMAC signature → 401, logged, no side effects.
- Oversized payload (> 1MB) → stored in Firebase Storage, not inline.
- Malformed JSON body → 400 with clear error, logged.
- OAuth token refresh storm (10 concurrent) → single refresh executed.
- Provider returns HTML instead of JSON → graceful failure, DLQ.

### Replay fixtures

Located at `apps/web/tests/fixtures/evidence/<provider>/*.json`:

- `github-push.json`, `github-release.json`, `github-deployment.json`
- `square-payment.json`, `square-refund.json`
- `instagram-media.json`, `instagram-story.json`
- `twilio-sms-inbound.json`
- `resend-email-inbound.json`

## Total estimate

| Source                         | Days                           |
| ------------------------------ | ------------------------------ |
| GitHub (hardening + migration) | 2                              |
| Square                         | 5                              |
| Instagram                      | 7 (incl. Meta review overhead) |
| Substack / RSS                 | 3                              |
| GBP migration                  | 1                              |
| Manual upload extensions       | 4                              |
| SMS inbound                    | 2                              |
| Email inbound                  | 3                              |
| Source management surface      | 2                              |
| Queue + normalization service  | 2                              |
| URL health extension           | 1                              |

**Total: ~32 engineering-days** (some parallelizable). Meta review is the longest-pole dependency; start Week 1.
