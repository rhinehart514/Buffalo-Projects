# Buffalo UI Component, Layout, and Page Log

Status: living redesign inventory
Last updated: 2026-05-18
Primary surfaces: `apps/web/app`, `apps/web/src/components/ui-next`, `/design-system`

## Purpose

This log is the working map for redesigning Buffalo Projects around a calm, dark, evidence-first Apple/ChatGPT-inspired interface system.

It tracks:

- primitives that should remain small and reusable
- product components that can encode Buffalo-specific workflows
- card and row layouts needed for evidence, logging, review, and sending
- page templates and routes that must be migrated
- IA/UX shifts that component work may force

The design-system route at `/design-system` is the visual command center. This document is the written command center.

## Product UX Spine

Buffalo is not a generic dashboard or portfolio builder. The interface should repeatedly support this loop:

```text
capture real work -> structure evidence -> diagnose trust gaps -> publish -> send -> learn from signals
```

Every reusable component should help answer at least one of these questions:

- What is the project object?
- What evidence makes it believable?
- What is missing or risky?
- What is private, public, verified, or unreviewed?
- What is the next trustworthy action?
- What can be sent to a real reviewer now?

## Current Primitive Layer

Canonical folder: `apps/web/src/components/ui-next`

### Interaction Primitives

| Primitive | Current Role | Needed Direction |
|---|---|---|
| `Button` | Ordinary actions and icon controls | Keep compact, native, predictable. Add only semantic variants that map to real actions. |
| `ActionButton` | High-intent public/onboarding CTA | Reserve for moments with real intent: start, publish, send, invite, vouch. |
| `VoiceInput` | Dark voice logging control | Make this the capture primitive for logging work, evidence notes, and feature ideas. Needs real integration later. |
| `Switch` | Binary settings | Use for visibility, notifications, privacy, and source sync preferences. |
| `Filter` / `FilterGroup` | Dense workspace filtering | Standardize for queues: needs action, verified, private, ready, blocked. |
| `DropdownMenu` | Menus and secondary actions | Use for overflow, sorting, visibility options, source actions. |
| `Dialog` | Confirmation only | Avoid as first thought. Use for destructive confirmation and permission-sensitive actions. |
| `Drawer` | Contextual side panels | Use for source detail, evidence inspection, reviewer notes, operator triage. |

### Content and Object Primitives

| Primitive | Current Role | Needed Direction |
|---|---|---|
| `Surface` | Broad shells, panels, composer containers | Keep as the layout material primitive. Avoid making every section a card. |
| `Card` | Bounded content object | Use when the boundary means one object: project, evidence, warning, coach note, log. Avoid generic card grids. |
| `Row` | Dense repeated content | Use for activity, action items, milestones, queues, opportunities. |
| `Badge`, `BadgeDot`, `BadgeButton`, `Dot` | State and metadata labels | Semantic variants only: `primary`, `secondary`, `success`, `warning`, `info`, `outline`, `destructive`. |
| `StatusPill` / `StatusDot` | System/workflow status | Use for live, building, archived, private, synced, disconnected. |
| `Chip` | Tags, skills, avatars | Use for lightweight classification, not trust state. |
| `IconGrid` | Capability/template selection | Use for project templates, source types, import methods, send goals. |
| `Section` | Section grouping | Keep restrained. Page sections should not become nested cards. |

### Form and Feedback Primitives

| Primitive | Current Role | Needed Direction |
|---|---|---|
| `Input` | Text input | Stable IDs fixed. Needs consistent helper/error/disabled examples in `/design-system`. |
| `Textarea` | Structured editing and summaries | Needs long-content and autosave examples. |
| `Composer` | Signature capture surface | Anchor primitive for `/app`, source import, coaching, search, and drafting. |
| `EmptyState` | Empty guidance | Must teach the next action using Buffalo-specific language. |
| `Skeleton` | Loading placeholders | Use instead of centered spinners. Needs page-level skeleton templates. |
| `Toaster` | Notifications | Use for save, publish, sync, vouch, and send feedback. Avoid noisy success spam. |

