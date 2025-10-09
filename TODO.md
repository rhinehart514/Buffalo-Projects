# Production Readiness Tracker — Buffalo Projects

This checklist captures the remaining work required to ship the redesigned Buffalo Projects platform to production-grade standards. Items are grouped by priority and should be kept up to date as each task is completed.

---

## ✅ UI Refresh Status
- [x] Global design tokens updated (dark Buffalo palette, typography, glass surfaces)
- [x] Shared primitives (buttons, inputs, dropdowns, etc.) aligned to new system
- [x] Public pages (Landing, Resources, Community, About, Auth) rebuilt
- [x] Workspace shell + core tools restyled (Journal, Pivot Timeline, Share Dialog)

---

## 🔴 Blocking Tasks (Must Resolve Before Launch)

### Lint & Type Hygiene
- [ ] `npm run lint` passes with zero errors (currently fails due to legacy console usage + `any` types):
  - [ ] Clean console logging in `src/lib/performance-monitor.ts` (replace with logger or guard behind DEV flag)
  - [ ] Remove/replace `any` usage in `src/lib/performance-monitor.ts`, `src/services/analyticsService.ts`, `src/utils/logger.ts`, `src/domain/workspace/entities/Workspace.ts`
  - [ ] Decide on lint strategy for design system prototypes (`src/components/design-system/*.tsx`)

### Observability & Analytics
- [ ] Confirm Sentry initialization works with environment toggles (test with dummy DSN)
- [ ] Verify GA/PostHog events through `AnalyticsService` or stub out unused integrations
- [ ] Ensure `performanceMonitor` reporting is either production ready or disabled in prod

### Backend & Security
- [ ] Review and redeploy Firebase rules (`firestore.rules`, `storage.rules`) against current data model
- [ ] Audit `.env` handling; confirm no secrets committed and docs align with required variables
- [ ] Confirm Firestore indexes + Firebase Hosting configs are current (`firebase.json`, `firestore.indexes.json`)

### QA & Testing
- [ ] Run full test suite (`npm run test`, `npm run test:e2e`) and address failures
- [ ] Update or remove legacy test scripts (`*_bmc-test.*`, `manual-test.js`) to avoid confusion
- [ ] Execute accessibility audit (axe or Lighthouse) on key routes and log fixes

---

## 🔶 High Priority Enhancements
- [ ] Workspace tool parity: ensure AI helpers, documents, and remaining context components match the new design system
- [ ] Confirm Workspace flows handle offline → online sync cleanly after redesign
- [ ] Recheck responsiveness (mobile/tablet) for dashboard, workspace, and share dialogs
- [ ] Create production-ready empty/error states for all major routes

---

## 🔷 Documentation & Launch Ops
- [ ] Update `README.md`, `PRODUCTION_STATUS.md`, and `LAUNCH_CHECKLIST.md` to reflect Firebase-first backend and new UI
- [ ] Add notes to `SECURITY.md` regarding observability/logging changes
- [ ] Document deployment steps (Vercel/Firebase) post-refresh in `DEPLOY.md`
- [ ] Capture before/after screenshots for release notes (`docs/` or `/public`)

---

## 🔁 Post-Launch Follow-ups
- [ ] Establish analytics dashboards (Sentry + GA/PostHog) for the new funnels
- [ ] Schedule regular performance checks (Chrome Lighthouse + web-vitals)
- [ ] Roadmap backlog: AI assistant UX, document upload improvements, group dashboards

---

### Tracking
- Use this file as the single source for outstanding production readiness work.
- Mark items complete with `[x]` and include notes or links to PRs/issues when applicable.
- When all blocking tasks are complete, run the full `PRODUCTION_CHECKLIST.md` before go-live.
