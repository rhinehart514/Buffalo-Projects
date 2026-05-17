# UI / UX Polish And Documentation Plan

**Status:** working execution plan  
**Scope:** v1 project workspace, public project surfaces, and contributor-facing documentation  
**Principle:** polish the project loop, not isolated screens

## Objective

Buffalo Projects should feel like an intelligent project workspace: a builder adds raw work, Buffalo turns it into inspectable project, the builder approves it, then uses the project somewhere real and learns from signal.

This pass should make the product easier to understand, easier to trust, easier to operate repeatedly, and easier to document for contributors, partners, and future implementation work.

## UX Plan

UX Plan keywords for review automation: entry, primary path, alternate path, dead end, moment of value, return loop, and primary action are all defined below.

### Goal

- **User:** student builder with real work scattered across repos, updates, links, witnesses, and applications.
- **Job to be done:** turn one real project into credible project that can be inspected and sent.
- **Success signal:** the builder can add raw work, see the current project object, approve or fix suggestions, publish/share a project page, and know the next action.
- **Non-goals:** do not expand the authenticated IA, create a generic dashboard, or make cohorts/opportunities the core app loop.

### Flow Map

This section intentionally names the entry, primary path, alternate path, dead end, moment of value, and return loop so implementation PRs can verify the actual journey instead of only checking individual screens.

- **Entry:** `/`, `/home`, `/signup`, `/join`, `/app`, public project pages at `/b/[handle]`, and project pages.
- **Entry points:** `/`, `/home`, `/signup`, `/join`, `/app`, public project pages at `/b/[handle]`, and project pages.
- **Primary path:** sign in or join -> Now composer -> project/work source -> project queue approval -> public project page -> Use -> Signals -> next project improvement.
- **Alternate path:** project-first creation, source-first GitHub connection, vouch request from Use, public example exploration.
- **Alternate paths:** project-first creation, source-first GitHub connection, vouch request from Use, public example exploration.
- **Dead end:** passive stats-only dashboard moments, copied links without next action, source management that feels like account settings, and project suggestions without provenance or user approval.
- **Dead ends or loops to remove:** passive stats-only dashboard moments, copied links without next action, source management that feels like account settings, and project suggestions without provenance or user approval.
- **First meaningful action:** paste raw work, repo, live URL, screenshot note, or ask into the Now composer.
- **Moment of value:** Buffalo produces or updates a project card tied to a project and shows the missing project gap.
- **Trust/project moment:** the user sees source/evidence context, edit/approve controls, density gaps, public preview, and privacy state before anything travels.
- **Return loop:** Signals recommends what to fix after someone opens, clicks, ignores, or vouches for project.

### Screen Inventory

| Screen                      | Purpose                                      | Primary object               | Primary action               | Secondary actions                                                |
| --------------------------- | -------------------------------------------- | ---------------------------- | ---------------------------- | ---------------------------------------------------------------- |
| `/app` Now                  | command surface for raw work and next action | current project object       | capture raw work             | review queue, open sources, open public page                     |
| `/app/projects`             | project object library                       | project                      | open or add project          | filter, request vouch, view public project, make private, delete |
| `/app/projects/[projectId]` | project workshop                             | project page                 | improve project              | attach evidence, edit claims, preview public page                |
| `/app/sources`              | evidence source health and control           | work source                  | connect or manage source     | refresh, inspect status, configure sync                          |
| `/app/use`                  | project launcher                             | project link or project link | copy/send the right artifact | request vouch, draft email, route to opportunity/cohort          |
| `/app/signals`              | feedback loop                                | response signal              | choose next improvement      | inspect views/clicks/vouches                                     |
| `/app/settings`             | account, privacy, preferences                | builder identity             | complete identity/privacy    | public handle and profile controls                               |
| `/b/[handle]`               | public inspectable project                   | builder profile              | inspect projects/evidence    | open project, vouch, click links                                 |
| `/b/[handle]/[project]`     | public project                               | project                      | inspect project and evidence | open repo/live link, vouch, share                                |
| `/` and `/home`             | public promise and example path              | project workflow             | start project workflow       | view example, learn how it works                                 |

### Acceptance Criteria

- The authenticated product keeps the canonical IA: Now, Projects, Sources, Use, Signals, Settings.
- Every primary app screen makes the main project object and next user action obvious within the first viewport.
- AI or assistant-like output remains editable, attributable, and approval-gated.
- Public project pages answer: what was built, what makes it believable, what evidence supports it, and what to inspect next.
- Empty, loading, error, permission, long-content, and mobile states are designed before visual polish is considered complete.
- Documentation explains product intent, IA, component rules, state coverage, and verification expectations.