### Legacy or Transitional Pieces

| Primitive | Status | Direction |
|---|---|---|
| `GlassCard` | Transitional | Replace gradually with `Surface`, `Card`, and product-specific compositions. Glass should not be default polish. |
| `Gravity` | Special expressive element | Keep out of core product workflows unless it has a specific product job. |

## Card Layout System

The `Card` primitive should stay material-level. Product layouts should sit on top of it.

### Needed Card Layouts

| Layout | Job | Likely Component |
|---|---|---|
| Evidence Object Card | Show a repo, URL, screenshot, doc, vouch, or outcome with provenance and next action. | `EvidenceCard` |
| Trust Gap Card | Explain one missing proof item and the repair action. | `TrustGapCard` |
| Project Summary Card | Show project claim, readiness, evidence count, privacy, and open action. | `ProjectCard` |
| Coach Note Card | Quiet AI/person coaching, critique, or suggestion with accept/edit/dismiss. | `CoachNoteCard` |
| Voice Log Card | Show transcript, timer, source, and conversion actions after voice capture. | `VoiceLogCard` |
| Send Goal Card | One target audience or outcome with snippet, privacy warning, and send action. | `SendGoalCard` |
| Reviewer Question Card | A question raised by views, sends, mentors, or operators. | `ReviewerQuestionCard` |
| Operator Review Card | Dense queue item for maintainers to inspect trust gaps. | `OperatorReviewCard` |

### Card Rules

- A card must represent one object, one warning, one note, or one action.
- Do not use cards as default page sections.
- Avoid identical icon-heading-text card grids.
- Put the strongest evidence or decision in the middle, not a decorative stat.
- Every action card needs a clear next action and a fallback or dismissal path.
- Warning cards must name the exact risk: missing source, private vouch, weak claim, unverified outcome, unavailable artifact.
- Cards should support long titles, long URLs, empty evidence, loading, disabled, and mobile width.

## Product Components To Formalize

These should become reusable once they appear across at least two routes.

### Capture and Logging

| Component | Purpose | Routes |
|---|---|---|
| `ProjectComposer` | Drop raw work, repo, note, metric, screenshot, or question. | `/app`, `/app/projects/new` |
| `VoiceLogCapture` | Voice-first capture for messy work logs and feature ideas. | `/app`, future quick-log surfaces |
| `CaptureSuggestionQueue` | AI-created project suggestions with approve/edit/reject. | `/app` |
| `TranscriptToMilestone` | Turn voice/text capture into a milestone or evidence note. | `/app`, project detail |

### Evidence and Readiness

| Component | Purpose | Routes |
|---|---|---|
| `EvidenceRail` | Source, provenance, visibility, freshness, contribution to density. | project detail, public project |
| `EvidenceCard` | One inspectable evidence object. | project detail, public project, source detail |
| `ReadinessGate` | Audience-specific checklist replacing generic score emphasis. | `/app`, project detail, public project |
| `TrustGapCard` | One missing item plus repair action. | `/app`, project detail |
| `SourceHealthRow` | What a connected source contributes to evidence, not just connected/disconnected. | `/app/sources`, project detail |
| `VisibilityBadgeGroup` | Public, link-only, private, encrypted, owner-only context. | project detail, public pages |

### Sending and Signals

| Component | Purpose | Routes |
|---|---|---|
| `SendKit` | Strongest link, goal snippet, privacy warning, vouch ask, signal to watch. | project detail, `/app/use` |
| `SendGoalSelector` | Choose target: recruiter, mentor, professor, grant reviewer, collaborator. | project detail, `/app/use` |
| `SignalNextAction` | What to improve or send next based on views, clicks, vouches, ignored sends. | `/app/signals`, `/app` |
| `ReviewerQuestionList` | Questions reviewers are likely to ask or have actually asked. | project detail, operator |

### Public Trust

