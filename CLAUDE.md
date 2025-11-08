# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Development
```bash
npm run dev                # Start Next.js dev server on localhost:3000
npm run build              # Production build (includes env verification)
npm run build:skip-verify  # Build without env checks
npm start                  # Start production server
```

### Code Quality
```bash
npm run typecheck          # TypeScript type checking
npm run lint               # ESLint (max 0 warnings)
npm run lint:fix           # Auto-fix linting issues
npm test                   # Run Vitest unit tests with coverage
npm run test:watch         # Watch mode for tests
npm run check              # Quick check (typecheck + lint)
npm run check:deep         # Full quality gate (includes knip, cycles, depcheck, tests)
```

### Testing
```bash
npm test                   # Vitest unit tests (requires ≥70% lines/statements, ≥60% branches/functions)
npm run test:e2e           # Playwright E2E tests (requires E2E_EMAIL and E2E_PASSWORD env vars)
npm run test:e2e:ui        # E2E tests with Playwright UI
npm run test:e2e:headed    # E2E tests in headed mode
```

### Firebase & Emulators
```bash
npm run emulators          # Start Firebase emulators (firestore, storage, auth)
npm run seed:emulator      # Seed emulator with test data
```

### Deployment
```bash
npm run deploy             # Deploy to Vercel preview
npm run deploy:prod        # Deploy to Vercel production
vercel                     # Vercel CLI (aliased as npm run vercel)
```

### Analysis & Utilities
```bash
npm run analyze            # Next.js bundle analyzer (ANALYZE=true)
npm run format             # Prettier formatting
npm run knip               # Dead code detection
npm run depcheck           # Unused dependencies check
npm run cycles             # Circular dependency detection
```

## Architecture

### App Router Structure (Next.js 15)

**Route Groups:**
- `app/(public)/` - Public pages (landing, projects gallery, resources)
- `app/(studio)/` - Authenticated workspace (projects, mentor, groups, profile)
- `app/(auth)/` - Authentication pages (signin, signup)
- `app/26/` - Special "26 under 26" feature page
- `app/api/` - API routes (ai, og image generation)

**Key Routes:**
- `/` → Public landing page
- `/projects` → Public project gallery with filters
- `/studio` → Authenticated studio/workspace
- `/workspace/[code]` → Project workspace editor (Business Model Canvas, documents)
- `/mentor` → Mentor dashboard with project reviews
- `/groups/[id]` → Group collaboration pages

### State Management

**Zustand Stores (src/stores/):**
- `authStore.ts` - Authentication state, user profile
- `workspaceStore.ts` - Current workspace, canvas data, version management
- `groupStore.ts` - Group membership, collaboration

Stores use Zustand with persistence middleware (browser-only). Domain services (VersionService, PivotDetectionService) handle business logic separate from state.

### Data Layer Architecture

**Firebase Services (src/services/):**
- `firebase.ts` - Core Firebase initialization (supports emulator mode via `NEXT_PUBLIC_FIREBASE_EMULATOR=1`)
- `firebaseAuth.ts` - Authentication service
- `firebaseDatabase.ts` - Firestore operations with offline mirrors
- `storageService.ts` - File uploads (images, documents, PDFs)

**Offline-First:**
- Local workspace service (`localWorkspaceService.ts`) provides browser-based persistence
- Sync service (`syncService.ts`) handles Firebase ↔ LocalStorage synchronization
- All workspace operations work offline and sync when online

**Service Layer:**
- `geminiService.ts` - Google Gemini AI integration
- `emailService.ts` - Transactional emails (Resend)
- `notificationService.ts` - In-app notifications
- `commentService.ts` - Mentor feedback system
- `groupService.ts` - Group collaboration
- `importService.ts` - Document import (PDF, DOCX)

### Design System

