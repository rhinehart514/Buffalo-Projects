# 12 · Notifications

> Outbound email + SMS + push, inbound email + SMS parsing, digests, and the comms queue that gates agent drafts.

## Purpose

Every outbound communication from Buffalo runs through this layer. Transactional emails, digest emails, cohort weekly comms, sponsor follow-ups, drift nudges, vouch requests. Same machinery for inbound: `log@buffalo.build`, Twilio SMS capture. Deliverability, preference management, quiet hours, and opt-outs centralized here.

## Dependencies

- `01-data-model.md` — NotificationPreference, InboundMessage
- `02-auth-rbac.md` — who can trigger sends
- `08-operator-agent.md` — comms queue is the primary agent-drafted outbound source
- `apps/web/src/services/emailTransport.ts` (existing) — low-level transport wrapper
- `apps/web/src/services/notificationService.ts` (existing) — high-level send interface
- `apps/web/src/services/viewNotificationService.ts` (existing)
- `nodemailer` (existing) + Resend primary provider
- `twilio` (NEW) for SMS

## Data model

### Collection paths

```
notificationPreferences/{uid}
notificationDeliveries/{id}
inboundMessages/{id}
bounceHistory/{email-or-phone}
phoneVerifications/{uid}
```

### Interfaces

```ts
interface NotificationPreference {
  uid: string;
  email: {
    address: string;
    verified: boolean;
    transactional: boolean; // always true, cannot disable
    weeklyDigest: boolean;
    viewNotifications: boolean;
    cohortComms: boolean;
    vouchNotifications: boolean;
    driftNudges: boolean;
    employmentUpdates: boolean;
  };
  sms: {
    phoneNumber?: string; // E.164 format
    phoneVerified: boolean;
    driftNudges: boolean;
    demoDayReminders: boolean;
  };
  push: {
    // v2
    enabled: boolean;
    subscriptions: PushSubscription[];
  };
  quietHours: {
    enabled: boolean;
    start: string; // HH:mm, e.g. '22:00'
    end: string; // HH:mm, e.g. '07:00'
    timezone: string; // IANA, e.g. 'America/New_York'
  };
  globalUnsubscribe: boolean; // emergency off-switch
  createdAt: Date;
  updatedAt: Date;
}

interface InboundMessage {
  id: string;
  channel: "email" | "sms";
  from: string; // email address or phone number
  to: string; // receiving address/number
  matchedBuilderId?: string; // null if no match
  chapterId?: string; // resolved from 'to' address
  subject?: string; // email only
  body: string;
  bodyHtml?: string; // email only
  attachments: Array<{
    filename: string;
    contentType: string;
    size: number;
    storageUrl?: string; // after upload to Firebase Storage
  }>;
  processedStatus:
    | "pending"
    | "processed"
    | "skipped-no-match"
    | "skipped-rate-limit"
    | "skipped-dkim-fail"
    | "error";
  processedAt?: Date;
  createdWorkEntryId?: string;
  createdMilestoneId?: string;
  errorMessage?: string;
  providerMessageId?: string;
  dkimPass?: boolean; // email only
  receivedAt: Date;
  createdAt: Date;
}

interface BounceHistoryEntry {
  id: string;
  address: string; // email or phone
  channel: "email" | "sms";
  bounceType: "hard" | "soft" | "complaint";
  providerMessageId?: string;
  providerReason?: string;
  deliveryId: string; // reference to NotificationDelivery
  autoDisabled: boolean; // whether we auto-disabled the channel
  occurredAt: Date;
  createdAt: Date;
}

interface PhoneVerification {
  uid: string;
  phoneNumber: string;
  code: string; // 6-digit
  attemptsRemaining: number; // starts at 3
  expiresAt: Date; // 10 min TTL
  createdAt: Date;
}
```

### Indexes