| Component | Purpose | Routes |
|---|---|---|
| `PublicProfileHeader` | Builder identity and role without generic profile fluff. | `/b/[handle]` |
| `FeaturedProjectProof` | Strongest project first, with evidence cues. | `/b/[handle]` |
| `PublicProjectHero` | Title, claim, readiness, visibility, strongest artifact. | `/b/[handle]/[project]` |
| `ProofTimeline` | Milestones and evidence in reviewer-value order. | public project |
| `VouchBlock` | Vouch request/display with trust and privacy context. | public project, `/vouch/[token]` |

### Operator and Admin

| Component | Purpose | Routes |
|---|---|---|
| `OperatorQueueTable` | Dense review list by trust gap, readiness, and last activity. | `/operator`, `/admin` |
| `BuilderDriftPanel` | Cohort/operator drift signals. | `/operator`, `/admin` |
| `EvidenceReviewDrawer` | Inspect source and approve/flag guidance. | `/operator` |
| `SupportActionRow` | Safe admin actions with audit trail. | `/admin` |

## Layout Templates Needed

### App Workspace Layout

Routes:

- `/app`
- `/app/projects`
- `/app/projects/[projectId]`
- `/app/projects/new`
- `/app/sources`
- `/app/use`
- `/app/signals`
- `/app/settings`

Needs:

- stable left or top navigation
- composer-first command area where relevant
- current project or focused empty state
- one next action, not equal-weight dashboard panels
- right rail only when it changes the next action
- mobile collapse without horizontal overflow

### Project Detail Layout

Routes:

- `/app/projects/[projectId]`
- `/b/[handle]/[project]`

Needs:

- project claim and visibility context
- strongest artifact above secondary metadata
- evidence rail or evidence stack
- readiness gate and trust gaps
- send kit
- vouch/provenance context
- private, unavailable, missing-evidence, loading, not-found states

### Public Reviewer Layout

Routes:

- `/b/[handle]`
- `/b/[handle]/[project]`
- `/example`
- `/example/community`

Needs:

- reviewer can understand who, what, why believe, and what to inspect in under 30 seconds
- owner controls hidden or clearly owner-only
- Buffalo brand path is subtle, not competing with student work
- no fake social proof or generic stats

### Capture and Onboarding Layout

Routes:

- `/join`
- `/signup`
- `/signin`
- `/app/projects/new`
- `/invite/[token]`

Needs:

- first successful moment: one project becomes credible and sendable
- progressive capture instead of long forms
- source import and manual fallback
- approval gates for AI-created content
- clear recovery for auth, invite, expired link, and source parsing failures

### Source and Signal Layout

Routes:

- `/app/sources`
- `/app/signals`

Needs:

- source health as contribution to project evidence
- signal next actions, not analytics theater
- linked project context
- disconnected, permission, rate-limit, stale, and empty states

### Operator Layout

Routes:

- `/operator`
- `/admin`

Needs:

- dense queue-first interface
- triage by trust gap and send readiness
- safe admin actions and audit context
- drill-in drawer instead of modal-first review

## Current Page Inventory

### Public Routes

| Route | Role | Redesign Need |
|---|---|---|
| `/` | Public landing/root | Align with proof-first product narrative or redirect cleanly to current home. |
| `/home` | Public home | Should explain the first successful moment, not generic platform value. |
| `/how-it-works` | Explanation | Show capture -> compile -> repair -> publish -> send. |
| `/b/[handle]` | Public profile | Strict reviewer trust surface. Featured project first. |
| `/b/[handle]/[project]` | Public project | Highest-trust proof packet. |
| `/b/[handle]/edit` | Public/profile edit bridge | Clarify owner-only editing and auth state. |
| `/example` | Demo proof | Should use real product components, not separate marketing composition. |
| `/example/community` | Community example | Needs representative proof density and no fake network signals. |
| `/cohorts` | Public cohort route | Should not compete with project workflow unless cohort proof is explicit. |
| `/opportunities` | Public opportunities | Keep secondary to project/send workflow. |
| `/opportunities/[id]` | Opportunity detail | Should connect back to project proof requirements. |
| `/invite/[token]` | Invite acceptance | Needs permission and next-action clarity. |
| `/vouch/[token]` | External vouch | Needs trust, privacy, expiry, already-submitted, success states. |
| `/design-system` | Redesign command center | Keep current and ahead of migration. |
| `/legal/privacy`, `/legal/terms` | Legal | Keep readable and plain. |

