# Infrastructure Specs — Buffalo Open-Source Accelerator Protocol

> Deployment, CI/CD, monitoring, secrets, and operational infrastructure.

**Status:** Reference, partially aspirational. Use [../../DEVELOPMENT_GUIDE.md](../../DEVELOPMENT_GUIDE.md),
[../../DEPLOYMENT.md](../../DEPLOYMENT.md), and current root config files for
authoritative commands and deployment settings.

## What this is

The infrastructure layer for Buffalo: Vercel deployment, Firebase configuration, CI/CD pipelines, monitoring and alerting, secrets management, and environment configuration. This is the ops spec an SRE or platform engineer builds against.

## Stack (locked)

- **Hosting:** Vercel (Next.js 15 optimized, Edge Functions, Serverless Functions).
- **Database:** Firebase Firestore (native mode, multi-region `nam5`).
- **Auth:** Firebase Auth.
- **Storage:** Firebase Storage (media, exports).
- **Queue:** Upstash QStash (async job processing, cron).
- **Cache/Rate Limit:** Upstash Redis.
- **Email:** Resend (primary), SMTP (fallback).
- **SMS:** Twilio.
- **LLM:** Anthropic API (Claude Sonnet 4.6 + Haiku 4.5).
- **Monitoring:** Vercel Analytics, PostHog, Sentry.
- **Secrets:** Vercel Environment Variables + Firebase Secret Manager.

## Directory index

| Doc                                        | Module                                                        | Status |
| ------------------------------------------ | ------------------------------------------------------------- | ------ |
| [01-environments.md](./01-environments.md) | Dev/preview/prod environments, env vars, feature flags        | v1     |
| [02-cicd.md](./02-cicd.md)                 | GitHub Actions, Vercel build, deploy pipelines, rollback      | v1     |
| [03-firebase.md](./03-firebase.md)         | Firestore setup, security rules, indexes, migrations, backups | v1     |
| [04-monitoring.md](./04-monitoring.md)     | Observability, alerts, dashboards, incident response          | v1     |
| [05-secrets.md](./05-secrets.md)           | Secrets management, rotation, encryption keys                 | v1     |

## Conventions

### 1. Environment parity

- Preview and Production use identical infrastructure (separate Firebase projects).
- Development uses Firebase emulator suite locally.
- Never bypass env checks — missing vars fail at build, not runtime.

### 2. Secrets

- All secrets in Vercel Environment Variables (not committed).
- Encryption keys rotated via versioned keys (never delete old until migration complete).
- OAuth tokens encrypted at rest in Firestore.

### 3. Observability

- Every external call logs latency + success/failure.
- Alerts on error rate, latency P99, and cost anomalies.
- PostHog for product events, Sentry for exceptions.

### 4. Deployments

- All production deploys via Vercel from `main` branch.
- Rollback = redeploy previous successful deployment.
- Feature flags for gradual rollout, not env vars.

## Build order

1. **01-environments.md** — foundational, all others depend on this
2. **05-secrets.md** — before any service integration
3. **03-firebase.md** — database and auth setup
4. **02-cicd.md** — automated deployments
5. **04-monitoring.md** — observability layer

## Total estimate

| Module          | Days             |
| --------------- | ---------------- |
| 01-environments | 2                |
| 02-cicd         | 3                |
| 03-firebase     | 4                |
| 04-monitoring   | 3                |
| 05-secrets      | 2                |
| **Total**       | **~14 eng-days** |

## Definition of done (per doc)

An infrastructure spec is "done" when:

1. Every resource is named with provisioning steps.
2. Configuration is explicit (env vars, config files, console settings).
3. Security boundaries documented.
4. Failure modes and recovery procedures defined.
5. Monitoring/alerting for the component specified.
6. Estimate in engineering-days.
