# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is Buffalo Projects?

**Buffalo is an open builder community where opportunities find you.** The cohort gets you started. The platform keeps you connected. Free, open-source, for anyone building something that differentiates their career.

Three modes:

- **Solo** (always available): Project workspace, milestones, proof page — no cohort required
- **Cohort** (seasonal 5-week program): Pods, deadlines, Demo Day — the accelerant
- **Community** (ongoing): Open opportunity ecosystem, alumni network — why you stay

Two tracks: **Startup Builder** (BMC Canvas → Demo Day pitch) and **Operator Builder** (Impact Canvas → Demo Day impact showcase)

Core loop: `Build → Prove → Connect → Opportunity`

See `PRODUCT_DIRECTION.md` for locked decisions and `BUFFALO_ACCELERATOR_PLAN.md` for implementation plan.

## Commands

```bash
# Development
npm run dev                # Next.js dev server (localhost:3000, Turbopack)
npm run build              # Production build (runs env verification first)
npm run build:skip-verify  # Build without env checks

# Quality (run before committing)
npm run check              # Quick: typecheck + lint
npm run check:deep         # Full: typecheck + lint + knip + cycles + depcheck + tests

# Testing
npm test                   # Vitest with coverage (≥70% lines, ≥60% branches)
npm run test:watch         # Watch mode
vitest run path/to/test    # Single test file
npm run test:e2e           # Playwright E2E (needs E2E_EMAIL, E2E_PASSWORD)

# Firebase emulators
npm run emulators          # Start local emulators (set NEXT_PUBLIC_FIREBASE_EMULATOR=1)
npm run seed:emulator      # Seed with test data

# Analysis
npm run knip               # Dead code detection
npm run depcheck           # Unused dependencies
npm run cycles             # Circular dependency detection
```

## Architecture

**Stack**: Next.js 15 (App Router) + React 18 + TypeScript + Tailwind CSS + Firebase (Auth/Firestore/Storage) + Zustand + Vercel (standalone output)

### Route Groups (App Router)

| Group           | Purpose                                                        | Auth   |
| --------------- | -------------------------------------------------------------- | ------ |
| `app/(public)/` | Landing, public project pages (`/p/[slug]`), about, curriculum | No     |
| `app/(app)/`    | Dashboard, editor (`/edit/[code]`), discover, settings         | Yes    |
| `app/(auth)/`   | Sign in, sign up, password reset                               | No     |
| `app/(studio)/` | Legacy routes — redirect to new paths                          | N/A    |
| `app/26/`       | TwentySix cohort program routes                                | Mixed  |
| `app/api/`      | Server-side endpoints (AI, imports, auth, OG images)           | Varies |

**Legacy redirects** (301): `/profile` → `/dashboard`, `/gallery` → `/dashboard/discover`, `/workspace/[code]` → `/edit/[code]`, `/showcase/[code]` → `/edit/[code]`

### Key Architectural Patterns

**Component imports**: Always import from `@/components/unified` — it re-exports from 5 component layers (ui, ui-next, buffalo, unified, motion).

**Design tokens**: Use `@/tokens` for colors/spacing, never hardcode. Brand color: `BUFFALO_BLUE = "#0070f3"`.

**State**: Zustand stores in `src/stores/` with `persist` middleware for browser storage. Key stores: `authStore`, `workspaceStore` (1,051 LOC god object), `galleryStore`, `onboardingStore`.

**Services**: `src/services/firebaseDatabase.ts` (1,912 LOC god object) handles all Firestore operations. All GitHub/URL/PDF imports go through server-side API routes (`/api/import/*`), not client-side.

**Offline-first**: Workspace operations work without network. `localWorkspaceService.ts` handles persistence, `syncService.ts` syncs to Firebase.

**Auto-save**: Every 3 seconds with automatic version snapshots.

**Error handling**: Use `toast` from `sonner` for user-facing errors.

### Data Model

The core `Workspace` type in `src/types/index.ts` (1,098 LOC) has 50+ fields — it's a god document in Firestore. Key fields: `bmcData` (canvas blocks), `documents` (evidence), `isPublic`/`visibility`, `gives`/`asks` (peer exchange), `assets` (images), `embeds` (external links).

Project codes follow pattern `BUF-XXXX`. Categories: startup, design, research, indie, open-source, creative, other. Stages: idea, research, planning, building, testing, launching, scaling.

## Known Tech Debt

These are real issues, not aspirational improvements:

1. **God objects**: `firebaseDatabase.ts` (1,912 LOC), `workspaceStore.ts` (1,051 LOC), `types/index.ts` (1,098 LOC) — all need splitting
2. **Dead code**: `venturekit/` directory (985MB), unused dependencies — run `npm run knip` to find
3. **5 component layers** (ui, ui-next, buffalo, unified, motion) — over-engineered, should consolidate
4. **Dual animation libs**: framer-motion + GSAP both present — pick one
5. **Zero code splitting** on critical paths
6. **Auth middleware hardcoded OFF** (`middleware.ts`) — currently disabled
7. **Testing gaps**: 70% coverage from domain logic only; 0% on API routes and page components
8. **Stale product description**: README.md and parts of the codebase still describe the pre-Feb-2026 "peer validation platform" instead of the accelerator direction

## What's Being Built vs. What Exists

**Keep**: Auth, BMC Canvas, profiles, version history, evidence uploads
**Reshape**: Workspace editor (add track logic), gallery → Demo Day, Give/Ask → peer matching, TwentySix routes → cohort infrastructure
**Cut**: EdWorkspace, current landing page
**Build New**: Cohort engine, Impact Canvas (operator track), community layer, milestone system, pod system, Demo Day showcase

## Environment

Copy `.env.example` → `.env.local`. Required: Firebase config (6 vars), `NEXT_PUBLIC_GEMINI_API_KEY`, email config (Resend), Upstash Redis for rate limiting. Set `NEXT_PUBLIC_FIREBASE_EMULATOR=1` for local development with emulators.

Node ≥20.0.0 required. Uses Turbopack in dev, Webpack in production.
