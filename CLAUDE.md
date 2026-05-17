# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
pnpm dev              # Dev server at localhost:3000
pnpm build            # Production build (verifies env vars first)
pnpm typecheck        # TypeScript check across the app and packages
pnpm lint             # ESLint for the web app
pnpm --filter @buffalo/web lint:fix
pnpm test             # Vitest unit tests with coverage
pnpm --filter @buffalo/web test:watch
pnpm test:e2e         # Playwright E2E tests
pnpm check:deep       # Full quality gate
pnpm emulators        # Start Firebase emulators (firestore, storage, auth)
pnpm --filter @buffalo/web analyze
```

### Running Single Tests

```bash
pnpm --filter @buffalo/web exec vitest run src/services/__tests__/metricService.test.ts
pnpm --filter @buffalo/web exec vitest run -t "calculates streak"
pnpm --filter @buffalo/web exec playwright test tests/auth.next.spec.ts
```

## Architecture

Next.js 15 App Router with Firebase backend. Deployed on Vercel.

### Route Groups

- `apps/web/app/(public)/` — Landing, project pages, builders, cohorts, opportunities
- `apps/web/app/(authenticated)/` — Dashboard, project management, cohort tools, admin
- `apps/web/app/(auth)/` — Sign-in, sign-up flows
- `apps/web/app/api/` — Server endpoints for admin actions, webhooks, analytics, notifications

### Code Organization

- `apps/web/src/services/` — Firebase, GitHub, email, analytics, external integrations. Business logic lives here, not in components or stores.
- `apps/web/src/stores/` — Zustand stores for client state (auth, onboarding, projectList, updates). Thin wrappers that call services.
- `apps/web/src/components/` — UI primitives in `ui-next/`, feature modules in subdirectories
- `apps/web/src/lib/` — Utility libraries (auth, rate limiting, encryption, animations)
- `apps/web/src/tokens/` — Design token system (import from `@/tokens`, not primitives directly)
- `apps/web/src/types/` — Shared TypeScript types for domain entities (Builder, Project, Milestone, Opportunity, Cohort, etc.)

### Data Flow

```
User action → client component → Zustand store → service module → Firebase/external API → store update → UI re-render
```

API routes (`apps/web/app/api/`) use `firebaseAdmin.ts` for server-side Firebase access. Client components use `firebase.ts` for client-side access.

## Design System

Dark glassmorphism theme. See `docs/product/DESIGN.md` for full spec.

- **Background:** `#0A0D14` — every surface uses glass treatment, never opaque
- **Glass cards:** `rgba(255,255,255,0.024)` fill, `rgba(255,255,255,0.063)` border, `56px` backdrop blur
- **Blue accent:** `#3B82F6` — used subtly (glows, borders, active states), never large filled surfaces
- **Text hierarchy:** Primary `#EAEDF3`, Secondary `#8B8FA5`, Tertiary `#5C6078`
- **Radii:** Cards `20px`, Buttons/Inputs `12px`, Rows `14px`
- **Icons:** Lucide, 1.5px stroke weight
- **Fonts:** Geist for UI, Inter for body

Import tokens from `@/tokens` (semantic) or `@/tokens/brand` (Buffalo brand). Never use primitives directly.

## Git Hooks (lefthook)

- **pre-commit:** ESLint (max 150 warnings on staged files) + Prettier
- **pre-push:** Typecheck + full test suite
- **commit-msg:** No emoji in commit messages (enforced by script)

## Testing

- **Unit/integration:** Vitest + Testing Library — `__tests__/` directories
- **E2E:** Playwright — `tests/*.next.spec.ts`
- **Firebase rules:** `src/test/integration/`

## Environment

Copy `apps/web/.env.example` to `apps/web/.env.local`. Key vars: `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_*`, `GITHUB_CLIENT_*`, `UPSTASH_REDIS_*`, `RESEND_API_KEY`.
