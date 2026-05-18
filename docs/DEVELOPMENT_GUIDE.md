# Development Guide

## Prerequisites

- Node.js 20+
- pnpm 9+
- Git

## Setup

```bash
# Install dependencies
pnpm install

# Copy environment variables
cp apps/web/.env.example apps/web/.env.local
# Populate Firebase, GitHub OAuth, Resend, and Upstash credentials

# Start development server
pnpm dev
# Open http://localhost:3000
```

## Project Structure

```
apps/
  web/                  # Next.js App Router product
    app/                # Public, authenticated, auth, and API routes
    src/                # Components, hooks, services, stores, tokens, types
    tests/              # Playwright E2E tests
    __tests__/          # Vitest unit/integration tests
  docs/                 # Starlight-ready docs app placeholder
  cli/                  # Reserved local project tooling package
  mcp/                  # Reserved AI-facing tools package

packages/
  schema/               # Public Zod schemas for project/profile/vouch data
  projectmd/            # project.md serializer and filename helpers
  density/              # Pure project-density scoring
  core/                 # Repository and service interfaces
  firebase/             # Firebase adapter boundary
  ui/                   # Shared UI package placeholder
  config/               # Shared config package placeholder
```

## Commands

### Development

```bash
pnpm dev            # Start dev server (localhost:3000)
pnpm build          # Production build (runs env verification first)
pnpm --filter @buffalo/web preview
```

### Firebase Emulator Seed

```bash
pnpm emulators      # Start local Firebase services
pnpm seed:emulator  # Load 20 cross-discipline sample projects
```

The seed catalog lives in `seed/projects.json` and mirrors the current app data
shape for builders, projects, work entries, and vouches.

### Quality

```bash
pnpm typecheck      # TypeScript checking across workspace packages/apps
pnpm lint           # ESLint (zero warnings enforced)
pnpm --filter @buffalo/web lint:fix
pnpm --filter @buffalo/web format
pnpm test           # Vitest unit tests with coverage
pnpm test:e2e       # Playwright E2E tests
pnpm check:deep     # Full quality gate (all checks)
```

### Local Project Linting

```bash
pnpm --filter @buffalo/cli lint:project examples/software-project.md
```

The CLI lints a local Markdown project profile without Firebase credentials or a
running web app. It exercises the portable OSS packages: `@buffalo/projectmd`,
`@buffalo/schema`, and `@buffalo/density`.

### Analysis

```bash
pnpm --filter @buffalo/web knip
pnpm --filter @buffalo/web depcheck
pnpm --filter @buffalo/web cycles
pnpm --filter @buffalo/web analyze
```

### Deployment

```bash
pnpm --filter @buffalo/web deploy
pnpm --filter @buffalo/web deploy:prod
```

## Architecture Overview

This is a pnpm workspace with a Next.js App Router application in `apps/web`.
See [ARCHITECTURE.md](./ARCHITECTURE.md) for the full technical architecture.

Key patterns:

- **Route groups** separate public, authenticated, and auth surfaces without affecting URLs
- **Zustand stores** manage client state, delegating persistence to service modules
- **Service layer** under `apps/web/src/services/` encapsulates Firebase, GitHub, email, and other integrations
- **API routes** under `apps/web/app/api/` handle server-side operations (admin, webhooks, analytics, etc.)
- **Domain packages** under `packages/` hold portable schema, project.md, density, and adapter contracts
- **Reserved app packages** under `apps/cli`, `apps/mcp`, and `apps/docs` keep future public tooling separated from the hosted web app

## Environment Variables

Copy `apps/web/.env.example` to `apps/web/.env.local`. Key variables:

| Variable                                              | Purpose                                         |
| ----------------------------------------------------- | ----------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_*`                              | Firebase web config (API key, project ID, etc.) |
| `FIREBASE_SERVICE_ACCOUNT_*`                          | Server-side Firebase Admin credentials          |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`           | GitHub OAuth for sync                           |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET`       | LinkedIn OAuth for auth                         |
| `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` | Rate limiting                                   |
| `RESEND_API_KEY`                                      | Transactional email                             |

Local secrets belong in `apps/web/.env.local`, not a root `.env.local`. The
root package only orchestrates workspace commands; the Next.js app and helper
scripts load env files from `apps/web`.

## Testing

- **Unit/integration tests**: Vitest + Testing Library, run with `pnpm test`
- **E2E tests**: Playwright, run with `pnpm test:e2e`
- **Firebase mocking**: See `docs/testing/firebase-mocking-strategy.md`
- **Testing guide**: See `docs/TESTING.md`

Tests live in `apps/web/__tests__/` (unit) and `apps/web/tests/` (E2E).

## Deployment

Production deploys to Vercel on push to `main`. See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full runbook including Firebase config, environment variables, and cron jobs.