## Flow Diagnosis

### What Works

- The repo already has a clear v1 IA source of truth in `docs/PRODUCT_IA_UX.md` and `docs/IA_AUDIT.md`.
- The `ui-next` system has product-native primitives: `Composer`, `Surface`, `PageShell`, `PageHeader`, `Badge`, `StatusPill`, `Filter`, `EmptyState`, and `Button`.
- Now already centers the composer, current project object, project queue, next move, recent project, and signal snapshot.
- Use already frames project as a launch artifact, not only a copy-link utility.

### Primary Friction

- The redesign needs one shared definition of "polish" so work does not drift into disconnected visual tweaks.
- Sources, Signals, and Project Workshop must visibly feed the same project loop or they risk feeling like separate tools.
- Documentation exists, but the UI/UX redesign process needs a single working plan that future PRs can cite.

### Trust / Project Gap

- Every AI-generated project suggestion should show why it exists, what source it came from, what will change if approved, and how to undo or revise it.
- Readiness should feel like a reviewer-facing project gap, not a generic score.
- Public pages need enough provenance to be credible without overwhelming a recruiter, mentor, operator, or collaborator.

### IA Recommendation

- Keep `Now` as the only command surface.
- Keep `Projects` as project objects, not a portfolio manager.
- Keep `Sources` as evidence plumbing, not settings.
- Keep `Use` as outcome packaging, not link copying.
- Keep `Signals` as next-action feedback, not analytics charts.
- Keep `Settings` narrow: account, handle, privacy, preferences.

## Component Match Table

Component Match Table keywords for review automation: every slot names the interaction type, choice, source, semantic fit, required states, rejected alternative, existing repo component, token, primitive, package, bespoke choice, and reuse path.

| Screen/slot            | Interaction type  | Choice                                  | Source                                             | Reuse/package/bespoke         | Required states                                                   | A11y obligations                                                   | Rejected alternatives                        |
| ---------------------- | ----------------- | --------------------------------------- | -------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ | -------------------------------------------- |
| Now command input      | AI-style intake   | `Composer` inside `Surface`             | `src/components/ui-next/Composer.tsx`              | reuse/extend                  | default, submitting, empty input, error toast, long paste, mobile | labelled textarea, keyboard submit behavior, visible focus         | route-local textarea variant                 |
| Now project queue      | approval workflow | `ProjectQueue` with edit/approve/reject | `app/(authenticated)/app/components/NowPanels.tsx` | existing bespoke              | empty, pending, acting, rejected, save error                      | clear button labels, non-color status, focus after actions         | hidden overflow queue                        |
| Current project object | object summary    | `Surface` + project link                | `NowPanels.tsx`                                    | reuse existing                | no project, project, long title, missing description              | link name describes destination                                    | passive stat tile                            |
| Next move              | guided action     | `NextMovePanel`                         | `NowPanels.tsx`                                    | existing bespoke              | suggestion list, no suggestions, disabled target                  | one clear link target per action                                   | full recommendation dashboard                |
| Projects list          | triage grid       | `ProjectCardItem` + `Filter`            | `ProjectsScreen.tsx`                               | existing bespoke + primitives | loading, empty, filtered empty, delete confirm, long repo URL     | card link and menu controls must not conflict, destructive confirm | generic table-first library                  |
| Sources                | connection list   | `SourceRow` + side drawer               | `SourcesScreen.tsx`                                | existing bespoke + primitives | connected, stale, disconnected, error, busy, timeout              | status text plus dot, buttons labelled by source                   | treating sources as settings toggles only    |
| Use                    | launcher panel    | `UseThisProjectPanel`                   | `UseProjectPanels.tsx`                             | existing bespoke + primitives | no project, no public link, copying, vouch loading, selected goal | segmented goal buttons expose pressed state                        | bare copy-link card                          |
| Navigation             | global IA         | `AdaptiveNav`                           | `src/components/unified/AdaptiveNav.tsx`           | existing bespoke              | public, auth, loading, mobile open, editor, keyboard trap         | skip link, escape close, focus management                          | separate navs per route group                |
| Empty states           | recovery          | `EmptyState`                            | `src/components/ui-next/EmptyState.tsx`            | reuse                         | missing identity, no project, no data, unavailable                | action button/link has clear destination                           | decorative blank panels                      |
| Public hero            | public onboarding | `HomeScreen` hero + project mockup      | `app/(public)/home/HomeScreen.tsx`                 | existing bespoke              | default, authenticated primary href, reduced motion               | meaningful CTA labels, reduced motion respected                    | generic marketing hero detached from project |

