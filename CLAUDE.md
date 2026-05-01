# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Dev server at localhost:3000
npm run build            # Production build (verifies env vars first)
npm run typecheck        # TypeScript check
npm run lint             # ESLint (zero warnings enforced)
npm run lint:fix         # Auto-fix lint issues
npm run test             # Vitest unit tests with coverage
npm run test:watch       # Vitest in watch mode
npm run test:e2e         # Playwright E2E tests
npm run check:deep       # Full quality gate (typecheck + lint + knip + cycles + depcheck + test)
npm run emulators        # Start Firebase emulators (firestore, storage, auth)
npm run analyze          # Bundle analysis (opens visualizer)
```

### Running Single Tests

```bash
npx vitest run src/services/__tests__/metricService.test.ts   # Single file
npx vitest run -t "calculates streak"                          # By test name pattern
npx playwright test tests/auth.next.spec.ts                    # Single E2E file
```

## Architecture

Next.js 15 App Router with Firebase backend. Deployed on Vercel.

### Route Groups

- `app/(public)/` — Landing, project pages, builders, cohorts, opportunities
- `app/(authenticated)/` — Dashboard, project management, cohort tools, admin
- `app/(auth)/` — Sign-in, sign-up flows
- `app/api/` — Server endpoints for admin actions, webhooks, analytics, notifications

### Code Organization

- `src/services/` — Firebase, GitHub, email, analytics, external integrations. Business logic lives here, not in components or stores.
- `src/stores/` — Zustand stores for client state (auth, onboarding, projectList, updates). Thin wrappers that call services.
- `src/components/` — UI primitives in `ui/`, feature modules in subdirectories
- `src/lib/` — Utility libraries (auth, rate limiting, encryption, animations)
- `src/tokens/` — Design token system (import from `@/tokens`, not primitives directly)
- `src/types/` — Shared TypeScript types for domain entities (Builder, Project, Milestone, Opportunity, Cohort, etc.)

### Data Flow

```
User action → client component → Zustand store → service module → Firebase/external API → store update → UI re-render
```

API routes (`app/api/`) use `firebaseAdmin.ts` for server-side Firebase access. Client components use `firebase.ts` for client-side access.

## Design System

Dark glassmorphism theme. See DESIGN.md for full spec.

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

Copy `.env.example` to `.env.local`. Key vars: `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_*`, `GITHUB_CLIENT_*`, `UPSTASH_REDIS_*`, `RESEND_API_KEY`.
