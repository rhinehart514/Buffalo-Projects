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

## Product-Native Grammar Direction

Buffalo Projects should stop chasing the Apple/OpenAI aesthetic as a surface style and instead build the grammar that creates that feeling.

Apple/OpenAI-like product feel comes from system discipline:

- fewer visual moves
- stronger object hierarchy
- calmer chrome
- more native interaction grammar
- a clear primary action
- real workflow states
- fewer decorative cards
- tighter component lineage

The target remains dark, calm, precise, native, and evidence-first. The path is not more polish on the current dashboard/card pattern. The path is to make every component serve the Buffalo loop:

```text
capture -> evidence -> gaps -> publish -> send -> signals
```

### Diagnosis

Buffalo already has a strong token foundation: dark canvas, elevated surfaces, restrained blue, semantic status colors, radius rules, compact typography, and Apple-like easing. The weak layer is the product-workspace grammar.

The current risk is:

```text
dark background + glass cards + blue glow + badges = AI SaaS
```

The intended system is:

```text
dark native shell + strong composer + quiet panels + object rows + precise state = proof workspace
```

Buffalo Projects is not a dashboard. Buffalo Projects is a proof workspace. Every screen must answer:

1. What work exists?
2. What evidence supports it?
3. What is missing or risky?
4. What is ready to send?
5. What should the user do next?

### Credibility Workflow Primitive Stack

The primitive focus is not UI components. It is credibility workflow primitives.

Most products build dashboard, CRM, productivity, or AI chat primitives. Buffalo should build proof, evidence, trust, reviewer, and sendability primitives. That changes the hierarchy of the whole system:

| Layer       | Primitive Type                                | Examples                                                                   |
| ----------- | --------------------------------------------- | -------------------------------------------------------------------------- |
| Trust       | readiness, visibility, verification, evidence | `ReadinessGate`, `VerificationState`, `FreshnessState`, `SendabilityState` |
| Workflow    | composer, review, repair, approval, send      | `ProjectComposer`, `SuggestionApproval`, `SendKit`, `CaptureQueue`         |
| Object      | project, evidence, source, signal, vouch      | `CoreObjectFrame`, `EvidenceRow`, `SourceHealthRow`, `SignalRow`           |
| Structural  | shell, drawer, rail, queue                    | `WorkspaceShell`, `WorkspaceRegion`, `InspectionDrawer`, `EvidenceRail`    |
| Interaction | button, input, dropdown                       | `Button`, `Input`, `Textarea`, menus, segmented controls                   |
| Visual      | badge, surface, divider                       | `Badge`, `StatusPill`, `Surface`, separators                               |

Visual primitives are deliberately last. They make trust states legible; they do not carry the strategy.

#### Core Object Identity

Every major object should expose a shared object frame:

- title
- owner or source
- timestamps
- visibility
- evidence count
- trust status
- strongest artifact
- primary action
- review state

This frame should apply to projects, evidence rows, send kits, review items, vouch objects, voice logs, and source signals. The rule remains: one bounded object only.

#### Shell And Workspace Behavior

The shell should behave like an OpenAI-style workspace, not a page collection:

- inspect without navigation loss
- keep composer, current object, context rail, and inspection drawer in one spatial system
- collapse mobile structurally, not by hiding the workflow
- make the right rail contextual: readiness, trust gaps, privacy, source health, next action
- prefer drawers for evidence, source, reviewer, and operator inspection

The default working shape is:

```text
WorkspaceShell
- Left navigation
- Central focus region
  - ProjectComposer
  - Dense operational rows
  - Current proof object
- Context rail
  - readiness
  - visibility
  - trust gaps
  - sendability
- InspectionDrawer
  - evidence/source/reviewer detail
```

### Strict Surface Hierarchy

The UI should stop treating everything like a card.

| UI Primitive | Use It For                                                                                                                       |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `Surface`    | Shells, workspace regions, page panels.                                                                                          |
| `Row`        | Repeated projects, evidence, sources, signals, review queues.                                                                    |
| `Card`       | One bounded object only: project, evidence object, warning, note, voice log, send goal, reviewer question, operator review item. |
| `Drawer`     | Inspection and review: evidence detail, source detail, proof risk, operator triage.                                              |
| `Composer`   | Capture and command: project notes, repo links, screenshots, voice logs, metrics, reviewer questions, send drafting.             |
| `Rail`       | Status, readiness, trust, privacy, and next-action context.                                                                      |
| `Dialog`     | Destructive or permission-sensitive actions only.                                                                                |

Replace this:

```text
Dashboard
- Card
- Card
- Card
- Card
- Card
```

With this:

```text
Workspace Shell
- Composer
- Project Rows / Evidence Rows
- Right Readiness Rail
- Drawer for inspection
```

### Surface As Spatial Operating System

The `Surface` primitive should become the architectural layer of Buffalo Projects. It is not a visual effect, a glass treatment, or another card variant. It is the spatial system that gives the product an Apple/OpenAI-like workspace feeling.

Most SaaS apps collapse three different ideas into one repeated card pattern:

```text
page
  -> section cards
    -> nested cards
      -> more cards
```

That creates visual soup, fake depth, weak hierarchy, and no operational clarity.

Buffalo should instead separate space like a native product:

```text
canvas
  -> shell
    -> workspace regions
      -> panels
        -> objects
```

This is the architectural difference between a decorated dashboard and a calm proof workspace.

#### Surface Stack

| Layer            | Purpose                                                                    | Token Direction                                                               | Use For                                                                                  |
| ---------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Canvas           | Infinite quiet background. Removes visual noise and creates calm contrast. | `bg-background`; almost black; textureless; no gradients.                     | App body, public page base, modal backdrops.                                             |
| Shell            | App container and operating frame. Creates product containment.            | `rounded-shell`, `border-glass-border`, `bg-surface`, restrained `shadow-xl`. | Authenticated app frame, public proof frame, operator frame.                             |
| Workspace Region | Persistent major zone. Gives users spatial memory.                         | Subtle separation, stable padding, minimal elevation.                         | Nav region, active project region, evidence rail, send workflow, operator queue.         |
| Panel            | Focused working context. Quieter than cards, used for tools and workflow.  | `bg-surface-elevated`, `rounded-panel`, soft border.                          | Project overview, trust gap inspection, evidence review, source health, signal analysis. |
| Card             | Bounded object only. Should almost disappear architecturally.              | `rounded-card`, object-specific state, no nested-card layout.                 | Project, evidence object, trust warning, send target, reviewer question, source item.    |

Panels are tools. Cards are objects.

If a page section becomes a card, Buffalo loses the Apple/OpenAI feeling immediately.

#### Canonical Spatial Architecture

```text
Canvas
└── Shell
    ├── Nav Region
    ├── Workspace Region
    │   ├── Page Header
    │   ├── Composer Surface
    │   ├── Dense Rows
    │   └── Project Panels
    └── Context Rail
        ├── Evidence
        ├── Trust Gaps
        └── Signals
```

The product should feel like a dark operational environment where projects live, evidence accumulates, trust gaps appear, reviewers inspect proof, and users move work toward “sendable.”

#### What `Surface` Should Control

Structural responsibilities:

- padding rhythm
- elevation level
- region separation
- radius hierarchy
- density
- responsive collapse

Behavioral responsibilities:

- hover lift
- selected state
- focus state
- drag targets
- loading state
- sticky behavior
- split-pane resizing

Visual responsibilities:

- border softness
- background opacity
- blur usage
- shadow depth
- contextual emphasis

#### Spatial Rules

- Use surface contrast before color contrast.
- Use elevation, opacity, border softness, and density shifts before gradients or glow.
- Outer shells should be larger, rounder, and slightly lifted.
- Inner working areas should be flatter, denser, and quieter.
- Navigation, context, inspection, and action zones should remain spatially predictable.
- The shell creates containment; regions create memory; panels create workflow; cards represent objects.
- Do not use `Surface` as a prettier `Card`.

The design direction should borrow the discipline of Apple desktop software, OpenAI workspace shells, Linear spatial clarity, Notion persistent regions, and Cursor focused panes, but ground it in Buffalo-specific evidence, trust, and operational review.

North star:

```text
Buffalo Projects is a native environment for shaping work into proof, not a website with components.
```

### Composer As Product Center

The `Composer` should become the center of gravity, not just a nice primitive.

Primary product component:

```text
ProjectComposer
```

It should accept:

