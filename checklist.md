# Buffalo Projects — Unified Launch Checklist

Purpose: a single, followable checklist for both non‑technical and technical contributors to finish the platform and launch with confidence. It consolidates what’s done, what’s left, and the key decisions to make.

How to use this doc
- Each task has a checkbox. Check it off only when acceptance criteria are met and evidence is linked.
- Role tags: (Non‑tech), (Tech), (Both).
- For each task, fill in Owner and Due.
- Evidence can be a file path, PR link, screenshot, or short note.

At‑a‑glance
- Current status: Core product and UI done; services and rules present; analytics/observability gated; QA/security hardening and a few integration decisions remain.

---------------------------------------------------------------------

Decision Gates (Open‑Ended, choose and record)
- [ ] Public Project Directory strategy (Both)
  - Decide how `public_projects` is populated: Cloud Function (automatic from owners’ public workspaces) or manual curation.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Anonymous visitors consistently see ≥10 sample projects; no private data exposed.
- [ ] Collaborators & Edit Permissions model (Both)
  - Firestore rules reference `collaborationSettings.editPermissions`. Decide whether to enable collaborator editing now or defer.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Rules align with stored schema; UI reflects capabilities.
- [ ] Offline → Cloud Sync approach (Tech)
  - Use background sync (on auth/online) to flush `workspace_sync_queue` in `localWorkspaceService`.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Local work created offline appears under user after sign‑in; no data loss.
- [ ] Analytics scope (Both)
  - Use GA, PostHog, or both? Define events, PII policy, retention, and opt‑in.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Events verified in dashboards; privacy notice updated.
- [ ] Error tracking at launch (Both)
  - Enable Sentry at launch or post‑launch? Confirm DSN and environment gating.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Errors appear in Sentry for staging; production flagged appropriately.
- [ ] Document sharing policy (Both)
  - Which file types allowed? Default visibility? Handling when workspace toggles private after publishing.
  - Owner: _____  Due: _____  Evidence: _____
  - Acceptance: Storage rules and UI enforce the policy; docs open only for authorized viewers.

---------------------------------------------------------------------

Product & UX
- Completed
  - [x] Global design tokens and shared primitives updated (buttons, inputs, etc.)
  - [x] Public pages rebuilt: Landing, Resources, Community, About, Auth (`src/pages/*`)
  - [x] Workspace shell + core tools restyled: Journal, Pivot Timeline, Share Dialog
  - [x] Business Model Canvas with AI assist per section (`src/components/workspace/CanvasField.tsx`)
- Remaining
  - [ ] Accessibility audit on key flows (Landing, Dashboard, Workspace, Public Project) (Both)
    - Owner: _____  Due: _____  Evidence (axe/lighthouse): _____
  - [ ] Responsive review (mobile/tablet) for Dashboard, Workspace, Share Dialog (Both)
    - Owner: _____  Due: _____  Evidence (screens): _____
  - [ ] Empty/loading/error states confirmed across pages (Both)
    - Owner: _____  Due: _____  Evidence: _____

Data & Backend
- Completed
  - [x] Firebase clients with env validation and safe "no‑Firebase" fallbacks (`src/services/firebase.ts`)
  - [x] Firestore and Storage rules are defined in repo (`firestore.rules`, `storage.rules`)
- Remaining
  - [x] Review and deploy Firestore rules and indexes to the active project (Tech)
    - Evidence: Deployed to project `buffalo-projects-4ca32` with `firebase deploy --only firestore:rules,firestore:indexes`.
  - [ ] Enable Firebase Storage in Console and deploy storage rules (Tech)
    - Owner: _____  Due: _____  Evidence (Console screenshot): _____
  - [ ] Confirm required indexes (`firestore.indexes.json`) in Firebase console (Tech)
    - Owner: _____  Due: _____  Evidence (screenshot): _____
  - [x] Implement public directory upsert on share toggle (client) (Tech)
    - Evidence: `firebaseDatabase.upsertPublicProject/removePublicProject`; ShareDialog triggers on toggle
  - [ ] Validate directory in production and/or migrate to Cloud Function mirroring (Tech)
    - Owner: _____  Due: _____  Evidence (function link/logs): _____
  - [x] Implement background sync to flush `workspace_sync_queue` after sign‑in/online (Tech)
    - Evidence: `src/services/syncService.ts` and integration in `src/stores/authStore.ts`

Security & Privacy
- Completed
  - [x] DOMPurify for input/HTML sanitization (`src/utils/validation.ts`)
  - [x] Logger supports external error reporter; production‑safe default (`src/utils/logger.ts`)
  - [x] Security guidance documented (`SECURITY.md`)
