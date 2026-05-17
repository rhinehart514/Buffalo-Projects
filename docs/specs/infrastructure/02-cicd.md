# 02 · CI/CD

> GitHub Actions pipelines, Vercel builds, deployment automation, and rollback procedures.

## Purpose

Automate quality gates and deployments. Every commit to `main` should reach production with confidence. Every PR should get fast, reliable feedback.

## Dependencies

- `01-environments.md` — env vars and feature flags
- GitHub repository configured
- Vercel project linked to repository

---

## 2.1 Pipeline overview

```
PR opened/updated
    │
    ▼
┌─────────────────────────────────────────────┐
│  GitHub Actions: CI                          │
│  ├─ Install (pnpm)                          │
│  ├─ Lint                                    │
│  ├─ Typecheck                               │
│  ├─ Unit tests                              │
│  └─ Build (validates no runtime errors)     │
└─────────────────────────────────────────────┘
    │
    ▼ (parallel)
┌─────────────────────────────────────────────┐
│  Vercel: Preview deployment                  │
│  ├─ Build                                   │
│  ├─ Deploy to preview URL                   │
│  └─ Comment URL on PR                       │
└─────────────────────────────────────────────┘
    │
    ▼ (after preview ready)
┌─────────────────────────────────────────────┐
│  GitHub Actions: E2E                         │
│  ├─ Playwright against preview URL          │
│  └─ Report results                          │
└─────────────────────────────────────────────┘
    │
    ▼ (on merge to main)
┌─────────────────────────────────────────────┐
│  Vercel: Production deployment               │
│  ├─ Build                                   │
│  ├─ Deploy to buffalo.build                 │
│  └─ Notify (Slack/Discord)                  │
└─────────────────────────────────────────────┘
    │
    ▼ (post-deploy)
┌─────────────────────────────────────────────┐
│  GitHub Actions: Smoke tests                 │
│  ├─ Health check endpoints                  │
│  ├─ Critical path E2E                       │
│  └─ Alert on failure                        │
└─────────────────────────────────────────────┘
```

---

## 2.2 GitHub Actions: CI workflow

`.github/workflows/ci.yml`:

```yaml
name: CI

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  lint-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm lint
      - run: pnpm typecheck

  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm test --coverage
      - uses: actions/upload-artifact@v4
        with:
          name: coverage
          path: coverage/

  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
        env:
          NEXT_PUBLIC_FIREBASE_PROJECT_ID: demo-buffalo
          NEXT_PUBLIC_SITE_URL: https://buffalo.build
          # Minimal env for build validation
```

### Timing targets

| Job                  | Target | Max   |
| -------------------- | ------ | ----- |
| lint-typecheck       | 2 min  | 4 min |
| test                 | 3 min  | 6 min |
| build                | 4 min  | 8 min |
| **Total (parallel)** | 4 min  | 8 min |

---

## 2.3 GitHub Actions: E2E workflow

`.github/workflows/e2e.yml`:

```yaml
name: E2E

on:
  deployment_status:

jobs:
  e2e:
    if: github.event.deployment_status.state == 'success'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test:e2e
        env:
          BASE_URL: ${{ github.event.deployment_status.target_url }}
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

Triggered by Vercel deployment webhook (deployment_status event).

---

## 2.4 Vercel configuration

`vercel.json`:

```json
{
  "buildCommand": "pnpm build",
  "installCommand": "pnpm install --frozen-lockfile",
  "framework": "nextjs",
  "regions": ["iad1"],
  "headers": [
    {
      "source": "/api/(.*)",
      "headers": [{ "key": "Cache-Control", "value": "no-store" }]
    }
  ],
  "redirects": [
    {
      "source": "/b/:handle",
      "destination": "/builders/:handle",
      "permanent": true
    }
  ]
}
```

### Build settings

- **Framework:** Next.js (auto-detected)
- **Root directory:** `/`
- **Build command:** `pnpm build`
- **Output directory:** `.next` (auto)
- **Install command:** `pnpm install --frozen-lockfile`
- **Node.js version:** 20.x

### Environment variable scopes

| Variable                     | Production | Preview | Development |
| ---------------------------- | ---------- | ------- | ----------- |
| `FIREBASE_ADMIN_PRIVATE_KEY` | ✓          | ✓       | ✗           |
| `ANTHROPIC_API_KEY`          | ✓          | ✓       | ✗           |
| `NEXT_PUBLIC_*`              | ✓          | ✓       | ✓           |

---

## 2.5 Deployment strategies

### Preview deployments

- Created automatically on PR open/update.
- URL format: `buffalo-git-<branch>-<team>.vercel.app`
- Vercel bot comments URL on PR.
- Auto-deleted 7 days after PR close.

### Production deployments

- Triggered on merge to `main`.
- Zero-downtime via Vercel's atomic deploys.
- Previous deployment remains available for instant rollback.

### Rollback procedure

1. **Identify issue:** Alert fires or user report.
2. **Confirm rollback needed:** Check if fix is trivial (< 5 min).
3. **Execute rollback:**

   ```bash
   # Via Vercel CLI
   vercel rollback <deployment-url>

   # Or via dashboard: Deployments → Previous → Promote to Production
   ```

4. **Verify:** Run smoke tests against production.
5. **Post-mortem:** Document incident, fix root cause in new PR.

### Rollback targets

| Severity                 | Detection    | Rollback decision |
| ------------------------ | ------------ | ----------------- |
| P0 (site down)           | Uptime alert | Immediate         |
| P1 (core feature broken) | Error spike  | Within 15 min     |
| P2 (regression)          | User report  | Evaluate fix time |

---

## 2.6 Database migrations

Firestore is schemaless, but breaking changes need coordination.

### Migration types

1. **Additive:** New field with default. No migration needed.
2. **Rename:** Write to both old + new, read from new. Backfill. Remove old.
3. **Type change:** Create new field, migrate data, remove old.
4. **Delete:** Ensure no reads, then remove.

### Migration workflow

```
1. PR adds migration script to `apps/web/scripts/migrations/<timestamp>-<name>.ts`
2. Script has: up(), down(), validate()
3. CI runs validate() against prod snapshot
4. After deploy, manually run migration:
   pnpm migrate:run <timestamp>-<name>
5. Verify in prod
6. PR to remove old field/code
```

### Active migrations tracked in

`firestore/migrations.md` — list of pending and completed migrations.

---

## 2.7 Cron jobs

Vercel cron via `vercel.json`:

```json
{
  "crons": [
    {
      "path": "/api/cron/digest-weekly-builder",
      "schedule": "0 21 * * 5"
    },
    {
      "path": "/api/cron/digest-weekly-employer",
      "schedule": "0 13 * * 1"
    },
    {
      "path": "/api/cron/chapter-certification",
      "schedule": "0 6 * * *"
    },
    {
      "path": "/api/cron/evidence-sync",
      "schedule": "*/15 * * * *"
    }
  ]
}
```

Cron endpoints protected by `CRON_SECRET` header validation.

---

## 2.8 Notifications

### Deployment notifications

Vercel webhook → Slack/Discord:

- Production deploy started
- Production deploy succeeded
- Production deploy failed

### Alert channels

| Event              | Channel            |
| ------------------ | ------------------ |
| Deploy success     | #deploys           |
| Deploy failure     | #deploys + @oncall |
| E2E failure        | #ci + PR author    |
| Smoke test failure | #alerts + @oncall  |

---

## 2.9 Error cases

| Scenario                     | Detection           | Response                    |
| ---------------------------- | ------------------- | --------------------------- |
| CI fails on PR               | GitHub checks red   | Block merge, author fixes   |
| Build fails on Vercel        | Vercel notification | Previous deploy stays live  |
| E2E fails on preview         | GitHub check fails  | Block merge, investigate    |
| Smoke test fails post-deploy | Alert fires         | Evaluate rollback           |
| Cron job fails               | Error in logs       | Alert, manual investigation |

---

## 2.10 Testing

### Unit

- CI workflow YAML valid.
- Cron schedule expressions valid.

### Integration

- PR triggers CI workflow.
- Merge triggers production deploy.
- Deployment triggers E2E.

### Manual checklist

- [ ] Open PR, CI runs all jobs
- [ ] Vercel preview deploys and comments URL
- [ ] E2E runs against preview
- [ ] Merge to main triggers prod deploy
- [ ] Rollback works via CLI and dashboard

---

## 2.11 Estimate

| Area                         | Days |
| ---------------------------- | ---- |
| GitHub Actions CI workflow   | 0.5  |
| GitHub Actions E2E workflow  | 0.5  |
| Vercel configuration + crons | 0.5  |
| Deployment notifications     | 0.5  |
| Migration infrastructure     | 0.5  |
| Documentation + runbook      | 0.5  |

**Total: ~3 engineering-days**