- raw project notes
- repository links
- screenshots
- voice logs
- metrics
- evidence
- reviewer questions
- “what should I send?” prompts

Target UX shape:

```text
Top: What are you trying to prove?
Input: Paste repo, note, screenshot, metric, or update
Actions: Add evidence / Log voice / Find gaps / Draft send
Below: Suggested next actions
```

This creates a ChatGPT-like center: one intelligent input surface that drives the workspace.

### Project Detail As Proof Workspace

Project detail should become the main product surface.

Recommended layout:

```text
┌─────────────────────────────────────────────────────────────┐
│ Project Claim + Visibility + Primary Send Action             │
├───────────────────────────────┬─────────────────────────────┤
│ Proof Timeline                │ Readiness Rail              │
│ - strongest artifact          │ - ready / not ready          │
│ - milestones                  │ - missing evidence           │
│ - evidence rows               │ - privacy risks              │
│ - reviewer questions          │ - send kit                   │
│                               │ - next action                │
└───────────────────────────────┴─────────────────────────────┘
```

This layout should replace equal-weight dashboard panels with a clear hierarchy:

- project claim
- strongest artifact
- proof timeline
- evidence rows
- readiness rail
- trust gaps
- privacy context
- send kit
- next action

### Readiness Over Dashboard Metrics

Do not lead with analytics. Lead with proof quality.

Avoid:

```text
12 projects
84% completion
320 signals
4.8 credibility score
```

Prefer:

```text
Ready to send
Missing source
Private artifact
Weak evidence
Needs reviewer context
```

Semantic state mapping:

- `success`: verified, ready, complete
- `warning`: missing evidence, weak source, private risk
- `destructive`: failed, blocked, unsafe
- `info` / `primary`: selected, contextual, send path

Use these components before inventing new dashboard components:

- `ReadinessGate`
- `TrustGapCard`
- `VisibilityBadgeGroup`
- `SourceHealthRow`
- `SendKit`
- `SignalNextAction`

### App Shell Rules

The app shell should be quiet, stable, and native.

```text
Left nav: thin, calm, persistent
Top area: current object + one primary action
Main area: object/workspace
Right rail: only when it changes the next action
Drawers: inspection, not permanent clutter
```

Prefer navigation language like:

- Projects
- Capture
- Sources
- Signals
- Settings

Avoid generic SaaS language where possible:

- Dashboard
- Analytics
- Reports
- Overview
- Insights

### Visual Enforcement

Do not redesign the token system. Enforce it harder.

Keep using:

- `bg-background`
- `bg-surface-elevated`
- `border-glass-border`
- `text-foreground`
- `text-foreground-secondary`
- `rounded-card`
- `rounded-panel`
- `rounded-shell`

Reduce:

- blue glow
- glass everywhere
- nested cards
- decorative gradients
- oversized headings inside product UI
- fake “AI app” visual noise

Blue should be reserved for focus, active navigation, send path, and primary action. Glass should be reserved for overlays, composer shells, navigation/dock surfaces, and popovers.

### Replacement Map

| Weak Pattern          | Replace With                                                            |
| --------------------- | ----------------------------------------------------------------------- |
| Feature card grid     | `Row` list or `Surface` section.                                        |
| Dashboard stats       | `ReadinessGate`.                                                        |
| Generic project cards | `ProjectRow`, with `ProjectCard` only for featured/bounded objects.     |
| Decorative badges     | Semantic status badges.                                                 |
| Modal inspection      | `Drawer`.                                                               |
| Centered spinner      | `Skeleton`.                                                             |
| Empty generic page    | Buffalo-specific `EmptyState` with one next action.                     |
| Analytics panels      | `SignalNextAction`.                                                     |
| “Learn more” CTA      | Exact action: `Add evidence`, `Draft send`, `Fix gap`, `Publish proof`. |

### Reusable Templates To Build

| Template            | Purpose                             | Shape                                                                                         |
| ------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------- |
| App Home            | Command center.                     | Composer, recent project rows, needs-attention rail, ready-to-send section.                   |
| Project Detail      | Proof construction.                 | Project claim, strongest artifact, proof timeline, evidence drawer, readiness rail, send kit. |
| Sources             | Evidence health.                    | Source rows, contribution to credibility, freshness, visibility, repair action.               |
| Signals             | Next action, not analytics theater. | Who viewed/reacted/asked, what changed, what to improve, what to send next.                   |
| Public Project Page | Reviewer trust in under 30 seconds. | Who made this, what is the claim, why believe it, what evidence exists, what to inspect.      |

### Ship Sequence

#### PR 1: Surface Grammar Cleanup

Goal: stop the SaaS-card feel.

- Standardize `Surface`, `Row`, `Rail`, `Drawer`, and `Card` usage.
- Audit every page:
  - page section -> `Surface`
  - repeated item -> `Row`
  - inspectable object -> `Drawer`
  - bounded object -> `Card`

Success metric: no route feels like a random grid of cards.

#### PR 2: Composer-First Home

Goal: give the product a ChatGPT-like center.

- Build `ProjectComposer`.
- Add capture modes:
  - note
  - repo
  - screenshot
  - voice
  - metric
  - question
- Add suggested next actions:
  - `Add evidence`
  - `Find trust gaps`
  - `Draft send`
  - `Publish project`

Success metric: user knows immediately how to turn messy work into proof.

#### PR 3: Project Proof Workspace

Goal: make project detail the core workspace.

- Build:
  - `ProjectClaimHeader`
  - `ProofTimeline`
  - `EvidenceRail`
  - `ReadinessGate`
  - `TrustGapCard`
  - `SendKit`
- Move evidence inspection into drawers.
- Add empty, loading, private, unavailable, and missing-evidence states.

Success metric: every project clearly answers what it is, why to believe it, what is missing, and whether it can be sent.

#### PR 4: Public Reviewer Page

Goal: make the public page feel credible, not portfolio-like.

- Build:
  - `PublicProjectHero`
  - `FeaturedProjectProof`
  - `ProofTimeline`
  - `VouchBlock`
  - `VisibilityContext`
- Hide owner controls.
- Keep reviewer path short.

Success metric: reviewer understands the project in under 30 seconds.

#### PR 5: Motion And Polish Pass

Goal: Apple-like restraint.

Use motion only for:

- hover
- press
- selection
- submit
- loading
- voice listening
- drawer open/close
- state transition

Success metric: motion clarifies state and never becomes decoration.

### Redesign Todo List

Use this as the working checklist for the Buffalo Projects UI/UX redesign. Keep implementation PRs small enough that each one can be reviewed visually in `/design-system` and then on the affected route.

#### Foundation And Audit

- [x] Audit `/design-system` for card-heavy examples and mark which examples should become rows, rails, panels, or drawers.
- [x] Audit `/app`, `/app/projects`, `/app/projects/[projectId]`, `/app/sources`, `/app/signals`, `/app/use`, and `/app/settings` for generic section cards.
- [x] Create a simple route-by-route replacement table: section card -> `Surface`, repeated card -> `Row`, object card -> `Card`, inspectable detail -> `Drawer`, status column -> `Rail`.
- [x] Identify route-local glass, glow, gradient, shadow, and radius styles that should move back to semantic tokens.
- [x] Identify decorative badges and decide whether they map to real state or should become plain metadata text.
- [x] Confirm `Surface`, `Row`, `Card`, `Drawer`, `Rail`, `Composer`, `Badge`, `StatusPill`, `Skeleton`, and `EmptyState` are represented in `/design-system` with long text and mobile examples.

#### Route Replacement Table

Use this table while migrating routes. It is the bridge from the primitive system to page work.