```
notificationDeliveries:(recipientBuilderId, createdAt) — delivery history per user
notificationDeliveries:(template, status, createdAt) — template health dashboard
notificationDeliveries:(chapterId, status, createdAt) — chapter-scoped delivery
notificationDeliveries:(cohortId, status) — cohort comm tracking
notificationDeliveries:(providerMessageId) — webhook lookups
inboundMessages:(matchedBuilderId, createdAt) — builder's inbound history
inboundMessages:(processedStatus, createdAt) — processing queue / errors
bounceHistory:(address) — bounce lookup by email/phone
bounceHistory:(channel, occurredAt) — bounce rate monitoring
phoneVerifications:(uid) — lookup active verification
```

## Architecture

```
[trigger source]
  │
  ▼
notificationService.send*  →  preferenceCheck → templateRender → enqueue
                                                                    │
                                                                    ▼
                                                    Upstash QStash queue
                                                                    │
                                                                    ▼
                                                    transport worker:
                                                      - email → Resend / Nodemailer SMTP
                                                      - sms   → Twilio
                                                      - push  → Web Push (v2)
                                                                    │
                                                                    ▼
                                                    delivery record persisted
                                                                    │
                                                                    ▼
                                                    Webhook: bounce / complaint / delivered
                                                                    │
                                                                    ▼
                                                    Update delivery + preferences (auto opt-out on hard bounce)
```

Inbound:

```
Provider webhook (Resend inbound / Twilio)
  │
  ▼
Signature verify  →  match sender to builder  →  InboundMessage persisted
                                                         │
                                                         ▼
                                                 enqueue evidence.normalize
                                                         │
                                                         ▼
                                                 WorkEntry + Milestone draft (via Coach Agent)
```

## Surface map

```
Outbound send (internal to services):
  notificationService.send({ channel, template, recipients, data, triggerSource })

Comms queue (agent-drafted):
  See 08-operator-agent.md §8.3 — GET/POST /api/organize/.../comms[/draft|/send|/edit|/skip]

Transactional (direct sends, no queue):
  [service] sendVerifyEmail(uid, email)
  [service] sendPasswordResetEmail(uid, email)
  [service] sendInviteEmail(to, invite)
  [service] sendVouchThankYou(vouchId)
  [service] sendViewNotification(builderId, viewer)   (existing)

Digest (scheduled):
  [cron] /api/cron/digest-weekly-builder        every Friday 17:00 ET
  [cron] /api/cron/digest-weekly-employer       every Monday 09:00 ET (saved searches)
  [cron] /api/cron/digest-weekly-organizer      every Monday 07:00 ET (cohort status)

Preferences:
  GET/PATCH /api/builder/me/notifications       read/write NotificationPreference
  POST /api/builder/me/notifications/phone/verify-start
  POST /api/builder/me/notifications/phone/verify-complete   body: { code }
  POST /api/notifications/unsubscribe/[token]   public, one-click unsubscribe from email

Inbound:
  POST /api/webhook/twilio-sms                  SMS inbound
  POST /api/webhook/email-inbound               Resend / Postmark inbound

Provider webhooks:
  POST /api/webhook/resend/events               delivered, bounced, complained
  POST /api/webhook/twilio/status               delivered, failed
```

---

## 12.1 Channels and providers

### Email

Primary: **Resend** (`@resend/node` or via `emailTransport.ts` wrapper).
Fallback: SMTP via Nodemailer (existing).

`From` identity:

- `Buffalo <noreply@buffalo.build>` for transactional + agent-drafted comms sent from chapter accounts.
- `[Chapter] via Buffalo <[slug]@buffalo.build>` for chapter-specific comms.
- Reply-to: always the organizer's actual email for chapter comms.

DKIM + SPF + DMARC on `buffalo.build`. Subdomains for chapters share DKIM key.

### SMS

Provider: **Twilio**.

`From`: one US number (v1). Chapter-specific numbers v2.

Phone verification required before SMS is enabled for any builder (see `02-auth-rbac.md` and below).

### Push (v2)

Web Push via VAPID. Enrolled per-browser. Optional.

---

## 12.2 Notification service interface