**Buffalo Projects Design Tokens (src/tokens/):**
- **Primary Brand Color:** Buffalo Blue (#0070f3)
- **Two-tier system:** primitives → semantics
- Import from `@/tokens` or `@/tokens/brand`

**Component Libraries:**
- `src/components/ui/` - shadcn/ui base components
- `src/components/ui-next/` - Enhanced Buffalo-styled components
- `src/components/buffalo/` - Custom Buffalo patterns (StatCard, EmptyState)
- `src/components/unified/` - Single import point for all design system components
- `src/components/motion/` - Animation components (framer-motion, GSAP)

**Usage:**
```typescript
import { Button, Card, StatCard } from '@/components/unified';
import { BUFFALO_BLUE, BUTTON, TEXT } from '@/tokens';
```

See `DESIGN_TOKENS.md` for complete design system documentation.

### Security & Middleware

**Middleware (middleware.ts):**
- Authentication guard for protected routes (`/workspace`, `/studio`, `/project`, `/mentor`, `/groups`)
- Can enable "coming soon" mode by setting `COMING_SOON_MODE = true`
- Cookie-based auth validation

**Security Features:**
- Input sanitization via DOMPurify (`src/utils/sanitize.ts`)
- Rate limiting with Upstash Redis (`src/middleware/rateLimit.ts`)
- CSRF protection (configurable via `CSRF_PROTECTION_ENABLED`)
- Security headers in `next.config.mjs` (CSP, HSTS, X-Frame-Options)
- Firestore & Storage rules (`firestore.rules`, `storage.rules`)

### Environment Variables

**Required for development (.env.local):**
- Firebase config (`NEXT_PUBLIC_FIREBASE_*`)
- Gemini API key (`NEXT_PUBLIC_GEMINI_API_KEY`)
- Email service (`EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM_ADDRESS`)
- Rate limiting (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)

**Dual prefix support:** Both `NEXT_PUBLIC_` and `VITE_` prefixes work for client-side variables.

See `.env.example` for complete list.

### Testing Strategy

**Unit Tests (Vitest):**
- Coverage requirements: ≥70% lines/statements, ≥60% branches/functions
- Test files in `src/**/__tests__/` or `*.test.ts`
- Services heavily tested (firebaseDatabase, geminiService, notificationService, emailService)

**E2E Tests (Playwright):**
- Requires test account credentials in env (`E2E_EMAIL`, `E2E_PASSWORD`)
- Accessibility tests with axe-playwright
- Tests cover: creation flows, publishing, mentor feedback, notifications, auth, offline mode

**Quality Gates:**
- Pre-commit hooks via lefthook (lint-staged)
- `npm run check:deep` runs all quality checks
- Build verification before deploy

### Key Patterns

**Business Model Canvas:**
- 9 blocks stored in `workspace.canvas` object
- Evidence documents linked via `workspace.evidenceLinks` (blockId → documentIds)
- Version snapshots via VersionService
- Pivot detection via PivotDetectionService

**Document Evidence:**
- Upload via storageService (PDFs, images, DOCX)
- Import service extracts text/content
- Link documents to specific canvas blocks
- Supports image analysis via Gemini

**Workspace Lifecycle:**
1. Create → Generate unique code (BUF-XXXX)
2. Edit → Autosave every 3s, version snapshots
3. Publish → Make visible in public gallery
4. Collaborate → Share with mentors/groups

**Notification System:**
- In-app badges + transactional emails
- Triggers: comments, mentions, feedback, invites
- Consent-gated analytics (PostHog, GA via ConsentBanner)

## Important Notes

- **Node ≥20.0.0 required** (specified in package.json engines)
- **Next.js 15 + React 18** with App Router
- **Turbopack** is default in dev, Webpack for production builds
- **Standalone output** configured for Vercel deployment
- **Firebase emulators** available for local testing without production data
- **Coming Soon mode** can redirect all traffic to `/coming-soon` page
- **Buffalo blue (#0070f3)** is the primary brand color—use design tokens, not hardcoded values
- **Offline-first** - all workspace operations work without network, sync automatically

## Project Structure Reference

```
app/                    # Next.js App Router pages
  (auth)/              # Auth pages (signin, signup)
  (public)/            # Public pages (landing, gallery, resources)
  (studio)/            # Authenticated workspace
  api/                 # API routes
src/
  components/          # UI components (ui, buffalo, motion, unified)
  services/            # Firebase, AI, email, notifications
  stores/              # Zustand state management
  tokens/              # Design system tokens
  hooks/               # React hooks
  utils/               # Utilities
  types/               # TypeScript types
  middleware/          # Rate limiting, auth
```

See README.md for detailed setup and deployment instructions.