| Route                       | Section cards become                                  | Repeated cards become                             | Bounded objects stay/become                                               | Inspectable detail becomes                    | Status column becomes           |
| --------------------------- | ----------------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------- |
| `/app`                      | `Surface`, `WorkspaceRegion`, `ProjectComposer` shell | `SignalNextAction`, `ActionItemRow`, `ProjectRow` | Current project object, trust gap, send goal                              | `InspectionDrawer` for evidence/source repair | `Rail` or `ReadinessGate`       |
| `/app/projects`             | `Surface` list shell                                  | `ProjectRow`                                      | Featured `ProjectCard` only when one project is intentionally highlighted | Project/evidence drawer                       | Readiness filter rail           |
| `/app/projects/[projectId]` | `WorkspaceShell`, `WorkspaceRegion`                   | `EvidenceRow`, `SourceHealthRow`, timeline rows   | `ProjectClaimHeader`, `TrustGapCard`, `SendKit`                           | `InspectionDrawer` / `EvidenceReviewDrawer`   | `EvidenceRail`, `ReadinessGate` |
| `/app/sources`              | `Surface` source workspace                            | `SourceHealthRow`                                 | One source object only when inspecting                                    | Source repair drawer                          | Source health rail              |
| `/app/signals`              | `Surface` signal workspace                            | `SignalNextAction`                                | Reviewer question or send result card                                     | Signal detail drawer                          | Signal state filters            |
| `/app/use`                  | `Surface` send workspace                              | Send-goal rows                                    | `SendKit`, vouch ask, privacy warning                                     | Send/privacy drawer                           | Send readiness rail             |
| `/app/settings`             | Dense `Surface` settings groups                       | Setting rows                                      | Account/security warning cards only                                       | Permission-sensitive `Dialog`/drawer          | Privacy/status rail when needed |

#### Route Audit Findings

This inventory is based on current route source, not memory. It identifies where route migration should focus without treating every token-level class as a bug.

