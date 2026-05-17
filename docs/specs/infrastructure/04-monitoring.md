# 04 · Monitoring

> Observability stack, alerting, dashboards, and incident response.

## Purpose

See what's happening in production. Catch problems before users do. Understand system behavior to make informed decisions. This spec covers metrics, logging, tracing, alerting, and the on-call workflow.

## Dependencies

- `01-environments.md` — environment configuration
- `02-cicd.md` — deployment events
- `03-firebase.md` — Firebase metrics
- PostHog, Sentry, Vercel Analytics accounts

---

## 4.1 Observability stack

```
┌─────────────────────────────────────────────────────────────┐
│                        Data Sources                          │
├──────────────┬──────────────┬──────────────┬────────────────┤
│ Application  │   Vercel     │   Firebase   │   External     │
│   Logs       │   Metrics    │   Metrics    │   APIs         │
└──────┬───────┴──────┬───────┴──────┬───────┴───────┬────────┘
       │              │              │               │
       ▼              ▼              ▼               ▼
┌─────────────────────────────────────────────────────────────┐
│                      Collection Layer                        │
├──────────────┬──────────────┬──────────────┬────────────────┤
│   Sentry     │   Vercel     │   Firebase   │   PostHog      │
│  (errors)    │  Analytics   │   Console    │  (product)     │
└──────┬───────┴──────┬───────┴──────┬───────┴───────┬────────┘
       │              │              │               │
       └──────────────┴──────┬───────┴───────────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │   Dashboards    │
                    │   & Alerts      │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  Slack/PagerDuty│
                    └─────────────────┘
```

---

## 4.2 Sentry (errors)

### Configuration

`sentry.client.config.ts`:

```ts
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.VERCEL_ENV || "development",
  tracesSampleRate: 0.1, // 10% of transactions
  replaysSessionSampleRate: 0.01,
  replaysOnErrorSampleRate: 1.0,
  integrations: [
    Sentry.replayIntegration({
      maskAllText: true,
      blockAllMedia: true,
    }),
  ],
});
```

### Error handling

```ts
// In API routes
try {
  // ... operation
} catch (error) {
  Sentry.captureException(error, {
    tags: { endpoint: "/api/builder/me" },
    extra: { builderId, operation: "updateProfile" },
  });
  throw error; // Re-throw for proper HTTP response
}
```

### Alert rules

| Condition           | Threshold               | Action        |
| ------------------- | ----------------------- | ------------- |
| New issue           | Any P0 tag              | PagerDuty     |
| Error spike         | > 10x baseline in 5 min | Slack #alerts |
| Unhandled rejection | Any                     | Slack #errors |
| API 500 rate        | > 1% of requests        | Slack #alerts |

---

## 4.3 PostHog (product analytics)

### Events

Server-side events via `posthog-node`:

```ts
import { PostHog } from "posthog-node";

const posthog = new PostHog(process.env.POSTHOG_API_KEY, {
  host: "https://app.posthog.com",
});

// Track event
posthog.capture({
  distinctId: userId,
  event: "milestone.published",
  properties: {
    projectId,
    milestoneType,
    hasEvidence: true,
    chapterId,
  },
});
```

### Event catalog

| Event                          | Properties                   | Trigger                |
| ------------------------------ | ---------------------------- | ---------------------- |
| `builder.signup`               | source, chapterId            | Account created        |
| `builder.onboarding.completed` | stepsCompleted               | Onboarding done        |
| `project.created`              | type, hasUrl                 | New project            |
| `milestone.published`          | projectId, type, hasEvidence | Milestone goes live    |
| `evidence.synced`              | source, count                | Evidence pull complete |
| `vouch.created`                | type, fromRole               | New vouch              |
| `coach.invoked`                | action, latencyMs, cost      | Coach agent called     |
| `coach.draft.approved`         | draftType                    | Builder approves draft |
| `cohort.comm.sent`             | template, recipientCount     | Comms sent             |
| `sponsor.stage.changed`        | from, to                     | Pipeline movement      |
| `notification.delivered`       | channel, template            | Notification sent      |
| `notification.bounced`         | channel, bounceType          | Delivery failed        |

