# Buffalo Projects — Execution TODO & Progress

Overall Progress: ~52%

- Product & UX: ~75% ⬆️ +10% (motion system added)
- Data & Sync: ~60%
- Security & Rules: ~75%
- Analytics & Observability: ~40%
- Accessibility & Performance: ~60% ⬆️ +10% (reduced-motion support)
- Quality Assurance: ~35%
- Launch Ops & Docs: ~55% ⬆️ +10% (animation docs added)

Note: Estimates reflect code now in repo plus recent fixes (offline harness, Local Work page, in‑memory persistence, safe public directory mapping, rules hardening).

## Vertical Slices — Status & Full Checklist

---

### Public Site (Landing, Resources, Community, About) — ~80%

- [x] Landing hero, CTAs, motion and reduced‑motion support (src/pages/Landing.tsx)
- [x] Resources and About pages (src/pages/Resources.tsx, src/pages/About.tsx)
- [x] Community/Public projects listing with search and metrics (src/pages/PublicProjects.tsx)
- [ ] Public project detail polish (stage, tags, external link; safe field copy) (src/pages/PublicProjectDetail.tsx)
- [ ] Content sweep and final copy tone for launch

---

### Workspace Authoring (Canvas, Journal, Timeline, Save) — ~75%

- [x] Canvas with AI suggestions (src/components/workspace/CanvasField.tsx)
- [x] Journal entry and latest snapshot linking (src/components/workspace/ProjectJournal.tsx)
- [x] Pivot detection on save + timeline (src/stores/workspaceStore.ts:209, src/components/workspace/PivotTimeline.tsx)
- [x] Manual save and snapshot on exit (src/pages/Workspace.tsx)
- [x] Save UX: disable button during write, add aria-live success (src/pages/Workspace.tsx)
- [x] Inline “changed fields” hints on Canvas after snapshot
- [x] Small-screen grid adjustments for Canvas section cards
- [ ] Optional: Inline highlight inside each CanvasField editor to mirror “Changed” badge when focused

---

### Documents (Upload, Preview) — ~90%

- [x] Upload to Firebase or base64 local fallback (src/components/workspace/DocumentManager.tsx)
- [x] Add max file size and friendly errors; storage usage meter for local base64
- [x] Disallow HTML/HTM uploads offline/online and show sandboxed preview message
- [ ] (Optional) Inline highlight inside each CanvasField editor to mirror "Changed" badge when focused

---

### Share & Public Directory — ~80%

- [x] ShareDialog toggles public; upserts directory (src/components/workspace/ShareDialog.tsx)
- [x] Safe mapping to summary fields only (src/services/firebaseDatabase.ts:761)
- [x] Firestore rule locks allowed keys for public_projects (firestore.rules:150)
- [x] Backfill purge script for legacy public_projects docs (one‑off, run required) (scripts/purge-public-projects.mjs, docs/PURGE_PUBLIC_PROJECTS.md)
- [x] Public detail card polish (src/pages/PublicProjectDetail.tsx)

---

### Offline‑First Local Work — ~85%

- [x] In‑app QA harness (/test) with seeding/reset (src/pages/TestHarness.tsx)
- [x] Local Work gallery (/local) with search/rename/delete/open (src/pages/LocalWork.tsx)
- [x] Nav routes unauthenticated/offline users to Local Work (src/components/navigation/PlatformNav.tsx)
- [x] In‑memory mirrors when localStorage is blocked/quota’d (src/services/localWorkspaceService.ts, src/services/localGroupService.ts)
- [x] Storage usage indicator in DocumentManager (src/components/workspace/DocumentManager.tsx)
- [x] Recent local work strip on Landing (offline only) (src/pages/Landing.tsx)

---

### Auth & Onboarding — ~70%

- [x] Sign‑in/up pages; auth store init; session persistence (src/pages/SignIn.tsx, src/stores/authStore.ts)
- [x] Background flush of pending local work on sign‑in (src/services/syncService.ts, src/stores/authStore.ts)
- [x] Redirect handshake polish on protected routes; inline error messages (src/App.tsx)

---

### Groups / Class Codes — ~65%

- [x] Join cohort from Landing and Dashboard; local + remote persistence (src/pages/Landing.tsx, src/pages/Dashboard.tsx, src/services/groupService.ts)
- [ ] Groups page empty state + success banners; audit class attach/detach edge cases (src/pages/Groups.tsx)

---

### Data Layer & Sync — ~70%

- [x] Firebase clients with env validation and graceful fallback (src/services/firebase.ts)
- [x] Background sync queue and snapshotting (src/services/syncService.ts; store wiring)
- [x] Storage cleanup for deleted documents; retry/backoff on unstable networks (src/services/firebaseDatabase.ts)

---

### Security & Rules — ~75%

- [x] public_projects schema enforced; owner‑only writes (firestore.rules)
- [x] Users collection owner‑read/write only (until public subset is defined)
- [x] Env hygiene documented; local envs removed from VCS (README.md, SECURITY.md)
- [ ] Optional: restrict workspaces updates to allowed fields; deploy storage rules and indexes (firestore.rules, storage.rules)