- Remaining
  - [ ] Remove any committed environment files with real values, rotate keys if applicable (Both)
    - Owner: _____  Due: _____  Evidence: _____
  - [ ] Verify CSP headers and privacy notice (if applicable) (Both)
    - Owner: _____  Due: _____  Evidence: _____
  - [ ] Role/permission review for groups/classes vs. rules (Both)
    - Owner: _____  Due: _____  Evidence: _____

Analytics & Observability
- Completed
  - [x] Analytics service with GA + PostHog integration behind `VITE_ENABLE_ANALYTICS` (`src/services/analyticsService.ts`)
  - [x] Sentry reporter wiring behind `VITE_ENABLE_ERROR_TRACKING` (`src/App.tsx` + `setErrorReporter`)
- Remaining
  - [ ] Decide and enable analytics provider(s); validate events/dashboards (Both)
    - Owner: _____  Due: _____  Evidence (dashboard link): _____
  - [ ] Enable Sentry on staging; confirm route/user tagging; decide production rollout (Both)
    - Owner: _____  Due: _____  Evidence (issue sample): _____

Quality Assurance
- Completed
  - [x] Unit tests for domain/services (Vitest + JSDOM) (`src/domain/**`, `src/services/*test.ts`)
  - [x] Playwright smoke tests for navigation/auth redirects (`tests/smoke.spec.ts`)
- Remaining
  - [ ] Run full unit test pass and fix failures (Tech)
    - Command: `npm run test`  Evidence: _____
  - [ ] Expand E2E coverage for core flows (create workspace, journal, share, public view) (Tech)
    - Command: `npm run test:e2e`  Evidence: _____
  - [ ] Performance & accessibility: Lighthouse ≥90 on key routes (Both)
    - Evidence (report links): _____

Release & Launch Operations
- Completed
  - [x] Vite build with prod minimization and code splitting (`vite.config.ts`)
  - [x] CI‑friendly scripts for typecheck/lint/test (`package.json`)
- Remaining
  - [ ] Staging environment on Vercel with env vars set (Both)
    - Owner: _____  Due: _____  Evidence (Vercel link): _____
  - [ ] Production environment on Vercel + domain configured (Both)
    - Owner: _____  Due: _____  Evidence (domain): _____
  - [ ] Final content sweep (landing copy, resource links, screenshots) (Non‑tech)
    - Owner: _____  Due: _____  Evidence: _____
  - [ ] Run go‑live rehearsal: build, smoke tests, rules check, analytics ping (Both)
    - Owner: _____  Due: _____  Evidence: _____

Go‑to‑Market (Non‑technical)
- [ ] Announce beta to pilot classes/cohorts (Non‑tech)
  - Owner: _____  Due: _____  Evidence: _____
- [ ] Publish community guidelines and project publishing tips (Non‑tech)
  - Owner: _____  Due: _____  Evidence: _____
- [ ] Collect 3–5 featured public projects for launch day (Non‑tech)
  - Owner: _____  Due: _____  Evidence: _____

Post‑Launch
- [ ] Create dashboards (analytics + Sentry) and set weekly review cadence (Both)
  - Owner: _____  Due: _____  Evidence: _____
- [ ] Performance budget and regression checks (Lighthouse/web‑vitals) (Tech)
  - Owner: _____  Due: _____  Evidence: _____
- [ ] Roadmap planning: document sync queue, groups dashboards, AI assistant UX (Both)
  - Owner: _____  Due: _____  Evidence: _____

---------------------------------------------------------------------

Acceptance Criteria (per area)
- Product & UX
  - Clear, accessible flows; responsive across mobile/tablet/desktop; polished empty/error states.
- Data & Backend
  - Rules deployed; indexes confirmed; background sync tested; `public_projects` consistent for anonymous users.
- Security & Privacy
  - No secrets in repo; rules reflect collaboration model; privacy notice matches analytics usage.
- Analytics & Observability
  - Page views and key events visible in chosen provider; Sentry captures errors with route/user tags.
- QA
  - Unit + E2E suites green; Lighthouse ≥90 on key pages; no blocking bugs.
- Launch Ops
  - Staging and production deployed; domain live; smoke tests pass; go‑live rehearsal completed.

---------------------------------------------------------------------

Runbook (quick commands)
- Install deps: `npm install`
- Local dev: `npm run dev`
- Typecheck: `npm run typecheck`
- Lint: `npm run lint` (auto‑fix: `npm run lint:fix`)
- Unit tests: `npm run test` (watch: `npm run test:watch`)
- E2E tests: `npm run test:e2e`
- Build: `npm run build`  Preview: `npm run preview`

Evidence Pointers (fill as you progress)
- Rules: `firestore.rules`, `storage.rules`
- Services: `src/services/firebase*.ts`, `src/services/analyticsService.ts`, `src/services/localWorkspaceService.ts`
- Stores: `src/stores/*`
- Public pages: `src/pages/*`
- Tests: `src/domain/**/*.test.ts`, `src/services/*test.ts`, `tests/smoke.spec.ts`