```ts
// apps/web/src/services/notificationService.ts (extend existing)

type Channel = "email" | "sms" | "push";

interface SendInput {
  channel: Channel;
  template: TemplateKey;
  recipients: {
    type: "builder" | "email" | "phone" | "cohort" | "pod";
    ids: string[];
  };
  data: Record<string, unknown>; // template variables
  triggerSource: {
    kind:
      | "transactional"
      | "digest"
      | "cohortComm"
      | "sponsorComm"
      | "driftNudge"
      | "agentDraft";
    agentActionId?: string; // if agent-drafted
    organizerUid?: string; // if organizer-approved
  };
  scheduleAt?: Date; // null = send now
  respectQuietHours?: boolean; // default true except transactional
  bypassPreferences?: boolean; // NEVER set true except for true transactional (password reset, verify)
}

interface SendResult {
  queued: number;
  skipped: Array<{ recipientId: string; reason: string }>;
  deliveryIds: string[];
}

async function send(input: SendInput): Promise<SendResult>;
```

### Preference check

Before enqueueing, for each recipient:

1. Load `NotificationPreference` doc.
2. Check channel enabled.
3. Check per-template toggle (e.g. `email.weeklyDigest`).
4. Check quiet hours: if within user's quiet hours window, delay send until after window unless transactional.
5. Check hard-bounce history: if previously hard-bounced, skip with reason `hard_bounce`.
6. Check unsubscribe: if unsubscribed from this template or globally, skip.
7. For SMS: verify `phoneVerified === true`.

Skips persisted in `notificationDeliveries/{id}` with `status: 'skipped'` + reason.

### Enqueue

All queued through Upstash QStash (or Firestore-triggered cloud function fallback). Never send synchronously except for critical transactional (password reset token).

Queue payload: `{ deliveryId, channel, to, renderedTemplate, meta }`.

---

## 12.3 Templates

Templates live in `apps/web/src/notifications/templates/<key>.ts`:

```ts
interface Template<Data> {
  key: TemplateKey;
  channel: Channel;
  subject?: (data: Data, ctx: RenderContext) => string; // email only
  plainText: (data: Data, ctx: RenderContext) => string;
  html: (data: Data, ctx: RenderContext) => string;
  smsBody?: (data: Data, ctx: RenderContext) => string; // sms only
  categoryKey:
    | keyof NotificationPreference["email"]
    | keyof NotificationPreference["sms"];
  transactional?: boolean; // skip preference checks when true
}
```

### v1 template list

Email:

- `transactional.emailVerify`, `transactional.passwordReset`, `transactional.inviteCohort`, `transactional.inviteOrg`.
- `vouch.thankYou`, `vouch.received` (to builder).
- `view.notification` (builder's page viewed — existing).
- `coach.draftsPending` (bundled: "you have 3 drafts awaiting review").
- `cohortComm.weekKickoff`, `cohortComm.midWeekCheckin`, `cohortComm.demoReminder`, `cohortComm.postCohortThanks`.
- `sponsorComm.initial`, `sponsorComm.reminder`, `sponsorComm.closeAsk`, `sponsorComm.thankYou`.
- `partner.rosterUpdate` (weekly digest for uni partners).
- `partner.savedSearchDigest` (weekly for employer partners).
- `digest.weeklyBuilder`, `digest.weeklyEmployer`, `digest.weeklyOrganizer`.
- `drift.nudgeBuilder`.
- `employment.introSent` (to alum when intro is sent).
- `employment.introReceived` (to employer).

SMS:

- `drift.nudgeBuilder` (short form).
- `demoDay.reminder`.
- `inbound.ack` (reply after inbound SMS processed).

### Rendering

Email templates render via `react-email` or a similar templating lib (not yet installed). For v1, lean on a lightweight MJML-free approach: React components that render to HTML via `renderToStaticMarkup` plus a text fallback.

Keep HTML inline-styled (Gmail/Outlook quirks). No external CSS.

All templates include:

- Footer with:
  - Link to preferences page.
  - One-click unsubscribe link (via `/api/notifications/unsubscribe/[token]`).
  - Buffalo identity + physical address (CAN-SPAM).
  - For chapter-specific emails: chapter + organizer identity.

---

## 12.4 Transactional sends

Triggered directly by service calls, bypass queue for time-critical:

```ts
await notificationService.send({
  channel: "email",
  template: "transactional.emailVerify",
  recipients: { type: "email", ids: [email] },
  data: { verifyUrl, name },
  triggerSource: { kind: "transactional" },
  respectQuietHours: false,
  bypassPreferences: true,
});
```

Rate-limited at the generator (e.g. max 5 password-reset sends per email per hour).

---

## 12.5 Digest sends

### Weekly builder digest

`POST /api/cron/digest-weekly-builder` (Friday 17:00 ET per recipient timezone)

- For each active builder (not paused):
  - Compute: new views on project page this week, new vouches, pod momentum, drift status.
  - Assemble data; render template `digest.weeklyBuilder`.
  - Send.
- Skip builders with `email.weeklyDigest === false`.

### Weekly employer digest

`POST /api/cron/digest-weekly-employer` (Monday 09:00 ET)

- For each employer partner:
  - Compute new matches against their saved searches.
  - Compute newly-eligible alumni (graduated this week).
  - Upcoming demo days.
- Send per-org.

### Weekly organizer digest

`POST /api/cron/digest-weekly-organizer` (Monday 07:00 ET)

- For each organizer of each active chapter:
  - Cohort state: drift summary, this week's comms queue status, pending sponsor follow-ups.
  - Key upcoming events (sessions, demo day).
- Send per-organizer.

---

## 12.6 Comms queue (the big one)

Already specified in `08-operator-agent.md` §8.3. Summarized here:

1. Agent drafts → `cohorts/{id}/comms/{id}` or `chapters/{id}/sponsorComms/{id}` with `status: 'pending'`.
2. Organizer reviews via UI.
3. Organizer approves → notificationService.send() → queue → send.
4. Delivery records persisted. Bounces feed back to update recipient prefs.

Never sends without explicit organizer approval.

---

## 12.7 Delivery tracking

Every outbound creates `notificationDeliveries/{id}`:

```ts
interface NotificationDelivery {
  id;
  channel: Channel;
  template: TemplateKey;
  to: string; // email, phone, or builderId
  recipientBuilderId?: string;
  triggerSource: SendInput["triggerSource"];
  status:
    | "queued"
    | "sending"
    | "delivered"
    | "bounced"
    | "complained"
    | "failed"
    | "skipped";
  provider: "resend" | "smtp" | "twilio";
  providerMessageId?: string;
  attempts: number;
  queuedAt: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  failedAt?: Date;
  lastError?: string;
  skippedReason?: string;
  chapterId?: string; // for chapter-scoped denormalization
  cohortId?: string;
}
```

Retention: 90 days.

### Provider webhooks

`POST /api/webhook/resend/events`

- Auth: Resend signature.
- Events: `email.delivered`, `email.bounced`, `email.complained`, `email.opened`, `email.clicked`.
- Flow:
  - Match by `providerMessageId` → update `NotificationDelivery.status`.
  - `bounced` (hard): mark recipient's `NotificationPreference.email.*` all to false; log in `bounceHistory`.
  - `complained` (spam report): same as hard bounce + flag for manual review.
  - `opened`/`clicked`: update engagement metrics (used to compute template health).

`POST /api/webhook/twilio/status`

- Auth: Twilio signature validate.
- Events: `delivered`, `failed`, `undelivered`.
- Flow: update delivery doc.

### Bounce handling

- Hard bounce: auto-disable all email channels for that address. Email the user via alternate channel if possible.
- Soft bounce: retry once after 1 hour. If second soft bounce, treat as hard.
- Complaint: immediate disable; notify admin.

---

## 12.8 Unsubscribe

One-click, token-based.

`GET /api/notifications/unsubscribe/[token]`

- Auth: none.
- Flow:
  1. Look up token → recipient + template-or-global scope.
  2. Apply unsubscribe:
     - Global: turn off all email except transactional.
     - Template-specific: turn off that template's category (e.g. `email.weeklyDigest`).
  3. Redirect to confirmation page.
- Response: 200 (HTML confirmation page or 302 to `/unsubscribed`).

Tokens are HMAC-signed over `{builderId + templateKey + issuedAt}` with a 1-year expiry. No lookup table needed.

---

## 12.9 Inbound email

### Setup

- Domain: `log@buffalo.build` (flagship) and `log@<chapter-slug>.buffalo.build` (chapters).
- Provider: Resend inbound webhooks (preferred); MX records delegated.

### Handler

`POST /api/webhook/email-inbound`

- Auth: Resend HMAC.
- Body: parsed email `{ from, to, subject, text, html, attachments[] }`.
- Flow:
  1. Verify signature + DKIM pass.
  2. Match `from` against a registered `Builder.email` (exact-match). If no match → `InboundMessage` with `processedStatus: 'skipped-no-match'`.
  3. Resolve target chapter from `to` address subdomain (or default flagship).
  4. Parse body:
     - Currency detection: regex `\$([\d,]+(?:\.\d{1,2})?)` → candidate metric.
     - Attachment images → upload to Firebase Storage under `builders/{uid}/evidence/{uuid}.{ext}`.
     - Short, plain-text body → use as Milestone content seed.
  5. Create `WorkEntry` (`source: 'email'`) + optional `Metric` + trigger Coach Agent for Milestone draft.
  6. Reply to sender: "Logged. Review at buffalo.build/dashboard/coach" (unless reply already suppressed per prefs).
  7. Persist `InboundMessage` with outcome.
- Response: 200.

### Security

- Require DKIM pass (Resend inbound provides flag).
- Rate limit per matched builder: max 10 inbound/hour.
- Disposable-email domains block-listed.
- Attachment size cap: 25 MB total; reject larger with friendly error reply.

---

## 12.10 Inbound SMS

### Handler

`POST /api/webhook/twilio-sms`

- Auth: `X-Twilio-Signature` validated.
- Body: Twilio form-encoded payload.
- Flow:
  1. Validate signature.
  2. Look up `NotificationPreference` where `sms.phoneNumber === From && sms.phoneVerified === true`.
  3. If no match: persist InboundMessage `skipped-no-match`; reply with `"Not linked. Go to buffalo.build/link to register your number."`.
  4. If match:
     - Download media URLs (Twilio expires URLs quickly) → Firebase Storage.
     - Create `WorkEntry` with `source: 'sms'`, title = Body (truncated), photos.
     - Trigger Coach Agent for draft milestone.
     - Reply: `"Logged. Review at buffalo.build/dashboard/coach"`.
  5. Persist InboundMessage.
- Response: TwiML `<Response><Message>...</Message></Response>`.

### Phone verification flow

`POST /api/builder/me/notifications/phone/verify-start`

- Auth: self.
- Body: `{ phoneNumber: string (E.164) }`.
- Flow: generate 6-digit code, store in `phoneVerifications/{uid}` with 10-min TTL + 3-try cap, send via Twilio.
- Response: 200.

`POST /api/builder/me/notifications/phone/verify-complete`

- Auth: self.
- Body: `{ code: string }`.
- Flow: verify code; on success set `NotificationPreference.sms.phoneNumber` + `phoneVerified: true`.
- Response: 200.

---

## 12.11 Preferences management

`GET /api/builder/me/notifications`

- Auth: self.
- Response: current `NotificationPreference`.

`PATCH /api/builder/me/notifications`

- Auth: self.
- Body: subset of preferences.
- Validation: cannot set transactional preferences to `false` (always on).
- Response: updated preferences.

Defaults on account creation:

- Email: transactional on, digest on, view notifications on, everything else off.
- SMS: disabled (requires explicit phone verify + opt-in).
- Quiet hours: 22:00-07:00 in detected timezone (or unset).

---

## 12.11.1 Error cases

| Endpoint                                                   | Code | Condition                                                  |
| ---------------------------------------------------------- | ---- | ---------------------------------------------------------- |
| `GET /api/builder/me/notifications`                        | 401  | Not authenticated                                          |
| `PATCH /api/builder/me/notifications`                      | 400  | Invalid preference values, trying to disable transactional |
| `POST /api/builder/me/notifications/phone/verify-start`    | 400  | Invalid E.164 phone number                                 |
| `POST /api/builder/me/notifications/phone/verify-start`    | 429  | Rate limit: max 3 verify attempts per hour                 |
| `POST /api/builder/me/notifications/phone/verify-complete` | 400  | Invalid or expired code                                    |
| `POST /api/builder/me/notifications/phone/verify-complete` | 429  | Max attempts exceeded                                      |
| `POST /api/notifications/unsubscribe/[token]`              | 400  | Invalid token signature                                    |
| `POST /api/notifications/unsubscribe/[token]`              | 410  | Token expired (> 1 year)                                   |
| `POST /api/webhook/twilio-sms`                             | 401  | Invalid Twilio signature                                   |
| `POST /api/webhook/twilio-sms`                             | 429  | Rate limit: > 10 inbound/hour from same number             |
| `POST /api/webhook/email-inbound`                          | 401  | Invalid Resend signature or DKIM failure                   |
| `POST /api/webhook/email-inbound`                          | 413  | Attachment too large (> 25 MB)                             |
| `POST /api/webhook/email-inbound`                          | 429  | Rate limit: > 10 inbound/hour from same address            |
| `POST /api/webhook/resend/events`                          | 401  | Invalid Resend signature                                   |
| `POST /api/webhook/twilio/status`                          | 401  | Invalid Twilio signature                                   |

---

## 12.12 Testing

### Unit

- Preference check for every template × channel combination.
- Quiet hours time-window math (including timezone boundaries).
- Bounce handling state machine.
- Template render: every template produces valid HTML + text fallback.

### Integration

- Full send → delivered → provider webhook → delivery record updated.
- Full inbound SMS: Twilio → webhook → InboundMessage → Coach Agent draft → appears in dashboard.
- Unsubscribe: click link → flag flipped → subsequent send skipped with reason.

### Adversarial

- Spoofed `From` email without DKIM → rejected.
- Twilio webhook with invalid signature → 401.
- 10,000 inbound SMS in 60s (abuse) → rate-limit cleanly.
- Unsubscribe token from 2 years ago → rejected (expired).

---

## 12.13 Compliance

- CAN-SPAM: physical address + unsubscribe in every commercial email.
- GDPR/CCPA: on user deletion request, hard-delete NotificationPreference + anonymize NotificationDelivery after 30 days.
- TCPA: SMS requires explicit verified consent. Every SMS includes `Reply STOP to unsubscribe`. STOP keyword handled at Twilio level → automatic unsubscribe.

---

## 12.14 Observability

PostHog events:

- `notification.queued`, `notification.sent`, `notification.delivered`, `notification.bounced`, `notification.clicked`, `notification.unsubscribed`.
- Template-level click-through + open rates tracked.
- Dashboard per template: delivery rate, bounce rate, complaint rate, engagement.

Alerts:

- Bounce rate > 5% on any template in 24h → PagerDuty (or Slack webhook).
- Resend API error rate > 10% in 5min → same.
- Twilio error rate > 10% in 5min → same.

---

## 12.15 Estimate

| Area                                                                | Days |
| ------------------------------------------------------------------- | ---- |
| Notification service interface + preference checks + quiet hours    | 3    |
| Template system + v1 template library                               | 4    |
| Outbound queue + worker + retries                                   | 2    |
| Delivery tracking + provider webhooks                               | 2    |
| Digest crons (builder, employer, organizer)                         | 3    |
| Unsubscribe flow                                                    | 1    |
| Inbound email handler                                               | 3    |
| Inbound SMS handler + phone verification                            | 2    |
| Preference management endpoints                                     | 1.5  |
| Compliance hardening (CAN-SPAM footer, STOP keyword, deletion flow) | 1.5  |
| Tests (unit + integration + adversarial)                            | 3    |

**Total: ~26 engineering-days** (v1 scope).