### Dashboards

1. **Builder activation:** signup → profile complete → first project → first milestone
2. **Evidence health:** sync success rate, sources, latency
3. **Agent usage:** invocations, cost, approval rate, latency
4. **Cohort health:** builder activity, drift rate, vouch density
5. **Notifications:** delivery rate, open rate, bounce rate

---

## 4.4 Vercel Analytics

### Web Vitals

Automatic collection:

- LCP (Largest Contentful Paint)
- FID (First Input Delay)
- CLS (Cumulative Layout Shift)
- TTFB (Time to First Byte)
- INP (Interaction to Next Paint)

### Performance budgets

| Metric | Target  | Max     |
| ------ | ------- | ------- |
| LCP    | < 2.5s  | < 4s    |
| FID    | < 100ms | < 300ms |
| CLS    | < 0.1   | < 0.25  |
| TTFB   | < 600ms | < 1.8s  |

### Alerts

Vercel sends weekly performance report. Custom alert if:

- P75 LCP > 4s for 24 hours
- Error rate > 1% for 1 hour

---

## 4.5 Application logging

### Log levels

```ts
enum LogLevel {
  DEBUG = 0, // Verbose, dev only
  INFO = 1, // Normal operations
  WARN = 2, // Unexpected but handled
  ERROR = 3, // Failures
}
```

### Structured logging

```ts
// apps/web/src/lib/logger.ts
export function log(
  level: LogLevel,
  message: string,
  context?: Record<string, unknown>,
) {
  const entry = {
    timestamp: new Date().toISOString(),
    level: LogLevel[level],
    message,
    ...context,
    environment: process.env.VERCEL_ENV,
    requestId: getRequestId(),
  };

  console.log(JSON.stringify(entry));
}

// Usage
log(LogLevel.INFO, "Evidence sync completed", {
  builderId,
  source: "github",
  syncedCount: 42,
  durationMs: 1234,
});
```

### Log retention

Vercel serverless logs: 1 hour (free), 3 days (Pro).

For longer retention: stream to external service (Axiom, Datadog, or self-hosted).

---

## 4.6 Health checks

### Endpoints

`GET /api/health`:

```ts
export async function GET() {
  const checks = await Promise.all([
    checkFirestore(),
    checkRedis(),
    checkAnthropic(),
  ]);

  const healthy = checks.every((c) => c.status === "ok");

  return NextResponse.json(
    {
      status: healthy ? "healthy" : "degraded",
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: healthy ? 200 : 503 },
  );
}

async function checkFirestore() {
  try {
    await adminDb.collection("_health").doc("ping").get();
    return { name: "firestore", status: "ok" };
  } catch (error) {
    return { name: "firestore", status: "error", error: error.message };
  }
}
```

`GET /api/health/ready` — full dependency check (for load balancer).

`GET /api/health/live` — process alive (for container orchestration, if applicable).

### Uptime monitoring

External service (UptimeRobot, Better Uptime):

- Check `/api/health` every 1 minute
- Alert if 2 consecutive failures
- Check from multiple regions

---

## 4.7 Alerting

### Alert channels

| Severity      | Channel                      | Response time     |
| ------------- | ---------------------------- | ----------------- |
| P0 (outage)   | PagerDuty + Slack #incidents | < 15 min          |
| P1 (degraded) | Slack #alerts                | < 1 hour          |
| P2 (warning)  | Slack #alerts                | Next business day |
| P3 (info)     | Slack #monitoring            | When convenient   |

### Alert definitions

```yaml
# P0: Site down
- name: site_down
  condition: health_check_failures >= 2
  channels: [pagerduty, slack_incidents]
  message: "Buffalo is down. Health check failing."

# P1: High error rate
- name: high_error_rate
  condition: error_rate_5m > 5%
  channels: [slack_alerts]
  message: "Error rate is {{ error_rate }}% (threshold: 5%)"

# P1: Agent latency
- name: agent_latency_high
  condition: p99_agent_latency_5m > 30s
  channels: [slack_alerts]
  message: "Agent P99 latency is {{ latency }}s"

# P2: Bounce rate
- name: email_bounce_spike
  condition: bounce_rate_24h > 5%
  channels: [slack_alerts]
  message: "Email bounce rate is {{ rate }}%"

# P2: Cost anomaly
- name: llm_cost_spike
  condition: daily_llm_cost > 2x rolling_7d_average
  channels: [slack_monitoring]
  message: "LLM spend is ${{ cost }} (2x normal)"
```

