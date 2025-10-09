# Q4 2025 Roadmap (Execution Plan)

Scope: Align docs with code, close security and UX gaps, wire observability, and stabilize the product for launch/pilots.

## Epics

- Security & Correctness (P0)
- UX Consistency & Navigation (P0)
- Frontend Completion (views, flows, a11y) (P0)
- Observability (Analytics + Sentry) (P1)
- Performance & Reliability (P1)
- Quality & Accessibility (P2)

## 6-Week Plan

Week 1 — Security & Docs Cleanup (P0)
- Remove/replace all outdated docs and claims; ensure README reflects reality
- Sanitize input where user content is rendered (DOMPurify)
- Verify Firebase rules match current model; deploy updated rules as needed
- Deliverables: Updated docs, rules review notes, SECURITY.md confirmed

Week 2 — Navigation Unification + Frontend Completion (P0)
- Implement unified PlatformNav across public/auth/workspace
- Add mobile menu and breadcrumbs; fix known routing issues
- Build onboarding checklist in Workspace Hub; polish empty and error states
- Deliverables: Consistent nav, verified routes; activation checklist live

Week 3 — Observability (P1)
- Initialize Sentry at app entry; wire logger reporter
- Standardize analytics events and identify key funnels
- Deliverables: Sentry receiving events; GA/PostHog events visible

Week 4 — Performance & Firebase Reliability (P1)
- Replace fixed Firebase 1s timeout with progressive fallback
- Audit bundle splits; lazy-load heavy tools where sensible
- Deliverables: Improved perceived load; fewer false fallbacks

Week 5 — Quality, Tests, and A11y (P2)
- Add integration tests for auth + workspace happy paths
- Add axe checks for critical pages; address top issues
- Deliverables: CI green with e2e + a11y smoke pass

Week 6 — Refactor & Polish (P2)
- Start breaking down largest components per audit (BMC and PlatformNav)
- Fix lingering a11y and performance nits
- Deliverables: Smaller components, better maintainability

## Acceptance Criteria (Per Epic)

- Security & Correctness
  - No hardcoded credentials or secret-like values in code/docs
  - Firebase rules enforce owner/collaborator/public access as designed
  - Input rendering sanitized consistently

- UX Consistency & Navigation
  - Same top-level nav across app states; mobile works
  - Breadcrumbs present where depth > 1
  - No dead-end routes; expected redirects verified

- Observability
  - Sentry initialized with env flag; PII-safe
  - GA + PostHog events emitted on key flows (auth, create/open/save workspace)

- Performance & Reliability
  - Progressive fallback reduces spurious offline behavior
  - Largest routes/components lazy-loaded; no user-visible regressions

- Quality & Accessibility
  - Integration tests cover auth + workspace basics
  - axe issues for critical pages triaged; high severity resolved

## Notes

- See `docs/STATUS.md` for current snapshot and metrics.
- Related: `UX_AUDIT_FINDINGS.md` for detailed problem statements.