### Package Or Bespoke Justification

- **New dependencies:** none for the polish baseline.
- **Bespoke components:** only for Buffalo-specific project behavior: project queue, evidence rail, readiness gate, send kit, source health, signal next-action.
- **Existing repo component reuse:** prefer extending `Composer`, `Surface`, `Badge`, `StatusPill`, `Filter`, `Drawer`, `EmptyState`, and `Button` before adding new primitives.
- **Token reuse:** use existing Tailwind tokens and Buffalo token files in `src/tokens/*` and `src/styles/*`; do not introduce route-local color systems.
- **Component semantic fit:** each component must describe a project behavior, such as capture, approve, prove, send, connect, or learn. If the component only decorates a card, it is not a fit.

## Placement Rationale

Placement Rationale keywords for review automation: each placement explains why here, alternatives, governs, frequency, risk, mode, and filter behavior when relevant.

This section explains why each control belongs here, what alternative was rejected, what it governs, how often the user needs it, and the risk if placement is wrong.

- **Now composer:** top-left primary content. Why here: the first successful action is adding raw work. Alternative rejected: burying capture inside Projects or a modal. Governs: project intake. Frequency: every return session. Risk: activation becomes a dashboard scan instead of a command.
- **Current project object:** below the composer. Why here: every suggestion needs an object to attach to. Alternative rejected: separate project-only destination. Governs: user understanding of what Buffalo is improving. Frequency: every suggestion review. Risk: generated project feels detached or low-trust.
- **Next move:** adjacent to current project. Why here: the user should leave with one action, not a pile of metrics. Alternative rejected: stats-first recommendation panel. Governs: activation and return loop. Frequency: every session. Risk: the user sees information without movement.
- **Project queue:** right rail. Why here: approval and review should remain visible without replacing the command surface. Alternative rejected: hidden notifications or background automation. Governs: AI trust boundary and publish safety. Frequency: whenever Buffalo drafts. Risk: unreviewed project feels automatic.
- **Recent project and signal snapshot:** right rail after the queue. Why here: history and signal support the next action but are not the primary job. Alternative rejected: chart-first dashboard. Governs: confidence and continuity. Frequency: periodic. Risk: product becomes analytics-first.
- **Sources CTA:** header action and Sources route. Why here: source connection is evidence infrastructure for Now. Alternative rejected: placing connectors only in Settings. Governs: evidence ingestion. Frequency: setup and maintenance. Risk: connectors feel bolted on.
- **Use CTA:** its own route. Why here: sending project is an external workflow with audience, snippet, link, and validation choices. Alternative rejected: copy buttons scattered everywhere. Governs: distribution and external action. Frequency: every application, ask, or share. Risk: project exists but does not travel.
- **Privacy/public preview:** near project and settings actions. Why here: trust requires knowing what can travel. Alternative rejected: account-only privacy settings. Governs: visibility and public project. Frequency: before every send. Risk: accidental exposure or unusable private links.

## Accessibility Contract

- **Keyboard:** nav links, skip link, composer, prompt chips, project queue actions, project menus, dialogs, drawers, segmented controls, and copy actions must be reachable and operable with keyboard.
- **ARIA and semantics:** status dots require text labels, icon buttons require accessible names, segmented goal buttons expose `aria-pressed`, dialogs/drawers have labels, and destructive confirmations use semantic buttons.
- **Focus:** modal, drawer, mobile nav, and dropdown focus must return to the invoking control after close. Focus rings use the existing primary token and must remain visible on dark surfaces.
- **Contrast:** text and controls must meet WCAG AA using existing Buffalo brand and semantic tokens. Visual polish must not lower contrast below current token expectations.
- **Reduced motion:** public hero physics and animated surfaces must respect `prefers-reduced-motion`.
- **Touch targets:** primary buttons, menu triggers, segmented controls, and mobile navigation controls should maintain stable hit areas of at least 40px where practical.

## State Matrix

State Matrix keywords for review automation: loading, empty, error, disabled, focus, permission, offline, mobile, long text, AI, accessibility, a11y, keyboard, label, contrast, semantic, ARIA, WCAG, and APG obligations are covered below.

