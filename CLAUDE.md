# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Product Vision (Updated November 2025)

**Buffalo Projects is a community-owned peer validation platform.** Builders document projects privately, publish to a curated community gallery, and get authentic feedback from fellow builders.

**Core Loop:** Private Canvas (iterate safely) → Community Gallery (curated showcase) → Peer Comments (validate) → Iterate

**Dashboard-First Positioning:** Users join the community, access their dashboard, then discover and share projects within the authenticated community space.

**Not Just Startups:** Anyone building to differentiate—designers, researchers, makers, creators, open-source maintainers—can showcase work here.

**Community-Owned:** Open governance, transparent decisions, no company extracting value.

**See:** `MISSION.md`, `PRIVACY_CHARTER.md`, `GOVERNANCE.md` for full philosophy.

## First Launch Scope (December 2025)

**What's Live:**

- Workspace editor (Business Model Canvas + Evidence Management)
- Community Gallery (auth-gated discovery within dashboard)
- Profile + Project Showcase
- Peer Comments (simple, no formal mentorship)
- Import Tools (GitHub, URLs, PDFs)
- Give and Asks (peer exchange mechanism - NEW)
- Community Governance (voting, transparency)
- Privacy-first data handling

**Deferred:** Formal mentor system, Groups/collaboration, Advanced notifications, Interview logging, Validation scoring, self-hosted option

**See:** `FIRST_LAUNCH.md` for complete scope, launch goals, and community seeding strategy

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
npm run lint               # ESLint (max 150 warnings)
npm run lint:fix           # Auto-fix linting issues
npm test                   # Run Vitest unit tests with coverage
npm run test:watch         # Watch mode for tests
npm run check              # Quick check (typecheck + lint)
npm run check:deep         # Full quality gate (includes knip, cycles, depcheck, tests)
```

### Testing

```bash
npm test                   # Vitest unit tests (requires ≥70% lines/statements, ≥60% branches/functions)
npm run test:watch         # Watch mode for unit tests
vitest run path/to/test.test.ts  # Run single test file
npm run test:e2e           # Playwright E2E tests (requires E2E_EMAIL and E2E_PASSWORD env vars)
npm run test:e2e:ui        # E2E tests with Playwright UI
npm run test:e2e:headed    # E2E tests in headed mode
npm run test:e2e:next      # E2E tests tagged with @next (chromium only)
```

### Firebase & Emulators

```bash
npm run emulators          # Start Firebase emulators (firestore, storage, auth)
npm run seed:emulator      # Seed emulator with test data
# To use emulators in your app, set: NEXT_PUBLIC_FIREBASE_EMULATOR=1 in .env.local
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

- `app/(public)/` - Public pages (landing, public project pages)
- `app/(app)/` - Authenticated routes (dashboard, editor)
- `app/(studio)/` - Legacy authenticated routes (being phased out)
- `app/(auth)/` - Authentication pages (signin, signup)
- `app/26/` - TwentySix program countdown page
- `app/api/` - API routes
  - `app/api/ai/` - AI endpoints (Gemini integration for imports)
  - `app/api/auth/` - Authentication endpoints (session management)
  - `app/api/feature-request/` - Feature request submission
  - `app/api/import/` - Server-side import operations (GitHub, URL analysis)
  - `app/api/og/` - Open Graph image generation

**Key Routes (First Launch):**

**Public Routes (No auth required):**

- `/` → Landing page (value prop, call to action)
- `/p/[slug]` → Public project detail page (sharable, SEO-friendly)
- `/about`, `/support`, `/coc` → Marketing and community pages

**Authenticated Routes (Login required):**

- `/dashboard` → User's main hub (projects overview, activity)
- `/dashboard/discover` → **Auth-only community gallery** (browse, search, filter)
- `/dashboard/activity` → Activity feed
- `/dashboard/settings` → User preferences
- `/edit/[code]` → **Unified project editor** (canvas, documents, evidence, journey)
- `/workspace/new` → Create new workspace project
- `/showcase/new` → Create new showcase project
- `/members` → Creator directory (community members)
- `/roadmap` → Feature voting and governance

