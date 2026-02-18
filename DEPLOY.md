# Buffalo Projects Deployment (Next.js + Vercel + Firebase)

This project deploys as a **Next.js app on Vercel** with Firebase client SDK + Firebase Admin for server routes.

## 1) Prerequisites

- Node.js 20+
- Vercel project connected to this repo
- Firebase project with:
  - Authentication enabled
  - Firestore enabled
  - Storage enabled (if using uploads)
- (Optional) Upstash Redis for API rate limiting
- (Optional) Resend for transactional email

## 2) Required Vercel Environment Variables

### Client Firebase config (required)

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_SITE_URL`

### Firebase Admin (required for server API routes)

- `FIREBASE_SERVICE_ACCOUNT_BASE64`
  - Base64-encoded JSON service account key
  - Used by `src/services/firebaseAdmin.ts`

### Security toggles

- `AUTH_MIDDLEWARE_ENABLED`
  - Safe defaults:
    - Production: auth guard is ON unless explicitly `false`
    - Non-production: auth guard is OFF unless explicitly `true`
- `COMING_SOON_MODE` (optional)

### Optional features

- Rate limiting (recommended):
  - `UPSTASH_REDIS_REST_URL`
  - `UPSTASH_REDIS_REST_TOKEN`
  - `RATE_LIMIT_MAX_REQUESTS` (default `10`)
  - `RATE_LIMIT_WINDOW` (default `1m`)
  - `RATE_LIMIT_PREFIX` (default `bp::rl`)
- Email:
  - `EMAIL_PROVIDER=resend`
  - `EMAIL_API_KEY`
  - `EMAIL_FROM_ADDRESS`
  - `EMAIL_FROM_NAME`

## 3) Local verification before deploy

```bash
npm install
npm run typecheck
npm run lint
npm run build
```

## 4) Deploy to Vercel

- Push to the connected branch (recommended), or
- Deploy manually:

```bash
vercel
vercel --prod
```

## 5) Post-deploy checks

- `GET /` loads
- API routes return expected status codes:
  - `POST /api/apply`
  - `POST /api/mentor`
  - `POST /api/auth/join`
- Security headers present from Next.js config/middleware
- No wildcard CORS policy on API routes

## Notes

- Security headers are defined in `next.config.mjs` (global) + middleware.
- `vercel.json` is limited to cache-control headers to avoid conflicting security header policies.
- Firestore rules remain the primary authorization boundary; middleware guard improves UX and blocks trivial unauthenticated access to protected pages.
