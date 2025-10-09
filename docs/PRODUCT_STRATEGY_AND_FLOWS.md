# Buffalo Projects — Product Strategy & Flows

Last updated: 2025-10-07

## Vision & Mission
- Vision: Become the most effective, accessible way for aspiring founders and students to turn ideas into validated projects.
- Mission: Provide structured tools, contextual AI coaching, and a supportive ecosystem tailored to Buffalo’s entrepreneurial community and classrooms.

## Target Segments
- Students (primary): Group-driven users who need guided, structured workflows.
- Group leaders/facilitators: Group setup, visibility into progress, easy assessment.
- Founders/Builders: Project planning, validation, public sharing.
- Institutions (secondary): Departments and programs adopting at cohort scale.

## Core Value Proposition (by segment)
- Students: Clear steps, helpful nudges, faster progress with AI suggestions.
- Educators: Class codes, dashboards, uniform deliverables, lower admin overhead.
- Founders: Lightweight, focused tooling to validate quickly and share publicly.
- Institutions: Standardized outcomes, visibility, and community impact.

## Differentiation
- Contextual AI embedded into structured tools (BMC, Lean Canvas, interviews).
- “Buffalo-first” resource integration and community showcase.
- Offline-friendly with smooth migration/sync to cloud when signed in.

## Business Model (hypotheses)
- Free: Individual students/founders; core tools, public sharing.
- Teacher License: $99/semester per instructor; class management features.
- University License: $25k/year; campus-wide deployment + support.
- Enterprise/Partner: Custom integrations, white-label, data exports.

## Feature Tiering (starter)
- Free: Workspace, canvases, journal, AI (rate-limited), public profile.
- Group (Facilitator): Group codes, dashboards, assignment templates, progress exports.
- University: SSO, advanced analytics, priority support, cohort management.

## Go-To-Market (phased)
- Phase 1: Buffalo academic pilots (UB, Buffalo State, Canisius); win 2–3 pilot classes.
- Phase 2: Expand to regional institutions + accelerators; publish success stories.
- Phase 3: National expansion via entrepreneurship programs and partners.

## North Star & Metrics
- North Star: Weekly Active Workspaces (WAW) completing a guided step.
- Activation: % new users completing “Create Workspace + first Canvas entry”.
- Retention: 7-day return for students/founders; % classes completing assignments.
- Quality: NPS, task completion success, AI suggestion usefulness rating.
- Revenue: # teacher licenses, # university licenses, MRR/ARR.

## Key Risks & Mitigations
- Classroom adoption friction → Provide templates, rubrics, import/export.
- Inconsistent UX → Unified navigation, mobile menu, breadcrumbs (see roadmap).
- Privacy/compliance requirements → Clear rules, data ownership, SSO options.
- Overreliance on AI → Keep core workflows valuable without AI; transparent controls.

---

## End-to-End Flows (E2E)

### 1) New User Onboarding (Anonymous → Auth)
1. Land on `/` → high-level value, single CTA: “Start a Project” or “Join with Class Code”.
2. If group code provided → pre-fill “Join Group” dialog (optional auth).
3. Create workspace → generate code `BUF-XXXX`; store locally if not signed in.
4. Prompt to sign in for sync; otherwise continue offline.
5. Show Workspace Hub with a short checklist (Activation: complete first Canvas edit).

Success: Activation within first session (first Canvas entry or interview planned).

### 2) Student Flow (with Group Code)
1. Enter group code → join group; optional sign-in prompt.
2. Create or link workspace → group association saved.
3. Follow guided checklist (Canvas → Interviews → MVP Planner → Journal submit).
4. Submit assignment snapshot or share read-only link.
5. Continue iterating; group leader sees progress.

Success: Student completes required steps and submits on time; teacher view shows status.

### 3) Group Leader Flow (Group License)
1. Sign in → “Create Group” (title, term, description, visibility).
2. Get group code; share with participants.
3. Configure assignment templates and rubrics.
4. Monitor group dashboard: participation, progress, and submissions.
5. Export progress or grades; archive group at term end.

Success: Teacher reports low admin overhead; high completion rate; exports work.

### 4) Founder Flow (No Class)
1. “Start a Project” → create workspace.
2. Fill Canvas with AI suggestions (optional), attach docs, plan MVP.
3. Publish public profile → shareable URL.
4. Track views/likes; iterate with journal and pivots.

Success: Founder publishes and iterates; returns weekly; shares profile.

### 5) Workspace Core Flow
1. Hub with tool cards (BMC, Lean, MVP, Interviews, Journal, Documents).
2. Each tool has a short “What to do” micro-guide and examples.
3. Progress indicator across tools; “Next best step” surfaced.

Success: Users always know what to do next; minimize dead-ends.

### 6) AI Assistance Flow
1. In any text area (Canvas/Journal), “Ask for help” prompts contextual AI.
2. AI reads current workspace context (local) and suggests edits.
3. User accepts/edits suggestions; changes saved.

Success: Users rate suggestions as helpful; measurable faster completion.

### 7) Document Upload & Processing
1. Upload doc → stored in Firebase Storage when signed in; otherwise local.
2. Generate preview/summary when possible; tag docs by category.
3. Reference docs in AI prompts for richer suggestions.

Success: Docs become useful inputs; no blocker if offline.

### 8) Public Sharing Flow
1. Toggle workspace public; configure profile fields.
2. Generate shareable link; optional submission to Buffalo gallery.
3. Gallery moderation (if enabled); add category and tags.

Success: Quality public profiles; discoverability drives growth loop.

### 9) Payments (Future)
1. Upgrade flow for Teacher/University license.
2. Stripe checkout or invoicing; license activation and seat management.
3. Group features unlock post-payment.

Success: Smooth self-serve upgrade; institutional path documented.

---

## Experience Principles
- Progressive disclosure: reveal complexity as users progress.
- Consistent navigation: same header; mobile-first; breadcrumbs for depth.
- Actionable empty states: examples, templates, and next-step CTAs.
- Error states with recovery: make fixes obvious and one-click if possible.

## Instrumentation Plan (Analytics)
- Activation: workspace_created, canvas_first_edit
- Engagement: interview_added, mvp_item_added, journal_entry_added
- Sharing: workspace_published, profile_viewed
- Groups: group_created, participant_joined, assignment_submitted
- Quality: ai_used, ai_feedback_rated

Define events in `src/services/analyticsService.ts` and gate by env flags.

## Acceptance Criteria (MVP+)
- Onboarding < 2 minutes to first meaningful action (canvas edit).
- ≥ 60% of new users complete first session checklist.
- Group leaders can create a group and view participant progress with no docs.
- Public profile publishable in < 5 minutes.

## Next Steps (Execution Hooks)
- Week 1–2: Unify navigation + onboarding checklist; add instrumentation.
- Week 3: Initialize Sentry; standardize analytics events; build dashboards.
- Week 4–6: Refactor large components; add a11y and integration tests.