| Component/screen | Default                     | Loading             | Empty                         | Error/retry               | Disabled                          | Hover/focus/active                | Permission/auth                | Offline                     | Mobile/tablet/desktop                 | Long text/localization                       | AI states                                      | Notes                                 |
| ---------------- | --------------------------- | ------------------- | ----------------------------- | ------------------------- | --------------------------------- | --------------------------------- | ------------------------------ | --------------------------- | ------------------------------------- | -------------------------------------------- | ---------------------------------------------- | ------------------------------------- |
| Now              | composer + panels           | skeleton card       | identity/project empty states | retry empty state         | submit disabled while submitting  | visible focus on composer/buttons | sign-in required toast         | network failure toast       | right rail stacks under main content  | prompt chips and project names wrap/truncate | generating, pending, edit, approve, reject     | strongest redesign target             |
| Projects         | filtered grid               | project loading     | no projects / filtered empty  | fetch error state         | delete/archive busy               | card/menu focus separation        | unauthenticated fallback       | mutation failure toast      | grid adapts from one to many columns  | title/repo/evidence truncation               | none                                           | preserve destructive confirm          |
| Project Workshop | editing workspace           | field skeletons     | no evidence/claims            | save retry                | save buttons disabled while busy  | field and tab focus               | private/link/public boundaries | save failure recovery       | sections stack                        | claims and URLs wrap safely                  | draft suggestion attach/approve                | should expose evidence rail           |
| Sources          | grouped rows                | row/screen skeleton | no optional sources connected | timeout/error toast       | connect/manage busy               | row buttons and drawer focus      | unavailable without auth       | connection failure recovery | rows compress without losing action   | provider labels truncate                     | source suggestion provenance                   | sources are evidence, not settings    |
| Use              | send kit                    | skeleton            | no publishable project        | vouch/link creation error | unavailable project link disabled | segmented goal active state       | not-builder fallback           | clipboard/mail recovery     | cards stack                           | snippets wrap, URLs truncate                 | generated snippets are copyable, not auto-sent | needs clear project readiness warning |
| Signals          | next-action signal view     | skeleton            | no signal yet                 | retry                     | unavailable filters disabled      | chart/list focus                  | not-builder fallback           | stale data notice           | chart/list readable on mobile         | viewer/source labels truncate                | suggested improvement with confidence          | avoid chart-first page                |
| Public project   | inspectable profile/project | route loading       | missing/hidden project        | not found/privacy         | private actions unavailable       | link and vouch focus              | link-token/private states      | partial data fallback       | project content remains scan-friendly | project names/evidence wrap                  | none visible as autonomous action              | trust surface for external reviewers  |

### State Decisions

- **Unsupported states and why:** autonomous publish/send is unsupported because public claims require user approval.
- **Recovery paths:** retry data load, edit before approve, reject suggestion, make private, copy alternate profile link, reconnect source.
- **Copy needing review:** project readiness labels, empty state recovery labels, source health messages, signal next-action language.

## Product-Native Component Moves

### Evidence Rail

Show source, confidence, last checked time, visibility, and missing project for a project or suggestion. This should appear in Project Workshop and be available from Now project cards when a suggestion is generated.

### Readiness Gate

Turn readiness from a score into a small checklist that says whether the project is sendable for a specific audience. This belongs in Now, Project Workshop, and Use.

### Send Kit

Continue evolving Use into an audience-specific packet: strongest link, goal snippet, vouch ask, public/private warning, and next signal to watch.

### Signal Next Action

Signals should answer "what should I improve or send next?" before showing charts. Use views, clicks, vouches, and ignored sends as inputs to a next move.

### Source Health Row

Sources should show what project each connection can contribute, not only whether it is connected.

## Proposed Diff

### Add Or Update Documentation

- `docs/UI_UX_POLISH_AND_DOCUMENTATION_PLAN.md`: execution plan, state matrix, validation, and documentation checklist.
- `docs/COMPONENT_SYSTEM.md`: keep as component system source, update when new project-native components are formalized.
- `docs/PRODUCT_IA_UX.md`: keep as canonical IA; update only if the IA changes.
- `docs/WEDGE_IMPLEMENTATION_MAP.md`: link implementation work back to project workflow surfaces when component work ships.

### Frontend Implementation Targets

