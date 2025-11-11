# Buffalo Projects

Buffalo Projects is a workspace platform for builders documenting their startup journey. Plan with the Business Model Canvas, link evidence documents, track versions and pivots, and prepare your project for showcase when the community gallery launches.

## First Launch Features (January 2025)

- **Workspace editor** with Business Model Canvas (9 blocks) and autosave
- **Evidence management** - Upload documents and link them to specific canvas blocks
- **Import tools** - Bring in existing work from GitHub repos, URLs, or pitch decks
- **Profile dashboard** - Manage multiple projects with filtering and search
- **TwentySix publishing** - Mark projects "public when available" for future showcase
- **Offline-first** - Works without internet, syncs automatically when online

## Coming in '26

- **Public gallery** - Discover and showcase projects across Western New York
- **Mentor feedback** - Get comments and guidance from ecosystem mentors
- **Collaboration** - Groups and team workspaces
- **Customer validation** - Interview logging and validation scoring
- **Community features** - Notifications, mentions, and connections

## Tech Stack

| Area       | Tools                                                             |
| ---------- | ----------------------------------------------------------------- |
| Framework  | Next.js 16 (App Router) + React 19                                |
| Language   | TypeScript, Zod for validation                                    |
| Styling    | Tailwind CSS, custom design system, motion primitives             |
| Data       | Firebase Auth, Firestore, Storage with offline mirrors            |
| State      | Zustand stores, TanStack Query (select flows), custom hooks       |
| AI & Email | Google Gemini, Resend-compatible email service                    |
| Testing    | Vitest (unit), Playwright (E2E), axe-playwright for accessibility |

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Copy environment template**  
   Duplicate `.env.example` → `.env.local`, then populate Firebase, Gemini, email, and rate-limit settings. (See [Environment Variables](#environment-variables).)
3. **Run the dev server**
   ```bash
   npm run dev
   ```
4. Visit `http://localhost:3000` and sign in to start documenting your project.

## Core Scripts

| Purpose                 | Command                                                        |
| ----------------------- | -------------------------------------------------------------- |
| Local development       | `npm run dev`                                                  |
| Production build        | `npm run build`                                                |
| Start production server | `npm run start`                                                |
| Bundle analysis         | `npm run analyze` (opens Next.js analyzer with `ANALYZE=true`) |
| Type checking           | `npm run typecheck`                                            |
| ESLint                  | `npm run lint`                                                 |
| Vitest unit tests       | `npm test`                                                     |
| Playwright E2E          | `npm run test:e2e` (requires seeded test account in env)       |
| Format with Prettier    | `npm run format`                                               |
| Full quality gate       | `npm run check:deep`                                           |

## Environment Variables

All variables support both `NEXT_PUBLIC_` and `VITE_` prefixes for compatibility with tooling. Populate `.env.local` (development) and configure the same values in Vercel for Preview/Production.

**Firebase**

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=
```

**AI & Analytics**

```
NEXT_PUBLIC_GEMINI_API_KEY=
NEXT_PUBLIC_ENABLE_ANALYTICS=false
NEXT_PUBLIC_ANALYTICS_ID=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=https://app.posthog.com
```

**Email + Notifications**

```
EMAIL_PROVIDER=resend
EMAIL_API_KEY=
EMAIL_FROM_ADDRESS=
EMAIL_FROM_NAME=Buffalo Projects
```

**Security & Rate Limiting**

```
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
RATE_LIMIT_MAX_REQUESTS=10
RATE_LIMIT_WINDOW=1 m
RATE_LIMIT_PREFIX=bp::rl
AUTH_MIDDLEWARE_ENABLED=true
CSRF_PROTECTION_ENABLED=true
```

See `.env.example` for the full annotated list.

## Quality Gates & Testing

- `npm run typecheck` – verifies TypeScript and strict store typings.
- `npm run lint` – enforces ESLint (imports, hooks rules, accessibility).
- `npm test` – executes Vitest with coverage (≥70% lines/statements, ≥60% branches/functions).
- `npm run test:e2e` – Playwright coverage for creation, publishing, mentor feedback, notifications, auth, and offline flows (credentials pulled from `E2E_EMAIL` / `E2E_PASSWORD`).
- `npm run build` – validates production bundle, ensures Next.js errors are surfaced.
- `npm run analyze` – optional bundle analyzer to track regressions and ensure initial payload <500KB.

Refer to `docs/END_TO_END_TEST_GUIDE.md` and `docs/SECURITY_VERIFICATION.md` for extended walkthroughs.

## Deployment

1. Follow the detailed runbook in [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) (Vercel project setup, environment variables, Firebase configuration, DNS).
2. Run `npm run build` locally before pushing.
3. Push to `main` to trigger Vercel build, or deploy manually with `vercel --prod`.
4. Execute the post-deploy checklist in `PRODUCTION_CHECKLIST.md` (Lighthouse, analytics, monitoring).

## Security & Compliance

- Input sanitized with DOMPurify wrappers (`src/utils/sanitize.ts`).
- Middleware enforces authentication, CSRF tokens, and rate limits (`middleware.ts`, `src/middleware/rateLimit.ts`).
- Firestore and Storage rules hardened (`firestore.rules`, `storage.rules`).
- Verification steps documented in [`docs/SECURITY_VERIFICATION.md`](./docs/SECURITY_VERIFICATION.md) including cURL scripts for rate-limit and CSRF testing.

## Monitoring & Observability

- PostHog & GA gated behind consent banner (`src/components/common/ConsentBanner.tsx`).
- Sentry client initialized with safe defaults (disabled until DSN present).
- Vercel Analytics + uptime monitoring recommended; see `docs/DEPLOYMENT.md` for configuration.

## License

Copyright © Buffalo Projects.  
All rights reserved — contact the Buffalo Projects team for partnership or licensing inquiries.