### Alert hygiene

- Every alert must have a runbook link.
- Alerts that fire > 3x/week without action get tuned or removed.
- Monthly alert review: which fired, which were actionable.

---

## 4.8 Dashboards

### Operational dashboard

Real-time view for on-call:

1. **Health status** — all dependency checks
2. **Request rate** — API calls/min
3. **Error rate** — 5xx responses
4. **Latency** — P50, P95, P99
5. **Active users** — concurrent sessions
6. **Queue depth** — pending notifications, agent jobs

### Product dashboard

Daily/weekly trends:

1. **Signups** — new builders by day
2. **Activation funnel** — signup → profile → project → milestone
3. **Evidence sync** — by source, success rate
4. **Agent usage** — invocations, cost, approval rate
5. **Cohort metrics** — active builders, drift rate

### Cost dashboard

1. **Firebase** — reads, writes, storage
2. **Anthropic** — tokens, cost by agent
3. **Vercel** — bandwidth, function invocations
4. **Twilio** — SMS sent/received
5. **Total** — daily burn rate, forecast

---

## 4.9 Incident response

### Severity definitions

| Level | Impact              | Example                           |
| ----- | ------------------- | --------------------------------- |
| P0    | Site unusable       | Complete outage, data loss        |
| P1    | Core feature broken | Auth failing, coach agent down    |
| P2    | Feature degraded    | Slow evidence sync, email delayed |
| P3    | Minor issue         | UI glitch, non-critical error     |

### Incident workflow

```
1. Alert fires
   │
   ▼
2. Acknowledge (< 5 min for P0/P1)
   │
   ▼
3. Assess severity, update status page
   │
   ▼
4. Investigate (check dashboards, logs, recent deploys)
   │
   ▼
5. Mitigate (rollback, feature flag, hotfix)
   │
   ▼
6. Resolve, update status page
   │
   ▼
7. Post-mortem (for P0/P1, within 48 hours)
```

### Status page

Simple static page at `status.buffalo.build`:

- Current status: Operational / Degraded / Outage
- Component status: API, Auth, Evidence Sync, Notifications
- Recent incidents with timeline

---

## 4.10 On-call

### Schedule

- Primary: 1 week rotation among team
- Secondary: backup for escalation
- Off-hours: P0 only pages

### Runbooks

Every alert links to a runbook with:

1. What the alert means
2. Immediate checks to perform
3. Common causes and fixes
4. Escalation path

Example: `runbooks/agent-latency-high.md`

---

## 4.11 Error cases

| Scenario           | Detection                 | Response                                  |
| ------------------ | ------------------------- | ----------------------------------------- |
| Sentry over quota  | Sentry email              | Increase sample rate, review noisy errors |
| PostHog event drop | Missing data in dashboard | Check SDK init, network issues            |
| Alert fatigue      | > 10 alerts/day           | Tune thresholds, remove noisy alerts      |
| Runbook outdated   | Incident took too long    | Update runbook in post-mortem             |

---

## 4.12 Testing

### Unit

- Logger formats JSON correctly.
- Health check catches dependency failures.

### Integration

- Error thrown → appears in Sentry.
- Event tracked → appears in PostHog.
- Health check fails → alert fires (test alert channel).

### Manual checklist

- [ ] Sentry captures client and server errors
- [ ] PostHog shows events in live view
- [ ] Health endpoint returns correct status
- [ ] Alert fires and delivers to Slack
- [ ] Dashboards load with real data

---

## 4.13 Estimate

| Area                              | Days |
| --------------------------------- | ---- |
| Sentry setup + error handling     | 0.5  |
| PostHog events + dashboards       | 1    |
| Health checks + uptime monitoring | 0.5  |
| Alerting rules + channels         | 0.5  |
| Runbook templates                 | 0.5  |

**Total: ~3 engineering-days**