**Deferred Routes ('26 Launch):**

- `/mentor` → Mentor dashboard
- `/groups/[id]` → Group collaboration
- `/notifications` → Notification center

**Legacy Routes (Auto-redirected):**

These routes permanently redirect to the unified IA:

- `/profile` → `/dashboard` (301)
- `/gallery` → `/dashboard/discover` (301)
- `/projects` → `/dashboard/discover` (301)
- `/workspace/[code]` → `/edit/[code]` (301)
- `/showcase/[code]` → `/edit/[code]` (301)
- `/project/[code]` → `/edit/[code]` (301)

### Gallery Architecture

**Community Gallery (Auth-Required):**

- **Project listing** - Browse all published projects within authenticated community space
  - Filter by: category (startup, design, indie, research, etc.)
  - Filter by: stage (idea, validation, shipped)
  - Filter by: tags (user-created)
  - Filter by: Give/Asks (find builders offering/needing specific help)
  - Sort by: recently published, most comments, trending
  - Search by: project name, creator, description

- **Project detail page** (`/p/[slug]`)
  - Full canvas view (9 blocks visible)
  - Evidence documents linked to blocks
  - Creator profile and all their projects
  - Give and Asks visible (what they offer, what they need)
  - Comment thread with notifications
  - Share button (copy link, social media)

- **Creator profiles** (`/members`, auth-required)
  - Creator bio, skills, location, Buffalo affiliation
  - All published projects
  - Give and Asks across all projects
  - Activity (last updated, comments made)
  - Follow option (deferred to '26)

- **Discovery & Search** (auth-required)
  - Full-text search (project names, descriptions, creators)
  - Advanced filters (category, stage, date range, Give/Asks)
  - Featured section (manually curated, no algorithm)
  - Recent projects feed
  - "Matches" - your asks matched with others' gives

**Data Model:**

- Projects have visibility: `private` | `unlisted` | `public`
- Only `public` projects appear in community gallery
- Creators control publish/unpublish
- Projects include `gives: string[]` and `asks: string[]` for peer exchange
- Comments linked to projects (not workspaces)
- Creator profiles separate from workspaces (denormalized for discovery)

### State Management

**Zustand Stores (src/stores/):**

- `authStore.ts` - Authentication state, user profile
- `workspaceStore.ts` - Current workspace, canvas data, version management, publish state
- `galleryStore.ts` - Gallery filters, search, featured projects (NEW)
- `groupStore.ts` - Group membership (deferred to '26)

Stores use Zustand with persistence middleware (browser-only). Version snapshots and pivot detection handle project history.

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

- `geminiService.ts` - Google Gemini AI integration (uses gemini-2.5-flash model)
- `importService.ts` - Document import (PDF, DOCX)
- `urlAnalyzerService.ts` - GitHub/URL import analysis
- `githubImportService.ts` - GitHub repository analysis (server-side via API to avoid browser CORS issues)
- `webScraperService.ts` - URL content extraction

**Deferred Services ('26):**

- `emailService.ts` - Transactional emails (infrastructure ready)
- `notificationService.ts` - In-app notifications
- `commentService.ts` - Mentor feedback system
- `groupService.ts` - Group collaboration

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
import { Button, Card, StatCard } from "@/components/unified";
import { BUFFALO_BLUE, BUTTON, TEXT } from "@/tokens";
```

See `DESIGN_TOKENS.md` for complete design system documentation.

### Security & Middleware

**Middleware (middleware.ts):**

- Authentication guard for protected routes (`/workspace`, `/profile`)
- Can enable "coming soon" mode by setting `COMING_SOON_MODE = true`
- Cookie-based auth validation
- Routes like `/mentor` and `/groups` are deferred to '26 launch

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

**Project Lifecycle:**

1. Create → Generate unique code (BUF-XXXX)
2. Edit → Autosave every 3s, version snapshots in unified editor (`/edit/[code]`)
3. Publish → Make visible in auth-only community gallery (`/dashboard/discover`)
4. Share → Public project pages (`/p/[slug]`) for external sharing

**Notification System:**

- In-app badges + transactional emails
- Triggers: comments, mentions, feedback, invites
- Consent-gated analytics (PostHog, GA via ConsentBanner)

## Important Notes

- **Node ≥20.0.0 required** (specified in package.json engines)
- **Next.js 15 + React 18** with App Router
- **Turbopack** is default in dev, Webpack for production builds
- **Standalone output** configured for Vercel deployment
- **Dashboard-first positioning** - Users join community, access dashboard, then discover projects (gallery is auth-gated)
- **Auth-only discovery** - Community gallery is members-only (`/dashboard/discover`), creating exclusive community feel
- **Unified project types** - `projectType` field deprecated; all projects use same editor (`/edit/[code]`)
- **Community-owned platform** - All decisions influenced by community governance (see `GOVERNANCE.md`)
- **Privacy-first architecture** - Workspaces private by default; publish is explicit user action (see `PRIVACY_CHARTER.md`)
- **Firebase emulators** available for local testing without production data (set `NEXT_PUBLIC_FIREBASE_EMULATOR=1`)
- **Coming Soon mode** can redirect all traffic to `/coming-soon` page (set `COMING_SOON_MODE=true` in middleware.ts)
- **Buffalo blue (#0070f3)** is the primary brand color—use design tokens from `@/tokens`, not hardcoded values
- **Offline-first** - all workspace operations work without network, sync automatically
- **GitHub imports** must use server-side API routes (`/api/import/github`) to avoid browser CORS/authentication issues
- **Auth middleware** checks cookie existence only—actual security is enforced by Firestore rules
- **Comments & feedback** are peer-driven (no formal mentor system at launch) - simple comment threads on public projects
- **No algorithm or recommendations** - Gallery discovery is human-curated, not ML-driven
- **Legacy route redirects** - Middleware handles permanent redirects (301) from old routes to unified IA

## Project Structure Reference

```
app/                    # Next.js App Router pages
  (auth)/              # Auth pages (signin, signup)
  (public)/            # Public pages (landing, public project pages)
  (app)/               # Authenticated routes (dashboard, editor)
  (studio)/            # Legacy authenticated routes (being phased out)
  api/                 # API routes
    ai/                # Gemini AI endpoints
    auth/              # Authentication
    feature-request/   # User feedback
    import/            # Server-side imports
    og/                # Open Graph images
src/
  components/          # UI components
    ui/                # shadcn/ui base components
    ui-next/           # Enhanced Buffalo-styled components
    buffalo/           # Custom Buffalo patterns (StatCard, EmptyState)
    unified/           # Single import point for all design system components
    motion/            # Animation components (framer-motion, GSAP)
    workspace/         # Workspace-specific components
    navigation/        # Navigation components
  services/            # Firebase, AI, email, notifications
  stores/              # Zustand state management
    authStore.ts       # Auth state & user profile
    workspaceStore.ts  # Workspace data, canvas, versions
    groupStore.ts      # Group membership (deferred)
  tokens/              # Design system tokens (primitives + semantic)
  hooks/               # React hooks
  utils/               # Utilities (sanitize, validation, etc.)
  types/               # TypeScript types
  middleware/          # Rate limiting, auth
  test/                # Test setup and mocks
```

## Common Development Patterns

### Server-Side API Pattern

When operations require server-side execution (authentication, external APIs), use Next.js API routes:

```typescript
// app/api/example/route.ts
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    // Process server-side
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    return NextResponse.json({ error: "Error message" }, { status: 500 });
  }
}
```

**Why:** GitHub imports moved to server-side to avoid browser Octokit errors and CORS issues.

### Component Import Pattern

Always import from unified component library:

```typescript
// ✅ Correct
import { Button, Card, StatCard } from "@/components/unified";
import { BUFFALO_BLUE, BUTTON, TEXT } from "@/tokens";

// ❌ Avoid
import { Button } from "@/components/ui/button";
import { Card } from "@/components/buffalo/Card";
```

### Store Pattern (Zustand)

Stores use persistence middleware and are initialized only on client:

```typescript
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface MyStore {
  data: string;
  setData: (data: string) => void;
}

export const useMyStore = create<MyStore>()(
  persist(
    (set) => ({
      data: "",
      setData: (data) => set({ data }),
    }),
    {
      name: "my-store",
      // Only in browser
      storage: typeof window !== "undefined" ? localStorage : undefined,
    },
  ),
);
```

### Error Handling Pattern

Use try-catch with specific error types and user-friendly messages:

```typescript
import { toast } from "sonner";

try {
  await riskyOperation();
  toast.success("Operation completed");
} catch (error) {
  console.error("Operation failed:", error);
  toast.error("Failed to complete operation. Please try again.");
}
```

See README.md for detailed setup and deployment instructions.