---

### Accessibility & Performance — ~60%

- [x] Reduced‑motion support; focusable skip link; responsive layouts in most routes
- [x] Comprehensive motion system with automatic reduced-motion detection (src/components/motion/)
- [x] Animation documentation and best practices guide (docs/ANIMATION_SYSTEM.md)
- [ ] Label pass for switches/inputs; keyboard order in dialogs; aria‑live for save state
- [ ] Performance budget and Lighthouse targets across key routes

---

### Observability & Analytics — ~60%

- [x] Analytics + reporter scaffolding present; route/user tagging prepared (src/App.tsx)
- [x] Initialize Sentry with env gating + PII scrubbing (src/App.tsx)
- [x] Validate GA/PostHog gating with consent banner (src/services/analyticsService.ts, src/components/common/ConsentBanner.tsx)

---

### QA & E2E — ~35%

- [x] Smoke tests updated to real protected route (tests/smoke.spec.ts)
- [x] In‑app harness covers manual end‑to‑end offline flow (/test)
- [ ] E2E for offline create/open/save/journal and public page
- [x] Unit tests for service fallbacks and safe public mapping

## P0 — Security & Secrets

- [ ] Remove committed env files from history; rotate Firebase keys (.env.local, .env, .env.production)
- [x] Add secret scanning to CI and Lefthook gate (scripts/secret-scan.mjs, .github/workflows/secret-scan.yml, lefthook.yml)
- [x] Document safe env handling in README and SECURITY.md

## P0 — Data Privacy (Public Directory)

- [x] Trim public directory payload to summary fields only (src/services/firebaseDatabase.ts:761)
- [x] Backfill purge script added (run required) to remove any legacy `public_projects` with private fields
- [x] Enforce `public_projects` schema in Firestore rules (allow only summary fields)

## P0 — Offline Persistence & UX

- [x] Memory fallback when localStorage is blocked/quota’d (src/services/localWorkspaceService.ts, src/services/localGroupService.ts)
- [x] Expose offline “My Work” via harness and nav (src/components/navigation/PlatformNav.tsx, /test)
- [x] Add dedicated “Local Work” page listing offline workspaces (`/local`)

## P0 — Firestore Rules Hardening

- [x] Restrict user profile docs to owner-only reads (until sanitized public profile is defined)
- [x] Constrain `public_projects` writes to approved keys using `hasOnly([...])`
- [ ] (Optional) Restrict `workspaces` updates to allowed fields

## P1 — Testing & QA

- [x] Fix smoke spec route mismatch (tests/smoke.spec.ts:36 → use `/dashboard` or remove)
- [ ] Add E2E: offline create/open/save + journal, nav to `/workspace/:code`
- [ ] Add unit tests: localWorkspaceService fallbacks; firebaseDatabase safeDoc mapping
- [ ] Add axe checks and Lighthouse budgets for `/`, `/workspace/:code`, `/projects/:code`

## P1 — Observability & Analytics

- [x] Initialize Sentry with env gating + PII scrubbing; keep reporter wiring (src/App.tsx)
- [x] Validate GA/PostHog events and gating; add consent banner

## P1 — Documentation & DX

- [x] Update docs/STATUS.md to reflect `/test` harness and offline QA flow
- [ ] Expand END_TO_END_TEST_GUIDE with screenshots/GIFs
- [x] DEVELOPMENT_GUIDE: add offline quickstart and verification steps

## P2 — Performance & Product Polish

- [ ] Cap local document base64 sizes; surface storage usage (DocumentManager)
- [ ] Deeper code‑split workspace subtree with skeletons
- [ ] Move public directory mirroring to Cloud Function (optional)

## Ops — Verification Checklist

- [ ] Secrets rotated and env files removed from history
- [ ] Firestore rules + indexes deployed; `public_projects` audited
- [ ] Offline QA validated across Chrome/Safari private: create → reload → open `/workspace/:code`

## Recent Wins (Done)

- [x] **Comprehensive Motion & Animation System** - 7 reusable motion components, Vercel-inspired timing, automatic reduced-motion support (src/components/motion/, docs/ANIMATION_SYSTEM.md)
- [x] **TypeScript Zero Errors** - Fixed all 10 TypeScript errors in publicProjectMapping.ts and AnimatedCard.tsx
- [x] **Animated Public Projects Page** - FadeIn hero, staggered stats cards, staggered project grid (app/(public)/projects/PublicProjectsScreen.tsx)
- [x] In‑app QA harness at `/test` with offline seeding/reset (src/pages/TestHarness.tsx)
- [x] Offline CTA in nav and "My Work" routing without Firebase (src/components/navigation/PlatformNav.tsx)
- [x] Safe public directory mapping (no BMC/pivots/docs) (src/services/firebaseDatabase.ts)
- [x] Local persistence in memory when localStorage blocked (src/services/localWorkspaceService.ts, src/services/localGroupService.ts)
