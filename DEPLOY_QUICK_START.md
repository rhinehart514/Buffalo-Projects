# Buffalo Projects - Deploy Quick Start

## 0) Validate locally

```bash
npm install
npm run typecheck
npm run lint
npm run build
```

## 1) Configure Vercel env vars

Set these in **Project Settings → Environment Variables**:

### Required

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_SITE_URL`
- `FIREBASE_SERVICE_ACCOUNT_BASE64`

### Recommended

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `RATE_LIMIT_MAX_REQUESTS=10`
- `RATE_LIMIT_WINDOW=1m`
- `RATE_LIMIT_PREFIX=bp::rl`

### Optional toggles

- `AUTH_MIDDLEWARE_ENABLED`
  - Production default is ON unless explicitly set to `false`
  - Dev/preview default is OFF unless explicitly set to `true`
- `COMING_SOON_MODE=true|false`

## 2) Deploy

```bash
vercel --prod
```

(or push to your production branch if auto-deploy is enabled)

## 3) Smoke test

- Homepage loads
- Protected pages redirect unauthenticated users in production
- API POST endpoints respond:
  - `/api/apply`
  - `/api/mentor`
  - `/api/auth/join`
- Security headers present and no wildcard API CORS header