| Route                       | Current pattern found                                                                                                                                                                                                                                                                                        | Risk to Apple/OpenAI feel                                                                                                             | Replacement target                                                                                                                                 |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/app`                      | First viewport now uses `ProjectComposer`; `ScoreCard` renders as `ReadinessGate`; current proof, proof queue, recent updates, and signal tiles have been flattened toward rows/cells instead of nested panel cards.                                                                                            | The first screen is mostly aligned; remaining risk is authenticated visual verification and any future score/dashboard drift.         | Keep `ProjectComposer`; keep readiness/trust-gap language ahead of generic stats; verify authenticated desktop/mobile rendering.                    |
| `/app/projects`             | Default route and loading state now use `ProjectRow`/row-like skeletons with proof-work filters for ready, needs evidence, private risk, recent, and draft.                                                                                                                                                  | Mostly aligned; remaining risk is visual verification across desktop/mobile and future optional featured-object usage.                | Keep `ProjectRow` as the default list, verify no mobile overflow, and use `ProjectCard` only for one intentionally featured bounded object.        |
| `/app/projects/new`         | Project creation still has multiple capture paths, but template and goal selection now use segmented divided controls, and the generated project preview keeps proof claim, density lens, and send goal as divided rows inside one preview object instead of nested mini-surfaces.                             | Mostly aligned; remaining risk is authenticated desktop/mobile visual verification and deeper import/manual form flow states.         | Continue verifying the manual/import form flow on mobile and reserve panels for real capture/workflow regions.                                      |
| `/app/projects/[projectId]` | First project-detail viewport uses `ProjectClaimHeader` and `EvidenceRail`; Project uses `ProofTimeline` + `EvidenceReviewDrawer`; Improve uses `ReadinessGate` + `TrustGapCard`; Use uses `SendKit`; loading, unavailable, private/missing evidence, and not-found states now use proof-workspace surfaces. | Core proof-workspace grammar is present; remaining risk is settings/local details and desktop/mobile visual verification.             | Verify desktop/mobile rendering and continue reducing local details/glass in secondary sections.                                                   |
| `/app/sources`              | Current standalone route redirects to `/app/settings`, while source contribution patterns exist in reusable components and settings/source screens.                                                                                                                                                         | The source-health grammar exists, but the route is intentionally not a dedicated source workspace in the current IA.                  | Keep `/app/sources` folded into settings until source repair becomes a frequent primary workflow; use `SourceHealthRow` if the route is reopened. |
| `/app/signals`              | Standalone route now renders a signal-next-action workspace using `SignalNextAction` rows, response events, campaigns, completed vouches, and proof suggestions.                                                                                                                                             | Source-level route grammar is aligned; remaining risk is authenticated desktop/mobile visual verification and future detail drawers.  | Keep signal rows as the first route grammar; charts/counts remain only as supporting context for send or repair decisions.                         |
| `/app/use`                  | Current standalone route redirects to `/app`, while `SendKit` exists in project detail and reusable use-proof panels.                                                                                                                                                                                        | The send grammar exists, but the current IA keeps send/use inside the composer/home and project proof workspace.                      | Keep `/app/use` folded into home/project detail until send workflows need their own persistent workspace; use `SendKit` if the route is reopened.  |
| `/app/settings`             | `SectionCard` still defines the major settings regions, but account, source, profile skills, privacy access, notification toggles, visibility radios, vouch-policy radios, track radios, and danger actions now use dense `SettingsRow`/background states instead of inner `Surface` panels or glassy control blocks. | Mostly aligned; remaining risk is authenticated desktop/mobile verification and intentional material layers such as inputs, nav, avatar, and dialog. | Keep major regions as panels, repeated controls as rows, and reserve glass/material only for input, nav, avatar, and overlay affordances. |
| `/b/[handle]`               | Public profile now renders `FeaturedProjectProof` before identity/profile decoration when a visible project exists.                                                                                                                                                                                          | Mostly aligned; remaining risk is owner-only controls and browser verification on desktop/mobile.                                     | Verify owner-only controls are hidden or clearly marked, then visually check public profiles at mobile and desktop widths.                         |
| `/b/[handle]/[project]`     | Public project page now opens with `PublicProjectHero`, strongest artifact/inspection path, reviewer stats, and public `ProofTimeline`; decorative opening glow was removed.                                                                                                                                 | Mostly aligned; remaining risk is legacy supporting sections below the proof hero and missing desktop/mobile verification.            | Keep `PublicProjectHero` and reviewer-order `ProofTimeline` as the first 30-second path; migrate remaining supporting sections as needed.          |
| `/operator`                 | Operator route now leads with a trust-gap queue using `OperatorQueueTable`; row inspection opens `EvidenceReviewDrawer`, and the old builder-card list/ambient glow were removed.                                                                                                                            | Mostly aligned; remaining risk is desktop/mobile visual verification and future admin parity.                                         | Keep the queue table as the primary surface, use the drawer for review actions, and move privileged admin decisions to auditable dense rows.       |
| `/admin`                    | Users tab now uses denser background surfaces, application review rows with explicit audit context, and destructive actions remain routed through `ConfirmDialog`.                                                                                                                                           | Mostly aligned; remaining risk is broader tab-by-tab visual verification and remaining cohort/access panels with older local styling. | Keep privileged actions auditable, keep destructive work confirmation-bound, and continue migrating secondary tabs away from decorative glass.     |

#### Route-Local Visual Style Inventory

| Style pattern                                                                                        | Where it appears                                                                        | Decision                                                                                                                            |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `bg-glass-fill`, `bg-glass-fill-elevated`, `bg-surface-elevated` on ordinary repeated route sections | Settings, sources, projects, signals, project workspace.                                | Keep when used by `Surface`, shell, drawer, nav, composer, or overlays; otherwise migrate to semantic primitives during route work. |
| `shadow-2xl`, large shadows, and floating shells                                                     | Public project, project workspace floating controls, dialogs, operator/showcase shells. | Reserve for shell/drawer/dialog emphasis; remove from ordinary page sections.                                                       |
| Dashed glass panels for empty/import states                                                          | Sources and project creation.                                                           | Keep only for true drop/import targets; use `EmptyState` or rows elsewhere.                                                         |
| Local rounded pill metadata                                                                          | Settings, sources, signals, project detail.                                             | Convert to `Badge` only when it is real state; otherwise plain metadata text.                                                       |
| Local trend/score badges                                                                             | Signals, `/app` score areas, project readiness areas.                                   | Replace with readiness, trust-gap, signal-next-action, or source-health language.                                                   |
| Bright blue/primary emphasis                                                                         | Tabs, selected segments, send/action controls.                                          | Keep for active selection, focus, send path, and primary action only.                                                               |
| Nested card-like regions                                                                             | Project detail, sources, settings, public project.                                      | Collapse to `Surface` regions plus rows/drawers; keep `Card` only for one bounded object.                                           |

#### Surface Grammar

- [x] Add a `WorkspaceShell` primitive for nav, central focus region, contextual rail, and mobile collapse.
- [x] Add a `WorkspaceRegion` primitive for composer-led project, queue, source, send, and signal workspaces.
- [x] Add an `InspectionDrawer` primitive for evidence, source, trust-gap, reviewer-note, and operator inspection without navigation loss.
- [x] Add or formalize a `Rail` primitive/pattern for readiness, privacy, trust gaps, and next actions.
- [x] Define `CoreObjectFrame` for identity, trust state, provenance, readiness, visibility, sendability, and review state.
- [x] Create a `ProjectRow` pattern for dense project lists.
- [x] Create an `EvidenceRow` pattern for repeated evidence objects.
- [x] Create a `SourceHealthRow` pattern for sources as evidence contributors.
- [x] Create a `SignalNextAction` pattern for signal-driven next steps.
- [x] Restrict `Card` examples to bounded objects only: project, evidence, warning, note, voice log, send goal, reviewer question, operator review.
- [x] Replace generic feature-card examples in `/design-system` with workspace compositions.

#### Composer-First Home

- [x] Define `ProjectComposer` API: accepted input types, slots, actions, loading state, disabled state, and approval flow.
- [x] Add composer modes: note, repo, screenshot, voice, metric, question.
- [x] Add suggested actions: `Add evidence`, `Find trust gaps`, `Draft send`, `Publish project`.
- [x] Build empty state for first-time users around “What are you trying to prove?”
- [x] Migrate `/app` first viewport to composer + current project context + one next action.
- [x] Replace dashboard-like stats on `/app` with readiness and trust-gap language.

#### Project Proof Workspace

- [x] Define `ProjectClaimHeader`: claim, visibility, readiness state, primary send action.
- [x] Define `ProofTimeline`: strongest artifact, milestones, evidence rows, reviewer questions.
- [x] Define `EvidenceRail`: evidence count, verified/private/missing state, source freshness.
- [x] Define `ReadinessGate`: ready/not ready, missing proof, privacy risks, next action.
- [x] Define `TrustGapCard`: exact gap, why it matters, repair action, dismissal path.
- [x] Define `SendKit`: target audience, strongest link, snippet, privacy warning, send/vouch action.
- [x] Move evidence inspection into `Drawer`.
- [x] Add loading, empty, private, unavailable artifact, missing evidence, and not-found states.
- [x] Migrate `/app/projects/[projectId]` to the proof workspace layout.

#### Project Lists And Sources

- [x] Migrate `/app/projects` from generic project cards to `ProjectRow` plus optional featured `ProjectCard`.
- [x] Add filters for ready, needs evidence, private risk, recently updated, and draft.
- [x] Migrate `/app/sources` from redirect/settings behavior to a standalone source contribution workspace, or explicitly document the IA decision to keep sources inside settings.
- [x] Add source states: connected, disconnected, stale, permission issue, rate-limited, contributes evidence, no usable evidence.
- [x] Ensure every source row has a repair or inspect action.

#### Signals And Sending

- [x] Migrate `/app/use` from redirect/current-home behavior to a standalone send workspace, or explicitly document the IA decision to keep send/use inside home and project detail.
- [x] Migrate `/app/signals` from redirect/current-home behavior to a standalone next-action workspace.
- [x] Define signal states: viewed, ignored, clicked, vouched, asked question, stale, improved after send.
- [x] Ensure every signal path answers what changed and what to do next.
- [x] Avoid leading with generic charts unless they directly support a send or repair decision.

#### Public Reviewer Surfaces

- [x] Define `PublicProjectHero`: maker, claim, visibility, strongest artifact, primary inspection path.
- [x] Define `FeaturedProjectProof` for `/b/[handle]`.
- [x] Define public `ProofTimeline` in reviewer-value order.
- [x] Define `VouchBlock` states: request, submitted, private, expired, invalid, success.
- [x] Migrate `/b/[handle]` so the strongest project proof is visible before profile decoration.
- [x] Migrate `/b/[handle]/[project]` so a reviewer can understand who, what, why believe, and what to inspect in under 30 seconds.
- [x] Hide or clearly mark owner-only controls on public pages.

#### Operator And Admin

- [x] Define `OperatorQueueTable` around trust gap, readiness, last activity, and risk.
- [x] Define `EvidenceReviewDrawer` for source and proof inspection.
- [x] Define `SupportActionRow` with audit context.
- [x] Migrate `/operator` to queue-first trust-gap review.
- [x] Review `/admin` for safe action hierarchy, audit trail, and dense row-based layout.

#### Visual Restraint Pass

- [x] Remove or reduce decorative blue glow where it is not focus, active nav, send path, or primary action.
- [x] Remove glass from ordinary page sections.
- [ ] Remove nested cards.
- [x] Replace oversized headings inside product surfaces with compact hierarchy.
- [x] Replace generic “Learn more” actions with exact Buffalo actions.
- [x] Verify motion only supports hover, press, selection, submit, loading, voice listening, drawer open/close, or state transition.

#### Verification Gates

- [ ] Every changed route has a desktop and mobile visual check.
- [x] Every new reusable component appears in `/design-system`.
- [x] Every reusable component handles long titles, long URLs, empty state, loading state, disabled state, and mobile width where relevant.
- [ ] No route has horizontal overflow on mobile.
- [ ] No route relies on decorative cards to explain hierarchy.
- [ ] Every route has one obvious next trustworthy action.

### Primitive Completion Gates

This section defines what must be true before the UI primitive redesign system can be considered complete. It is intentionally stricter than “the component exists.” A primitive is complete only when it is reusable, represented in the showcase, and has a known product job.

#### Component Coverage Matrix

| Primitive                     | Product job                                                                                   | Required showcase evidence                                                          | Required state evidence                                                         |
| ----------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `Surface`                     | Architectural material for shells, regions, and panels.                                       | Used for page foundations, panels, and non-card layout regions.                     | Solid, raised, panel, ghost or equivalent low/no-chrome examples.               |
| `WorkspaceShell`              | Spatial operating layer with nav, workspace, and contextual rail.                             | Full workspace composition visible in `/design-system`.                             | Desktop three-region layout and mobile collapse/no overflow.                    |
| `WorkspaceRegion`             | Focused working area for composer, queues, sources, sends, signals.                           | Used inside `WorkspaceShell`, not as a decorative card.                             | Header, composer slot, dense content, long text.                                |
| `InspectionDrawer` / `Drawer` | Inspect source, evidence, trust gaps, reviewer notes without navigation loss.                 | Interactive drawer example opened from an evidence row.                             | Open/closed, title, description, actions, mobile-safe content.                  |
| `Rail`                        | Persistent status/readiness/privacy/next-action context.                                      | Readiness or evidence rail shown next to a workspace.                               | Verified, missing, private, warning, next action.                               |
| `Card`                        | One bounded object, warning, note, voice log, send goal, reviewer question, or operator item. | Card examples are object cards only, not page sections.                             | Long title, exact warning, action/dismissal where relevant.                     |
| `Row`                         | Dense repeated projects, evidence, sources, signals, queues.                                  | `ProjectRow`, `EvidenceRow`, `SourceHealthRow`, `SignalNextAction` shown in a list. | Ready, missing source, private, signal next action.                             |
| `CoreObjectFrame`             | Shared object identity: provenance, readiness, visibility, strongest artifact.                | Used in evidence/project object examples.                                           | Owner/source/timestamp/visibility/evidence count/strongest artifact.            |
| `Badge` / `StatusPill`        | Real state labels, not decoration.                                                            | Semantic state group visible in atoms section.                                      | Verified, missing evidence, private, selected, blocked, live/building/archived. |
| `Composer`                    | Low-level command/capture text surface.                                                       | Present through `ProjectComposer` and workspace examples.                           | Submit, disabled/loading, attachment control, long placeholder.                 |
| `ProjectComposer`             | Product center for raw work, repo, screenshot, voice, metric, question.                       | First-time prompt visible: “What are you trying to prove?”                          | Six modes, four suggested actions, approval state, loading/disabled stories.    |
| `VoiceInput`                  | Dark capture for work logs, evidence notes, feature ideas.                                    | Voice logging preview visible in `/design-system`.                                  | Idle/listening/timer visual behavior; future route integration still open.      |
| `ReadinessGate`               | Replace dashboard stats with proof quality and next repair.                                   | Project-readiness gate visible in `/design-system`.                                 | Ready/not-ready/blocked model, missing proof, privacy risk, next action.        |
| `TrustGapCard`                | Explain one missing proof item and repair path.                                               | Trust-gap card visible with exact gap and reviewer impact.                          | Severity, repair action, dismissal path.                                        |
| `SendKit`                     | Strongest link, snippet, privacy warning, vouch ask, signal to watch.                         | Send kit visible in project workflow preview.                                       | Target audience, primary/secondary send actions, privacy warning.               |
| `ProjectClaimHeader`          | Project detail hero: claim, visibility, readiness, send action.                               | Project proof workspace preview visible.                                            | Public/link-only/private visibility and readiness states.                       |
| `ProofTimeline`               | Strongest artifact, milestones, evidence rows, reviewer questions.                            | Timeline visible in project proof workspace preview.                                | Artifact, milestones, evidence, answered/open questions.                        |
| `EvidenceRail`                | Evidence count, source freshness, verified/private/missing states.                            | Evidence rail visible next to project detail.                                       | Verified/private/missing/weak counts and repair/review action.                  |
| `EmptyState`                  | Buffalo-specific next action when no work/evidence exists.                                    | Empty evidence example visible.                                                     | Title, description, icon, action.                                               |
| `Skeleton`                    | Loading placeholders instead of centered spinners.                                            | Loading state examples visible.                                                     | Row and panel skeletons.                                                        |

#### Reusable Edge-State Coverage

This gate is closed for the primitive system, not for every product route. Route-specific visual QA remains open below.

| Edge case                    | Current evidence                                                                                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Long titles                  | `/design-system` stress bench renders long `ProjectRow`, `Card`, `EvidenceRow`, `SourceHealthRow`, and `SignalNextAction` text inside narrow containers.         |
| Long URLs                    | `/design-system` stress bench renders a long public proof URL and the active Playwright validation asserts the long URL text is present.                         |
| Empty state                  | `EmptyState` appears in the full surfaces and stress bench with Buffalo-specific next actions.                                                                    |
| Loading state                | `Skeleton` row and panel examples appear in `StateGallery` and the stress bench.                                                                                  |
| Disabled state               | Buttons, disabled bounded `Card`, and disabled `ProjectComposer` appear in `/design-system`; active validation asserts disabled composer copy is present.        |
| Mobile width / no overflow   | Active design-system Playwright validation checks desktop `1440x1100` and mobile `390x1000` no-overflow behavior.                                                |
| Interactive drawer state     | Active design-system Playwright validation opens the evidence inspection drawer and verifies the `inspection-drawer` slot.                                        |
| Semantic states              | Badges, rows, readiness, evidence rail, trust gap, send kit, public proof, vouch, operator queue, and support action primitives are represented in the showcase. |

#### Route Migration Acceptance Matrix

| Route                       | Required grammar                                                                                       | Must answer                                                              | Verification evidence                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `/app`                      | `ProjectComposer`, current project object, readiness/trust-gap next action.                            | What should I capture, what project matters now, what should I do next?  | Desktop/mobile browser check, no generic dashboard stat lead, one primary next action.                    |
| `/app/projects`             | `ProjectRow` list plus optional bounded featured object card.                                          | Which projects are ready, missing evidence, private risk, or draft?      | Dense list rendering, filters, no generic project-card grid as default.                                   |
| `/app/projects/[projectId]` | `ProjectClaimHeader`, `ProofTimeline`, `EvidenceRail`, `ReadinessGate`, `SendKit`, `InspectionDrawer`. | What is the claim, why believe it, what is missing, can I send it?       | Desktop/mobile browser check, drawer evidence inspection, loading/empty/private/missing/not-found states. |
| `/app/sources`              | `SourceHealthRow`, repair actions, contribution-to-proof language.                                     | Which sources contribute evidence, which need repair?                    | Connected/disconnected/stale/permission/rate-limit/no-usable-evidence states.                             |
| `/app/use`                  | `SendKit`, send goals, privacy checks, vouch asks.                                                     | Who am I sending to, what proof goes out, what risk remains?             | Target audience flow, snippet, privacy warning, send/vouch action.                                        |
| `/app/signals`              | `SignalNextAction` rows, not analytics-first panels.                                                   | What changed after sending, what should improve next?                    | Viewed/ignored/clicked/vouched/asked/stale/improved states.                                               |
| `/app/settings`             | Dense settings surfaces with native controls.                                                          | What can I change safely and what affects public proof?                  | Predictable controls, privacy/source/profile clarity, no decorative cards.                                |
| `/b/[handle]`               | Public identity plus `FeaturedProjectProof`.                                                           | Who is this builder and what proof should I inspect first?               | Strongest project visible before profile decoration; owner controls hidden.                               |
| `/b/[handle]/[project]`     | Public `ProjectClaimHeader`, reviewer-order `ProofTimeline`, visibility context, vouch block.          | Who made this, what is the claim, why believe it, what should I inspect? | Reviewer can understand in under 30 seconds on desktop/mobile.                                            |
| `/operator`                 | `OperatorQueueTable`, evidence/trust review drawer.                                                    | Which proof gaps need operator review first?                             | Queue-first layout, drill-in drawer, safe actions.                                                        |
| `/admin`                    | Dense rows, safe action hierarchy, audit context.                                                      | What action is safe, what is risky, what is recorded?                    | Audit context visible for privileged actions.                                                             |

#### Route Verification Ledger

This ledger is the working proof list for the remaining route-level gates. `Source aligned` means the route is using the intended grammar in code. `Browser verified` means current desktop and mobile rendering has been checked, including no horizontal overflow. `Needs action` names the next concrete step before the global route gates can close.

| Route                       | Source aligned | Browser verified | Obvious trustworthy action                              | Needs action                                                                                                      |
| --------------------------- | -------------- | ---------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `/design-system`            | Yes            | Yes              | Inspect and compare primitives.                         | Keep as the command center for all primitive changes.                                                             |
| `/example/community`        | Yes            | Yes              | Inspect proof.                                          | Keep public-proof spot checks running after public route changes.                                                 |
| `/b/[handle]`               | Partial        | Partial          | Inspect featured proof when visible.                    | Add current desktop/mobile browser evidence for the real profile route and verify owner-only controls stay clear. |
| `/b/[handle]/[project]`     | Yes            | Partial          | Inspect proof / open live artifact.                     | Promote the focused `/example/community` evidence into full public-project route coverage when auth/data allows.  |
| `/app`                      | Partial        | Auth guard only  | Capture work in the project composer.                   | Authenticated desktop/mobile pass; reduce remaining score-card gravity in secondary panels.                       |
| `/app/projects`             | Yes            | Auth guard only  | Open the project that needs evidence or is ready.        | Authenticated desktop/mobile pass; verify row filters and long project names.                                     |
| `/app/projects/new`         | Partial        | Not current      | Create/import a project.                                | Audit nested capture panels and verify mobile form flow without horizontal overflow.                              |
| `/app/projects/[projectId]` | Yes            | Not current      | Add evidence, fix a gap, or draft send.                 | Authenticated desktop/mobile pass with drawer interaction, private/missing evidence, and send-kit states.         |
| `/app/settings`             | Partial        | Not current      | Save profile/privacy/source settings safely.            | Continue dense-settings cleanup; verify controls, source rows, and permission dialogs on desktop/mobile.          |
| `/app/signals`              | Yes            | Auth guard only  | Improve the next send from a signal row.                | Authenticated desktop/mobile pass; add detail drawer coverage when signal inspection becomes interactive.         |
| `/app/sources`              | IA deferred    | Auth guard only  | Repair source from settings.                            | Keep redirect documented until source repair becomes a standalone primary workflow.                               |
| `/app/use`                  | IA deferred    | Auth guard only  | Draft/send from home or project detail.                 | Keep redirect documented until send work needs a persistent workspace region.                                     |
| `/operator`                 | Yes            | Not current      | Inspect the highest-risk review item.                   | Operator desktop/mobile pass with evidence drawer and safe action states.                                         |
| `/admin`                    | Partial        | Not current      | Perform auditable support action through confirmation.  | Tab-by-tab visual pass, especially cohort/access panels and remaining local styling.                              |

#### Visual Restraint Audit

Run this audit before considering any route migration complete.

- Decorative blue/glow appears only for focus, active nav, send path, or primary action.
- Glass appears only on shell, composer, nav/dock, overlays, drawers, or intentional material layers.
- Page sections use `Surface` or unframed layout; repeated objects use `Row`; bounded objects use `Card`.
- No card is nested inside another card unless the inner card is a truly bounded object with its own identity.
- Badges map to real state: verified, missing evidence, private, risky, ready, blocked, selected, live, building, archived.
- Headings inside product surfaces stay compact and scannable.
- Actions use exact Buffalo verbs: add evidence, draft send, fix gap, publish proof, inspect source, request vouch.
- Motion is limited to hover, press, selection, submit, loading, voice listening, drawer open/close, or state transition.

#### Evidence Required To Mark The System Complete

Completion requires current-state proof, not intent.

- `pnpm --filter @buffalo/web typecheck` passes.
- `pnpm --filter @buffalo/web lint` passes.
- `/design-system` renders on desktop and mobile with no runtime error and no horizontal overflow.
- Every primitive in the component coverage matrix has a visible `/design-system` example or Storybook story.
- The route migration acceptance matrix is either implemented or explicitly deferred as route migration work outside primitive-system completion.
- The docs checklist in this file has no unchecked primitive-definition items.
- Any remaining unchecked route-migration items are clearly separated from reusable primitive-system completion.

#### Current Primitive Audit Snapshot

Status as of the current redesign pass:

- Primitive definitions are complete for the named reusable layers in this log: surface grammar, composer, rows, rails, cards, drawers, readiness, trust gaps, send kit, project proof workspace, public reviewer surfaces, and operator/admin surfaces.
- `/design-system` contains live examples for the main reusable grammar, including workspace shell, project composer, readiness gate, trust gap, send kit, project claim header, proof timeline, evidence rail, public project hero, featured project proof, public proof timeline, vouch block, operator queue, support action rows, and evidence review drawer.
- Story files exist for the new reusable primitives that need isolated review: `WorkspaceShell`, `Rail`, `Row`, `CoreObjectFrame`, `ProjectComposer`, `TrustPrimitives`, `ProjectProofWorkspace`, `PublicProofSurfaces`, and `OperatorSurfaces`.
- Remaining unchecked work in the redesign todo list is route migration, visual restraint cleanup across routes, and route-level verification, not missing primitive definitions.
- Admin section surfaces have been converted away from ordinary glass/backdrop panels toward quiet `bg-surface-elevated` panels and dense `bg-background` rows. Remaining admin glass usage is limited to interactive hover/status treatment and log-level tags.
- Public reviewer project surfaces now lead with `PublicProjectHero` and `PublicProofTimeline`, and the supporting proof groups have been reduced from glass cards to calmer background rows/panels. The focused render test now asserts `Public proof`, `Evidence visible`, `Open live artifact`, `Proof timeline`, `Reviewer order`, reviewer question copy, sanitized supporting URLs, and unsafe URL exclusion.
- `/b/[handle]` proof summary and vouch/object groups have been reduced from decorative glass/backdrop sections toward surfaced proof objects, with strongest project proof still appearing before profile decoration.
- `/b/[handle]` identity is now static instead of decorative staggered entrance motion, uses calmer surface/background layers instead of glass/backdrop as identity, and uses compact product-scale type. The shared `PageHeader`, editable public profile name field, and legacy `StatCard` display number were also reduced so hero-scale type is reserved for the design-system showcase hero rather than ordinary product surfaces.
- Source audit for oversized type now only finds the intentional `/design-system` showcase hero in the focused route/component set.
- Motion has been tightened at both route and primitive level. Decorative public profile scroll/reveal/stagger motion was removed from project grids, repository rows, GitHub activity, language bars, proof journey rows, milestone cards, and metric blocks. The route-local `ScrollReveal` and `AnimatedMilestones` helpers were removed. `Chip`, `InlineBadge`, `GlassCard`, `Row`, and `IconGrid` no longer animate on mount or in view by default. Remaining motion in the focused audit is tied to allowed jobs: source drawer open/close, admin tab state transition, edit drag reordering, voice listening, composer/input state feedback, dialog open/close, hover, press, or selection.
- Ordinary-section glass has been removed from the focused public proof and primitive audit set. Public profile, public project, public edit placeholders, loading skeleton containers, project proof links, proof summary, project grids, repository rows, proof journey rows, and metrics now use `bg-background`, `bg-surface-elevated`, rows, or unframed separators. Source grep now only finds glass/backdrop in allowed material layers: edit drawer/overlay affordances, the transitional `GlassCard` primitive, and the explicit `Surface` glass variant.
- Nested proof artifact wrappers were flattened in `CoreObjectFrame` and `FeaturedProjectProof`: strongest artifact content now uses a top separator instead of a bordered panel inside an already bordered object.
- Additional decorative sub-panels were flattened in the focused primitive/public proof set: proof journey entries now use divided rows inside the day object, evidence-card story metrics use inline metric cells, `EvidenceRail` metrics/freshness use rail dividers instead of mini-cards, and `VouchBlock` witness detail uses a separator instead of a nested panel. The global nested-card gate remains open until the full route audit proves remaining cards are bounded objects rather than page-section decoration.
- `/app/signals` now has a standalone `SignalsScreen` instead of redirecting to `/app`. It uses `SignalNextAction` as the primary repeated primitive, keeps counts in a right rail as supporting context, and derives rows from response events, campaigns, completed vouches, and pending proof suggestions.
- `/app` secondary panels were reduced away from nested card grammar: project path steps and current proof now use row-like links inside their surrounding regions, proof suggestions render as rows, empty queue copy uses a quiet background block, recent updates use dividers, and signal counts use compact metric cells. `ScoreCard` already resolves to `ReadinessGate`, so score language is now subordinate to proof repair/readiness language.
- `/app/settings` now has a local `SettingsRow` treatment for repeated controls inside larger settings regions. Account rows, source rows, profile skill editing, privacy access boundaries, notification toggles, visibility radios, vouch-policy radios, track radios, and the destructive account action no longer use nested `Surface` panels or glassy control blocks, so the route reads more like dense native settings rather than a stack of cards within cards.
- `/app/projects/new` template and destination choices were reduced from glassy choice-card grids to segmented divided controls. Preview details were also flattened: the generated project preview keeps cover, description, proof claim, density lens, send goal, and evidence chips inside one bounded preview object. The proof claim, density lens, and send goal are divided rows rather than three nested solid `Surface` mini-panels.
- `/app/sources` and `/app/use` are documented as current IA redirects rather than missing primitive implementations: sources stay inside settings until source repair becomes a frequent primary workflow, and send/use stays inside the home composer plus project proof workspace until send work needs its own persistent region.
- `/design-system` now includes a component stress section for long titles, long URLs, narrow containers, disabled objects, disabled composer state, empty state, loading rows, and mobile-width wrapping. This gives the primitive system a visible edge-case bench instead of only idealized examples.
- `/design-system` showcase-only nested panels were reduced: proof item details, voice capture modes, row-list wrappers, and migration-map steps now use divided rows/cells instead of card-like sub-panels inside already bounded sections.

#### Render Verification Snapshot

Current local browser evidence:

- `/design-system` returned HTTP 200 on desktop `1440x1100` and mobile `390x1000`.
- No page errors or console errors were observed during the `/design-system` checks.
- Desktop `/design-system` had `scrollWidth: 1440` and `clientWidth: 1440`; mobile had `scrollWidth: 390` and `clientWidth: 390`.
- Data-slot coverage was found for `workspace-shell`, `workspace-region`, `project-composer`, `readiness-gate`, `trust-gap-card`, `send-kit`, `project-claim-header`, `proof-timeline`, `evidence-rail`, `featured-project-proof`, `public-project-hero`, `public-proof-timeline`, `vouch-block`, `operator-queue-table`, `support-action-row`, `badge`, and `empty-state`.
- Interactive drawer coverage was verified by opening an `Inspect` action in `/design-system`; `evidence-review-drawer` mounted after interaction.
- Focused public project render verification passed with `pnpm --filter @buffalo/web exec vitest run "app/(public)/b/[handle]/[project]/__tests__/ProjectPage.render.test.tsx"`.
- Current code hygiene after the latest visual-restraint patch: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and `git diff --check` passed for the touched admin/public proof files.
- Additional source-level restraint verification passed after compact-heading and static-identity patches: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and `git diff --check` for the touched identity/header/card files.
- Additional motion-restraint verification passed after route and primitive motion cleanup: source grep found no remaining `whileInView`, `useInView`, `gsap`, or stagger animation usage in the focused route/component set; `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, `git diff --check`, and the focused public project render test passed.
- Additional glass/nesting verification passed after the public proof and primitive artifact-flattening patch: source grep for ordinary section glass only found edit drawer/overlay material plus transitional glass primitives; `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, `git diff --check`, and the focused public project render test passed.
- Additional nested-container restraint verification passed after flattening proof journey rows, evidence-card metrics, evidence rail metrics/freshness, and vouch witness detail: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, `git diff --check`, and the focused public project render test passed.
- Focused browser verification after the nested-container pass: `/design-system` returned HTTP 200 on desktop `1440x1100` and mobile `390x1000`, with no page/console errors and no horizontal overflow. `/example/community` returned HTTP 200 on desktop and mobile with no horizontal overflow; a transient desktop parse error was not reproduced on the follow-up trace, so it remains a watch item rather than a confirmed route failure.
- Signals workspace implementation verification: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and `git diff --check` passed after replacing `/app/signals` redirect behavior with `SignalsScreen`. Unauthenticated browser checks reach the sign-in guard for `/app/signals` on desktop and mobile with no horizontal overflow; authenticated route visual QA is still part of the open route verification gate.
- Component stress verification: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and `git diff --check` passed after adding long-content/state examples to `/design-system`. Browser verification on `/design-system` returned HTTP 200 on desktop `1440x1100` and mobile `390x1000`, found the stress-section copy, disabled composer copy, and long URL text, and reported no horizontal overflow.
- Showcase nesting verification: after flattening showcase-only sub-panels into divided rows/cells, `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and `git diff --check` passed. `/design-system` returned HTTP 200 on desktop `1440x1100` and mobile `390x1000`, found the stress and migration sections, emitted no page/console errors, and reported no horizontal overflow.
- Repeatable design-system validation was added to `apps/web/tests/design-system-validation.next.spec.ts` outside the legacy skipped suite. The active tests verify canonical primitive slots, stress-section content, long URL content, inspection drawer interaction, and desktop/mobile no-overflow behavior. The first sandboxed Playwright runner launch failed with the known macOS MachPort permission issue; the approved/elevated serial run passed with 4 active tests passing and 29 legacy tests skipped.
- Repeatable public route verification was strengthened in `apps/web/tests/public-pages.next.spec.ts`. The suite now checks current public-home copy, signup/drop links, the live community project proof route, reviewer proof labels, `Inspect proof` as the obvious public proof action, and desktop/mobile no-overflow on `/example/community`. The approved/elevated serial Playwright run passed all 10 public-page tests after updating stale expectations to match current IA.
- Static surface grammar verification was added in `apps/web/src/components/ui-next/surface-grammar.test.ts`. It guards against decorative entrance motion in focused primitive/public proof surfaces, showcase mini-panel regressions, ordinary glass/backdrop treatments in public proof route surfaces, nested medium panel surfaces inside settings sections, nested solid mini-panels inside the project creation preview, and project creation selector regressions back to glassy card grids. The test initially caught leftover public proof glass pills/links in `/b/[handle]/[project]` and `/b/[handle]`; those were replaced with `bg-background`/`bg-surface-elevated` states, and the focused Vitest audit now passes with 5 tests.
- The static surface grammar audit now also includes authenticated and operator routes for decorative entrance-motion regressions. Current source audit found no `whileInView`, `useInView`, `gsap`, or stagger animation usage in those route groups, and the repeatable Vitest audit still passes with 5 tests.
- Public proof route spot-check after the static glass cleanup: a Node/Playwright check loaded `/example/community` on desktop `1440x1100` and mobile `390x1000`, returned HTTP 200, saw `PUBLIC PROOF`, `Evidence visible`, `Inspect proof`, `Proof timeline`, and `Reviewer order`, emitted no page/console errors, and reported no horizontal overflow. A later full public-pages Playwright rerun had local navigation timeouts on unrelated routes, so the prior 10-test pass plus this focused post-cleanup spot-check are the current route evidence.
- Route-level completion now has an explicit verification ledger above. It separates source-aligned routes from browser-verified routes and keeps `/app`, `/app/projects/new`, `/app/settings`, `/operator`, and `/admin` open until authenticated or privileged desktop/mobile checks prove the grammar in the actual rendered app.
- Verification after the `/app` panel-flattening patch: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, and the static surface grammar Vitest audit passed. The Node 22 engine warning remains expected in this session and did not block checks.
- Verification after the `/app/settings` row/control-flattening patch: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, `pnpm --filter @buffalo/web exec vitest run src/components/ui-next/surface-grammar.test.ts`, and `git diff --check` passed. The static audit now includes a settings-specific guard that requires `SettingsRow` and rejects reintroducing `<Surface variant="panel" radius="md"` inside the settings route. Authenticated desktop/mobile rendering is still required before closing the global route visual gates.
- Verification after the `/app/projects/new` selector/preview-flattening patch: `pnpm --filter @buffalo/web typecheck`, `pnpm --filter @buffalo/web lint`, `pnpm --filter @buffalo/web exec vitest run src/components/ui-next/surface-grammar.test.ts`, and `git diff --check` passed. The static audit now rejects reintroducing `<Surface variant="solid" radius="sm" padding="sm">` mini-panels in the generated project preview and rejects the old glassy choice-card classes in project creation. Authenticated desktop/mobile rendering is still required before closing the route visual gates.