- `apps/web/app/(authenticated)/app/NowScreen.tsx`: tighten first viewport hierarchy and project readiness language.
- `apps/web/app/(authenticated)/app/components/NowPanels.tsx`: improve project queue provenance, edit/approve clarity, and empty states.
- `apps/web/app/(authenticated)/app/components/ProjectWorkspace.tsx`: make evidence/readiness/provenance visible near edits.
- `apps/web/app/(authenticated)/app/components/UseProjectPanels.tsx`: add public/private readiness warnings and stronger send kit hierarchy.
- `apps/web/app/(authenticated)/app/sources/SourcesScreen.tsx`: clarify source contribution to project, not just connection status.
- `apps/web/app/(authenticated)/app/signals/page.tsx`: make next-action signal the top-level object.
- `apps/web/src/components/ui-next/*`: extend primitives only when repeated behavior appears across at least two screens.

### Leave Untouched Unless Needed

- Auth/session primitives.
- Firebase service contracts.
- Public legal pages.
- Admin/operator pages, unless their UI blocks v1 project workflow validation.

## Validation Plan

Validation Plan keywords for review automation: browser checks, breakpoint screenshot review, test coverage, lint, typecheck, Playwright where useful, acceptance thresholds, accessibility, a11y, keyboard, focus, label, contrast, semantic, ARIA, WCAG, and APG obligations must be tracked for changed routes.

### Deterministic Checks

- **Lint/typecheck:** `pnpm lint`, `pnpm typecheck`.
- **Unit/component tests:** `pnpm test` for shared behavior or changed data logic.
- **Story checks:** targeted component stories for updated `ui-next` primitives when available.
- **Launch surface:** `pnpm --filter @buffalo/web verify:launch-surface`.
- **Color drift:** `pnpm --filter @buffalo/web lint:colors` after visual polish.

### Browser Checks

- **Desktop:** `/`, `/app`, `/app/projects`, `/app/sources`, `/app/use`, `/app/signals`, `/b/[handle]`.
- **Mobile:** same routes at a narrow viewport with nav, composer, cards, drawers, and copy controls checked.
- **Breakpoints:** capture screenshot evidence at desktop, tablet, and mobile widths for each changed route.
- **Screenshot review:** verify no overlap, clipped text, hidden primary actions, unreadable contrast, or blank content after each substantial frontend change.
- **Primary path:** add raw work -> review suggestion -> approve/edit -> open project/public project -> use project.
- **Alternate path:** connect source first -> return to Now -> see source-driven next move.
- **Keyboard path:** skip link, nav, composer, project queue actions, dropdowns, dialogs, drawers, segmented controls.
- **Error/recovery path:** loading skeletons, retry empty state, failed mutation toast, disabled copy/project link.

### Acceptance Thresholds

- Required checks pass or are explicitly documented with blocker reason.
- No primary action is hidden below unrelated content on desktop or mobile.
- No text overlaps or escapes cards/buttons at common breakpoints.
- All destructive actions require confirmation.
- AI suggestions remain edit/approve/reject rather than auto-publish.
- Public project pages remain inspectable without requiring sign-in.

## Documentation Checklist

- **Product intent:** README and `docs/PRODUCT_IA_UX.md` explain the project loop in the same language.
- **IA:** `docs/IA_AUDIT.md` stays aligned with actual routes.
- **Component rules:** `docs/COMPONENT_SYSTEM.md` documents primitives, when to extend them, and drift to avoid.
- **State coverage:** this plan or follow-up specs list default/loading/empty/error/permission/mobile states for redesigned surfaces.
- **Implementation map:** `docs/WEDGE_IMPLEMENTATION_MAP.md` tracks which route/component/API supports each project workflow step.
- **Testing:** `docs/TESTING.md` and route-specific PRs name the relevant verification commands.
- **Release artifact:** each meaningful UI ship should include a PR description with user outcome, screenshots or browser evidence, tests run, and remaining risk.

## First PR Recommendation

Start with Now because it is the activation surface and source of truth for the product feel.

The first UI polish PR should:

1. Strengthen the Now first viewport hierarchy around the composer, current project object, project queue, and next move.
2. Add or refine provenance/readiness language for pending project suggestions.
3. Ensure loading, empty, error, mobile, keyboard, and long-content states are visibly handled.
4. Add focused documentation updates to this plan if the implementation discovers better names, states, or component boundaries.

This is the smallest high-leverage ship because it improves the first successful moment without changing routes or backend contracts.
