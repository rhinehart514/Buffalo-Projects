# 01 · Environments

> Development, preview, and production environments with environment variables and feature flags.

## Purpose

Define the three runtime environments, their configuration, and the rules for promoting code between them. Ensure environment parity so bugs don't hide until production.

## Dependencies

- Vercel project configured
- Firebase projects (dev, prod) provisioned
- Upstash accounts (dev, prod) provisioned

---

## 1.1 Environment definitions

### Development (local)

- **Runtime:** `next dev` on localhost:3000.
- **Firebase:** Emulator suite (Firestore, Auth, Storage).
- **Redis:** Local Redis or Upstash dev instance.
- **Email:** Console logging or Mailhog.
- **SMS:** Console logging.
- **LLM:** Anthropic API (dev key with lower limits).

### Preview (Vercel preview deployments)

- **Runtime:** Vercel serverless, unique URL per PR/branch.
- **Firebase:** Production Firebase project (isolated by data, not project).
- **Redis:** Production Upstash (namespaced by deployment ID).
- **Email:** Resend (sandboxed to internal domains).
- **SMS:** Twilio test credentials.
- **LLM:** Anthropic API (shared quota).

### Production

- **Runtime:** Vercel serverless, `buffalo.build` domain.
- **Firebase:** Production project.
- **Redis:** Production Upstash.
- **Email:** Resend (verified domain).
- **SMS:** Twilio production.
- **LLM:** Anthropic API (production quota).

---

## 1.2 Environment variables

### Variable categories

```
NEXT_PUBLIC_*     Client-side, bundled into JS, visible to users
*_API_KEY         Server-side secrets, never exposed
*_URL             Service endpoints
*_ENABLED         Feature toggles
```

### Required variables

| Variable                           | Dev                   | Preview         | Prod                  | Description            |
| ---------------------------------- | --------------------- | --------------- | --------------------- | ---------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`     | emulator              | prod            | prod                  | Firebase web API key   |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | localhost             | prod            | prod                  | Auth domain            |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`  | demo-buffalo          | buffalo-prod    | buffalo-prod          | Project ID             |
| `NEXT_PUBLIC_SITE_URL`             | http://localhost:3000 | preview URL     | https://buffalo.build | Canonical URL          |
| `FIREBASE_ADMIN_PROJECT_ID`        | demo-buffalo          | buffalo-prod    | buffalo-prod          | Admin SDK project      |
| `FIREBASE_ADMIN_CLIENT_EMAIL`      | -                     | service-account | service-account       | Admin SDK email        |
| `FIREBASE_ADMIN_PRIVATE_KEY`       | -                     | secret          | secret                | Admin SDK key          |
| `UPSTASH_REDIS_REST_URL`           | local                 | prod            | prod                  | Redis URL              |
| `UPSTASH_REDIS_REST_TOKEN`         | -                     | secret          | secret                | Redis auth             |
| `ANTHROPIC_API_KEY`                | dev-key               | prod-key        | prod-key              | Claude API             |
| `RESEND_API_KEY`                   | -                     | sandbox         | prod                  | Email API              |
| `TWILIO_ACCOUNT_SID`               | test                  | test            | prod                  | SMS account            |
| `TWILIO_AUTH_TOKEN`                | test                  | test            | prod                  | SMS auth               |
| `TOKEN_ENCRYPTION_KEY`             | dev-key               | prod-key        | prod-key              | OAuth token encryption |

### Startup validation

`apps/web/src/lib/envValidation.ts`:

```ts
import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: z.string().min(1),
  FIREBASE_ADMIN_PRIVATE_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().min(1),
  TOKEN_ENCRYPTION_KEY: z.string().length(64), // 32 bytes hex
  // ... all required vars
});

export function validateEnv() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error("Missing environment variables:", result.error.flatten());
    process.exit(1);
  }
}
```

Called in `instrumentation.ts` (Next.js 15) to fail at startup, not first request.

---

## 1.3 Feature flags

### Implementation

Feature flags via Vercel Edge Config or simple env-based toggles:

```ts
// apps/web/src/lib/featureFlags.ts
export const flags = {
  COACH_AGENT_ENABLED: process.env.FEATURE_COACH_AGENT === "true",
  SMS_INBOUND_ENABLED: process.env.FEATURE_SMS_INBOUND === "true",
  FEDERATION_ENABLED: process.env.FEATURE_FEDERATION === "true",
} as const;

export function isEnabled(flag: keyof typeof flags): boolean {
  return flags[flag] ?? false;
}
```

### Flag lifecycle