## Current Primitive Layer

Canonical folder: `apps/web/src/components/ui-next`

### Interaction Primitives

| Primitive                | Current Role                       | Needed Direction                                                                                                   |
| ------------------------ | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Button`                 | Ordinary actions and icon controls | Keep compact, native, predictable. Add only semantic variants that map to real actions.                            |
| `ActionButton`           | High-intent public/onboarding CTA  | Reserve for moments with real intent: start, publish, send, invite, vouch.                                         |
| `VoiceInput`             | Dark voice logging control         | Make this the capture primitive for logging work, evidence notes, and feature ideas. Needs real integration later. |
| `Switch`                 | Binary settings                    | Use for visibility, notifications, privacy, and source sync preferences.                                           |
| `Filter` / `FilterGroup` | Dense workspace filtering          | Standardize for queues: needs action, verified, private, ready, blocked.                                           |
| `DropdownMenu`           | Menus and secondary actions        | Use for overflow, sorting, visibility options, source actions.                                                     |
| `Dialog`                 | Confirmation only                  | Avoid as first thought. Use for destructive confirmation and permission-sensitive actions.                         |
| `Drawer`                 | Contextual side panels             | Use for source detail, evidence inspection, reviewer notes, operator triage.                                       |

### Content and Object Primitives

| Primitive                                 | Current Role                              | Needed Direction                                                                                               |
| ----------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `Surface`                                 | Broad shells, panels, composer containers | Keep as the layout material primitive. Avoid making every section a card.                                      |
| `Card`                                    | Bounded content object                    | Use when the boundary means one object: project, evidence, warning, coach note, log. Avoid generic card grids. |
| `Row`                                     | Dense repeated content                    | Use for activity, action items, milestones, queues, opportunities.                                             |
| `Badge`, `BadgeDot`, `BadgeButton`, `Dot` | State and metadata labels                 | Semantic variants only: `primary`, `secondary`, `success`, `warning`, `info`, `outline`, `destructive`.        |
| `StatusPill` / `StatusDot`                | System/workflow status                    | Use for live, building, archived, private, synced, disconnected.                                               |
| `Chip`                                    | Tags, skills, avatars                     | Use for lightweight classification, not trust state.                                                           |
| `IconGrid`                                | Capability/template selection             | Use for project templates, source types, import methods, send goals.                                           |
| `Section`                                 | Section grouping                          | Keep restrained. Page sections should not become nested cards.                                                 |

### Form and Feedback Primitives

| Primitive    | Current Role                     | Needed Direction                                                                       |
| ------------ | -------------------------------- | -------------------------------------------------------------------------------------- |
| `Input`      | Text input                       | Stable IDs fixed. Needs consistent helper/error/disabled examples in `/design-system`. |
| `Textarea`   | Structured editing and summaries | Needs long-content and autosave examples.                                              |
| `Composer`   | Signature capture surface        | Anchor primitive for `/app`, source import, coaching, search, and drafting.            |
| `EmptyState` | Empty guidance                   | Must teach the next action using Buffalo-specific language.                            |
| `Skeleton`   | Loading placeholders             | Use instead of centered spinners. Needs page-level skeleton templates.                 |
| `Toaster`    | Notifications                    | Use for save, publish, sync, vouch, and send feedback. Avoid noisy success spam.       |

### Legacy or Transitional Pieces

| Primitive   | Status                     | Direction                                                                                                        |
| ----------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `GlassCard` | Transitional               | Replace gradually with `Surface`, `Card`, and product-specific compositions. Glass should not be default polish. |
| `Gravity`   | Special expressive element | Keep out of core product workflows unless it has a specific product job.                                         |

## Card Layout System

The `Card` primitive should stay material-level. Product layouts should sit on top of it.

### Needed Card Layouts

| Layout                 | Job                                                                                   | Likely Component       |
| ---------------------- | ------------------------------------------------------------------------------------- | ---------------------- |
| Evidence Object Card   | Show a repo, URL, screenshot, doc, vouch, or outcome with provenance and next action. | `EvidenceCard`         |
| Trust Gap Card         | Explain one missing proof item and the repair action.                                 | `TrustGapCard`         |
| Project Summary Card   | Show project claim, readiness, evidence count, privacy, and open action.              | `ProjectCard`          |
| Coach Note Card        | Quiet AI/person coaching, critique, or suggestion with accept/edit/dismiss.           | `CoachNoteCard`        |
| Voice Log Card         | Show transcript, timer, source, and conversion actions after voice capture.           | `VoiceLogCard`         |
| Send Goal Card         | One target audience or outcome with snippet, privacy warning, and send action.        | `SendGoalCard`         |
| Reviewer Question Card | A question raised by views, sends, mentors, or operators.                             | `ReviewerQuestionCard` |
| Operator Review Card   | Dense queue item for maintainers to inspect trust gaps.                               | `OperatorReviewCard`   |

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

| Component                | Purpose                                                     | Routes                            |
| ------------------------ | ----------------------------------------------------------- | --------------------------------- |
| `ProjectComposer`        | Drop raw work, repo, note, metric, screenshot, or question. | `/app`, `/app/projects/new`       |
| `VoiceLogCapture`        | Voice-first capture for messy work logs and feature ideas.  | `/app`, future quick-log surfaces |
| `CaptureSuggestionQueue` | AI-created project suggestions with approve/edit/reject.    | `/app`                            |
| `TranscriptToMilestone`  | Turn voice/text capture into a milestone or evidence note.  | `/app`, project detail            |

### Evidence and Readiness

| Component              | Purpose                                                                           | Routes                                        |
| ---------------------- | --------------------------------------------------------------------------------- | --------------------------------------------- |
| `EvidenceRail`         | Source, provenance, visibility, freshness, contribution to density.               | project detail, public project                |
| `EvidenceCard`         | One inspectable evidence object.                                                  | project detail, public project, source detail |
| `ReadinessGate`        | Audience-specific checklist replacing generic score emphasis.                     | `/app`, project detail, public project        |
| `TrustGapCard`         | One missing item plus repair action.                                              | `/app`, project detail                        |
| `SourceHealthRow`      | What a connected source contributes to evidence, not just connected/disconnected. | `/app/sources`, project detail                |
| `VisibilityBadgeGroup` | Public, link-only, private, encrypted, owner-only context.                        | project detail, public pages                  |

### Sending and Signals

| Component              | Purpose                                                                      | Routes                     |
| ---------------------- | ---------------------------------------------------------------------------- | -------------------------- |
| `SendKit`              | Strongest link, goal snippet, privacy warning, vouch ask, signal to watch.   | project detail, `/app/use` |
| `SendGoalSelector`     | Choose target: recruiter, mentor, professor, grant reviewer, collaborator.   | project detail, `/app/use` |
| `SignalNextAction`     | What to improve or send next based on views, clicks, vouches, ignored sends. | `/app/signals`, `/app`     |
| `ReviewerQuestionList` | Questions reviewers are likely to ask or have actually asked.                | project detail, operator   |

### Public Trust

| Component              | Purpose                                                  | Routes                           |
| ---------------------- | -------------------------------------------------------- | -------------------------------- |
| `PublicProfileHeader`  | Builder identity and role without generic profile fluff. | `/b/[handle]`                    |
| `FeaturedProjectProof` | Strongest project first, with evidence cues.             | `/b/[handle]`                    |
| `PublicProjectHero`    | Title, claim, readiness, visibility, strongest artifact. | `/b/[handle]/[project]`          |
| `ProofTimeline`        | Milestones and evidence in reviewer-value order.         | public project                   |
| `VouchBlock`           | Vouch request/display with trust and privacy context.    | public project, `/vouch/[token]` |

### Operator and Admin

| Component              | Purpose                                                       | Routes                |
| ---------------------- | ------------------------------------------------------------- | --------------------- |
| `OperatorQueueTable`   | Dense review list by trust gap, readiness, and last activity. | `/operator`, `/admin` |
| `BuilderDriftPanel`    | Cohort/operator drift signals.                                | `/operator`, `/admin` |
| `EvidenceReviewDrawer` | Inspect source and approve/flag guidance.                     | `/operator`           |
| `SupportActionRow`     | Safe admin actions with audit trail.                          | `/admin`              |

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

| Route                            | Role                       | Redesign Need                                                                 |
| -------------------------------- | -------------------------- | ----------------------------------------------------------------------------- |
| `/`                              | Public landing/root        | Align with proof-first product narrative or redirect cleanly to current home. |
| `/home`                          | Public home                | Should explain the first successful moment, not generic platform value.       |
| `/how-it-works`                  | Explanation                | Show capture -> compile -> repair -> publish -> send.                         |
| `/b/[handle]`                    | Public profile             | Strict reviewer trust surface. Featured project first.                        |
| `/b/[handle]/[project]`          | Public project             | Highest-trust proof packet.                                                   |
| `/b/[handle]/edit`               | Public/profile edit bridge | Clarify owner-only editing and auth state.                                    |
| `/example`                       | Demo proof                 | Should use real product components, not separate marketing composition.       |
| `/example/community`             | Community example          | Needs representative proof density and no fake network signals.               |
| `/cohorts`                       | Public cohort route        | Should not compete with project workflow unless cohort proof is explicit.     |
| `/opportunities`                 | Public opportunities       | Keep secondary to project/send workflow.                                      |
| `/opportunities/[id]`            | Opportunity detail         | Should connect back to project proof requirements.                            |
| `/invite/[token]`                | Invite acceptance          | Needs permission and next-action clarity.                                     |
| `/vouch/[token]`                 | External vouch             | Needs trust, privacy, expiry, already-submitted, success states.              |
| `/design-system`                 | Redesign command center    | Keep current and ahead of migration.                                          |
| `/legal/privacy`, `/legal/terms` | Legal                      | Keep readable and plain.                                                      |

### Auth and Onboarding Routes

| Route                | Role            | Redesign Need                                       |
| -------------------- | --------------- | --------------------------------------------------- |
| `/signin`            | Returning auth  | Calm, fast, redirect clarity.                       |
| `/signup`            | New account     | Project-first promise, not account-first friction.  |
| `/join`              | Guided intake   | Strong candidate for composer/voice/source capture. |
| `/linkedin-complete` | Auth completion | Clear loading, error, retry, redirect states.       |
| `/cli/login`         | CLI auth        | Keep utilitarian and trustworthy.                   |

### Authenticated App Routes

| Route                       | Role                     | Redesign Need                                                         |
| --------------------------- | ------------------------ | --------------------------------------------------------------------- |
| `/app`                      | Now surface              | First migration priority. Composer, current project, one next action. |
| `/app/projects`             | Project list             | Use `ProjectCard`, readiness, evidence count, next action.            |
| `/app/projects/new`         | Project creation         | Progressive capture and source import, not long-form overload.        |
| `/app/projects/[projectId]` | Workspace/project detail | Project object, evidence, readiness, send kit, signals.               |
| `/app/sources`              | Source management        | Source contribution and health, not integration list only.            |
| `/app/use`                  | Sending/use cases        | Send goals, snippets, privacy checks, vouch asks.                     |
| `/app/signals`              | Learning loop            | Signal next action, not analytics dashboard theater.                  |
| `/app/settings`             | Profile/account settings | Dense, predictable, low-drama controls.                               |
| `/admin`                    | Admin                    | Operator-safe actions, audit context, queue density.                  |

### Operator Routes

| Route       | Role            | Redesign Need                                                          |
| ----------- | --------------- | ---------------------------------------------------------------------- |
| `/operator` | Operator review | Queue-first trust-gap review, drill-in drawers, no generic dashboards. |

### System Routes

| Route                              | Role             | Redesign Need                                               |
| ---------------------------------- | ---------------- | ----------------------------------------------------------- |
| `/offline`                         | Offline fallback | Explain what can continue locally and what will sync later. |
| app error/loading/not-found routes | System feedback  | Match evidence-workspace tone and recovery paths.           |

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