### Auth and Onboarding Routes

| Route | Role | Redesign Need |
|---|---|---|
| `/signin` | Returning auth | Calm, fast, redirect clarity. |
| `/signup` | New account | Project-first promise, not account-first friction. |
| `/join` | Guided intake | Strong candidate for composer/voice/source capture. |
| `/linkedin-complete` | Auth completion | Clear loading, error, retry, redirect states. |
| `/cli/login` | CLI auth | Keep utilitarian and trustworthy. |

### Authenticated App Routes

| Route | Role | Redesign Need |
|---|---|---|
| `/app` | Now surface | First migration priority. Composer, current project, one next action. |
| `/app/projects` | Project list | Use `ProjectCard`, readiness, evidence count, next action. |
| `/app/projects/new` | Project creation | Progressive capture and source import, not long-form overload. |
| `/app/projects/[projectId]` | Workspace/project detail | Project object, evidence, readiness, send kit, signals. |
| `/app/sources` | Source management | Source contribution and health, not integration list only. |
| `/app/use` | Sending/use cases | Send goals, snippets, privacy checks, vouch asks. |
| `/app/signals` | Learning loop | Signal next action, not analytics dashboard theater. |
| `/app/settings` | Profile/account settings | Dense, predictable, low-drama controls. |
| `/admin` | Admin | Operator-safe actions, audit context, queue density. |

### Operator Routes

| Route | Role | Redesign Need |
|---|---|---|
| `/operator` | Operator review | Queue-first trust-gap review, drill-in drawers, no generic dashboards. |

### System Routes

| Route | Role | Redesign Need |
|---|---|---|
| `/offline` | Offline fallback | Explain what can continue locally and what will sync later. |
| app error/loading/not-found routes | System feedback | Match evidence-workspace tone and recovery paths. |

## IA and UX Decisions This Log Implies

1. `/app` should become “Now”: capture, current project, next action.
2. Projects are the primary object. Cohorts, opportunities, analytics, and sources orbit projects.
3. Public pages are reviewer surfaces, not portfolio decoration.
4. Source management should be reframed as evidence contribution.
5. Signals should say what to do next, not just what happened.
6. Voice logging deserves a first-class place if it helps students capture real work faster.
7. Operator UX should prioritize trust gaps over activity volume.

## Suggested Migration Order

1. Finish primitive refinement in `/design-system`: `Card`, `Badge`, `Composer`, `VoiceInput`, `Surface`, `Row`.
2. Migrate `/app` first viewport.
3. Migrate `/app/projects` and project cards.
4. Migrate `/app/projects/[projectId]` around evidence, readiness, and send kit.
5. Migrate `/b/[handle]` and `/b/[handle]/[project]`.
6. Migrate `/app/sources`, `/app/use`, and `/app/signals`.
7. Migrate `/operator` and `/admin`.
8. Clean up transitional `GlassCard` and route-local styles.

## Acceptance Gates For New Reusable Components

A component is ready to become reusable only when:

- it appears in `/design-system`
- it has default, hover/focus, disabled, loading or empty where relevant
- it handles long text and mobile width
- it uses semantic tokens, not route-local hex values
- it names a Buffalo product job
- it has at least one real route target
- it does not introduce nested-card composition

## Open Questions

- Should voice logging appear directly inside the main `Composer`, or as a parallel control that creates log drafts?
- Should readiness be a visible score, a checklist, or both depending on audience?
- Which public proof page layout should be strictest: artifact-first, timeline-first, or claim-first?
- How much operator UX belongs inside `/admin` versus `/operator`?
- Should `/opportunities` remain public, or become a use-case layer tied to project proof?
