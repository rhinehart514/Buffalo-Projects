# Development Guide

## Prerequisites

- Node.js 20+
- pnpm (or npm)
- Git

## Setup

```bash
# Install dependencies
npm install

# Copy environment variables
cp .env.example .env.local
# Populate Firebase, GitHub OAuth, Resend, and Upstash credentials

# Start development server
npm run dev
# Open http://localhost:3000
```

## Project Structure

```
app/                    # Next.js App Router
  (public)/             # Public routes (landing, project pages, cohorts)
  (authenticated)/      # Auth-required routes (dashboard, admin)
  (auth)/               # Auth flows (sign-in, sign-up)
  api/                  # API route handlers

src/
  components/           # React components
    ui/                 # Shared primitives (shadcn/ui based)
  config/               # App configuration
  constants/            # Shared constants
  domain/               # Domain models and business logic
  hooks/                # Custom React hooks
  lib/                  # Utility libraries
  services/             # Service layer (Firebase, GitHub, email, etc.)
  stores/               # Zustand state stores
  styles/               # Global styles
  tokens/               # Design tokens and brand guide
  types/                # TypeScript type definitions
  utils/                # Utility functions

tests/                  # Playwright E2E tests
__tests__/              # Vitest unit/integration tests
```

## Commands

### Development

```bash
npm run dev            # Start dev server (localhost:3000)
npm run build          # Production build (runs env verification first)
npm run preview        # Serve production build locally
```

### Quality

```bash
npm run typecheck      # TypeScript checking
npm run lint           # ESLint (zero warnings enforced)
npm run lint:fix       # Auto-fix lint issues
npm run format         # Prettier formatting
npm run test           # Vitest unit tests with coverage
npm run test:e2e       # Playwright E2E tests
npm run check:deep     # Full quality gate (all checks)
```

### Analysis

```bash
npm run knip           # Dead code detection
npm run depcheck       # Unused dependency detection
npm run cycles         # Circular dependency detection
npm run analyze        # Bundle size analysis
```

### Deployment

```bash
npm run deploy         # Deploy to Vercel preview
npm run deploy:prod    # Deploy to production
```

## Architecture Overview

This is a Next.js App Router application. See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full technical architecture.

Key patterns:

- **Route groups** separate public, authenticated, and auth surfaces without affecting URLs
- **Zustand stores** manage client state, delegating persistence to service modules
- **Service layer** under `src/services/` and `src/domain/` encapsulates Firebase, GitHub, email, and other integrations
- **API routes** under `app/api/` handle server-side operations (admin, webhooks, analytics, etc.)

## Environment Variables

Copy `.env.example` to `.env.local`. Key variables:

| Variable                                              | Purpose                                         |
| ----------------------------------------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_*`                              | Firebase web config (API key, project ID, etc.) |
| `FIREBASE_SERVICE_ACCOUNT_*`                          | Server-side Firebase Admin credentials          |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`           | GitHub OAuth for sync                           |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`       | LinkedIn OAuth for auth                         |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limiting                                   |
| `RESEND_API_KEY`                                      | Transactional email                             |

## Testing

- **Unit/integration tests**: Vitest + Testing Library, run with `pnpm test`
- **E2E tests**: Playwright, run with `pnpm test:e2e`
- **Firebase mocking**: See `docs/testing/firebase-mocking-strategy.md`

Tests live in `__tests__/` (unit) and `tests/` (E2E).

## Deployment

Production deploys to Vercel on push to `main`. See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full runbook including Firebase config, environment variables, and cron jobs.