1. **New feature:** flag defaults to `false`.
2. **Internal testing:** enable on preview.
3. **Gradual rollout:** enable for % of users (via PostHog or custom).
4. **Full launch:** remove flag, code is always on.
5. **Cleanup:** delete flag and conditional code within 2 weeks of full launch.

### Current flags (v1)

| Flag                    | Default | Description                     |
| ----------------------- | ------- | ------------------------------- |
| `FEATURE_COACH_AGENT`   | true    | Enable Coach agent for builders |
| `FEATURE_SMS_INBOUND`   | false   | Accept inbound SMS logging      |
| `FEATURE_FEDERATION`    | false   | Cross-chapter features          |
| `FEATURE_MATCHER_AGENT` | false   | Employer matching               |

---

## 1.4 Local development setup

### Prerequisites

- Node.js 20+
- pnpm 9+
- Firebase CLI (`npm i -g firebase-tools`)
- Java 11+ (for Firebase emulators)

### First-time setup

```bash
# Clone and install
git clone <repo>
cd buffalo
pnpm install

# Copy app env template
cp apps/web/.env.example apps/web/.env.local

# Start Firebase emulators
pnpm emulators

# In another terminal, start Next.js
pnpm dev
```

### `apps/web/.env.example`

```bash
# Firebase (emulator)
NEXT_PUBLIC_FIREBASE_API_KEY=demo-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=localhost
NEXT_PUBLIC_FIREBASE_PROJECT_ID=demo-buffalo
FIREBASE_EMULATOR_HOST=localhost

# Anthropic (use your dev key)
ANTHROPIC_API_KEY=sk-ant-...

# Local secrets
TOKEN_ENCRYPTION_KEY=0000000000000000000000000000000000000000000000000000000000000000

# Features
FEATURE_COACH_AGENT=true
FEATURE_SMS_INBOUND=false
```

### Emulator seed data

`firebase/seed.ts` populates emulator with:

- 3 test builders with projects and evidence
- 1 test cohort with pods
- 1 test organizer account
- Sample vouches and metrics

Run: `pnpm seed`

---

## 1.5 Preview environment

### Automatic deployments

Every PR gets a preview deployment at `buffalo-<hash>.vercel.app`.

### Data isolation

Preview uses production Firebase but:

- Test accounts namespaced: `test-<pr-number>@buffalo.build`
- Test data prefixed: `pr-<number>-`
- Cleanup cron removes test data > 7 days old

### Preview-specific config

```bash
# Vercel preview environment variables
NEXT_PUBLIC_SITE_URL=$VERCEL_URL
RESEND_SANDBOX=true
TWILIO_TEST_MODE=true
```

---

## 1.6 Production environment

### Domain configuration

- Primary: `buffalo.build`
- Chapters: `<slug>.buffalo.build` (DNS wildcard + Vercel domain)
- API: `buffalo.build/api/*`

### SSL/TLS

- Automatic via Vercel.
- HSTS enabled.
- TLS 1.2+ only.

### CDN

- Vercel Edge Network.
- Static assets cached at edge.
- API routes run in `iad1` (US East) by default.

---

## 1.7 Environment promotion

```
local dev → PR preview → staging (main preview) → production
```

### Rules

1. All PRs must pass CI (lint, typecheck, test) before merge.
2. Preview deployments auto-created on PR open.
3. Merge to `main` triggers production deploy.
4. No manual production deploys.
5. Rollback via Vercel dashboard (instant, redeploy previous).

---

## 1.8 Error cases

| Scenario                   | Detection            | Response                          |
| -------------------------- | -------------------- | --------------------------------- |
| Missing env var at startup | Zod validation fails | Build/boot fails with clear error |
| Wrong Firebase project     | Project ID mismatch  | Fail at first Firestore call      |
| Expired API key            | 401 from provider    | Alert, manual rotation            |
| Feature flag misconfigured | Boolean parse fails  | Defaults to false                 |

---

## 1.9 Testing

### Unit

- Env validation rejects missing required vars.
- Env validation accepts valid config.
- Feature flags default correctly.

### Integration

- Local dev boots with emulator config.
- Preview deployment has correct NEXT_PUBLIC vars.

### Manual checklist

- [ ] `pnpm dev` starts without errors
- [ ] Firebase emulator UI accessible at localhost:4000
- [ ] Auth flow works in emulator mode
- [ ] Preview deployment shows correct site URL

---

## 1.10 Estimate

| Area                            | Days |
| ------------------------------- | ---- |
| Env validation + startup checks | 0.5  |
| Feature flag infrastructure     | 0.5  |
| Local dev setup + seed script   | 0.5  |
| Documentation + .env.example    | 0.5  |

**Total: ~2 engineering-days**
