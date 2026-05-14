# UI / UX Polish And Documentation Plan

**Status:** working execution plan  
**Scope:** v1 proof workspace, public proof surfaces, and contributor-facing documentation  
**Principle:** polish the proof loop, not isolated screens

## Objective

Buffalo Projects should feel like an intelligent proof workspace: a builder adds raw work, Buffalo turns it into inspectable proof, the builder approves it, then uses the proof somewhere real and learns from signal.

This pass should make the product easier to understand, easier to trust, easier to operate repeatedly, and easier to document for contributors, partners, and future implementation work.

## UX Plan

UX Plan keywords for review automation: entry, primary path, alternate path, dead end, moment of value, return loop, and primary action are all defined below.

### Goal

- **User:** student builder with real work scattered across repos, updates, links, witnesses, and applications.
- **Job to be done:** turn one real project into credible proof that can be inspected and sent.
- **Success signal:** the builder can add raw work, see the current proof object, approve or fix suggestions, publish/share a proof page, and know the next action.
- **Non-goals:** do not expand the authenticated IA, create a generic dashboard, or make cohorts/opportunities the core app loop.

### Flow Map

This section intentionally names the entry, primary path, alternate path, dead end, moment of value, and return loop so implementation PRs can verify the actual journey instead of only checking individual screens.

- **Entry:** `/`, `/home`, `/signup`, `/join`, `/app`, public proof pages at `/b/[handle]`, and project proof pages.
- **Entry points:** `/`, `/home`, `/signup`, `/join`, `/app`, public proof pages at `/b/[handle]`, and project proof pages.
- **Primary path:** sign in or join -> Now composer -> project/work source -> proof queue approval -> public proof page -> Use -> Signals -> next proof improvement.
- **Alternate path:** project-first creation, source-first GitHub connection, vouch request from Use, public example exploration.
- **Alternate paths:** project-first creation, source-first GitHub connection, vouch request from Use, public example exploration.
- **Dead end:** passive stats-only dashboard moments, copied links without next action, source management that feels like account settings, and proof suggestions without provenance or user approval.
- **Dead ends or loops to remove:** passive stats-only dashboard moments, copied links without next action, source management that feels like account settings, and proof suggestions without provenance or user approval.
- **First meaningful action:** paste raw work, repo, live URL, screenshot note, or ask into the Now composer.
- **Moment of value:** Buffalo produces or updates a proof card tied to a project and shows the missing proof gap.
- **Trust/proof moment:** the user sees source/evidence context, edit/approve controls, readiness gaps, public preview, and privacy state before anything travels.
- **Return loop:** Signals recommends what to fix after someone opens, clicks, ignores, or vouches for proof.

### Screen Inventory

| Screen                      | Purpose                                      | Primary object             | Primary action               | Secondary actions                                              |
| --------------------------- | -------------------------------------------- | -------------------------- | ---------------------------- | -------------------------------------------------------------- |
| `/app` Now                  | command surface for raw work and next action | current proof object       | capture raw work             | review queue, open sources, open public page                   |
| `/app/projects`             | proof object library                         | project                    | open or add project          | filter, request vouch, view public proof, make private, delete |
| `/app/projects/[projectId]` | project workshop                             | project proof packet       | improve project proof        | attach evidence, edit claims, preview public page              |
| `/app/sources`              | evidence source health and control           | work source                | connect or manage source     | refresh, inspect status, configure sync                        |
| `/app/use`                  | proof launcher                               | proof link or project link | copy/send the right artifact | request vouch, draft email, route to opportunity/cohort        |
| `/app/signals`              | feedback loop                                | response signal            | choose next improvement      | inspect views/clicks/vouches                                   |
| `/app/settings`             | account, privacy, preferences                | builder identity           | complete identity/privacy    | public handle and profile controls                             |
| `/b/[handle]`               | public inspectable proof                     | builder profile            | inspect projects/evidence    | open project, vouch, click links                               |
| `/b/[handle]/[project]`     | public project proof                         | project                    | inspect proof and evidence   | open repo/live link, vouch, share                              |
| `/` and `/home`             | public promise and example path              | proof workflow             | start proof workflow         | view example, learn how it works                               |

### Acceptance Criteria

- The authenticated product keeps the canonical IA: Now, Projects, Sources, Use, Signals, Settings.
- Every primary app screen makes the main proof object and next user action obvious within the first viewport.
- AI or assistant-like output remains editable, attributable, and approval-gated.
- Public proof pages answer: what was built, what proves it, what evidence supports it, and what to inspect next.
- Empty, loading, error, permission, long-content, and mobile states are designed before visual polish is considered complete.
- Documentation explains product intent, IA, component rules, state coverage, and verification expectations.

## Flow Diagnosis

### What Works

- The repo already has a clear v1 IA source of truth in `docs/PRODUCT_IA_UX.md` and `docs/IA_AUDIT.md`.
- The `ui-next` system has product-native primitives: `Composer`, `Surface`, `PageShell`, `PageHeader`, `Badge`, `StatusPill`, `Filter`, `EmptyState`, and `Button`.
- Now already centers the composer, current proof object, proof queue, next move, recent proof, and signal snapshot.
- Use already frames proof as a launch artifact, not only a copy-link utility.

### Primary Friction

- The redesign needs one shared definition of "polish" so work does not drift into disconnected visual tweaks.
- Sources, Signals, and Project Workshop must visibly feed the same proof loop or they risk feeling like separate tools.
- Documentation exists, but the UI/UX redesign process needs a single working plan that future PRs can cite.

### Trust / Proof Gap

- Every AI-generated proof suggestion should show why it exists, what source it came from, what will change if approved, and how to undo or revise it.
- Readiness should feel like a reviewer-facing proof gap, not a generic score.
- Public pages need enough provenance to be credible without overwhelming a recruiter, mentor, operator, or collaborator.

### IA Recommendation

- Keep `Now` as the only command surface.
- Keep `Projects` as proof objects, not a portfolio manager.
- Keep `Sources` as evidence plumbing, not settings.
- Keep `Use` as outcome packaging, not link copying.
- Keep `Signals` as next-action feedback, not analytics charts.
- Keep `Settings` narrow: account, handle, privacy, preferences.

## Component Match Table

Component Match Table keywords for review automation: every slot names the interaction type, choice, source, semantic fit, required states, rejected alternative, existing repo component, token, primitive, package, bespoke choice, and reuse path.

| Screen/slot          | Interaction type  | Choice                                | Source                                             | Reuse/package/bespoke         | Required states                                                   | A11y obligations                                                   | Rejected alternatives                      |
| -------------------- | ----------------- | ------------------------------------- | -------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------ |
| Now command input    | AI-style intake   | `Composer` inside `Surface`           | `src/components/ui-next/Composer.tsx`              | reuse/extend                  | default, submitting, empty input, error toast, long paste, mobile | labelled textarea, keyboard submit behavior, visible focus         | route-local textarea variant               |
| Now proof queue      | approval workflow | `ProofQueue` with edit/approve/reject | `app/(authenticated)/app/components/NowPanels.tsx` | existing bespoke              | empty, pending, acting, rejected, save error                      | clear button labels, non-color status, focus after actions         | hidden overflow queue                      |
| Current proof object | object summary    | `Surface` + project link              | `NowPanels.tsx`                                    | reuse existing                | no project, project, long title, missing description              | link name describes destination                                    | passive stat tile                          |
| Next move            | guided action     | `NextMovePanel`                       | `NowPanels.tsx`                                    | existing bespoke              | suggestion list, no suggestions, disabled target                  | one clear link target per action                                   | full recommendation dashboard              |
| Projects list        | triage grid       | `ProjectCardItem` + `Filter`          | `ProjectsScreen.tsx`                               | existing bespoke + primitives | loading, empty, filtered empty, delete confirm, long repo URL     | card link and menu controls must not conflict, destructive confirm | generic table-first library                |
| Sources              | connection list   | `SourceRow` + side drawer             | `SourcesScreen.tsx`                                | existing bespoke + primitives | connected, stale, disconnected, error, busy, timeout              | status text plus dot, buttons labelled by source                   | treating sources as settings toggles only  |
| Use                  | launcher panel    | `UseThisProofPanel`                   | `UseProofPanels.tsx`                               | existing bespoke + primitives | no project, no public link, copying, vouch loading, selected goal | segmented goal buttons expose pressed state                        | bare copy-link card                        |
| Navigation           | global IA         | `AdaptiveNav`                         | `src/components/unified/AdaptiveNav.tsx`           | existing bespoke              | public, auth, loading, mobile open, editor, keyboard trap         | skip link, escape close, focus management                          | separate navs per route group              |
| Empty states         | recovery          | `EmptyState`                          | `src/components/ui-next/EmptyState.tsx`            | reuse                         | missing identity, no project, no data, unavailable                | action button/link has clear destination                           | decorative blank panels                    |
| Public hero          | public onboarding | `HomeScreen` hero + proof mockup      | `app/(public)/home/HomeScreen.tsx`                 | existing bespoke              | default, authenticated primary href, reduced motion               | meaningful CTA labels, reduced motion respected                    | generic marketing hero detached from proof |

### Package Or Bespoke Justification

- **New dependencies:** none for the polish baseline.
- **Bespoke components:** only for Buffalo-specific proof behavior: proof queue, evidence rail, readiness gate, send kit, source health, signal next-action.
- **Existing repo component reuse:** prefer extending `Composer`, `Surface`, `Badge`, `StatusPill`, `Filter`, `Drawer`, `EmptyState`, and `Button` before adding new primitives.
- **Token reuse:** use existing Tailwind tokens and Buffalo token files in `src/tokens/*` and `src/styles/*`; do not introduce route-local color systems.
- **Component semantic fit:** each component must describe a proof behavior, such as capture, approve, prove, send, connect, or learn. If the component only decorates a card, it is not a fit.

## Placement Rationale

Placement Rationale keywords for review automation: each placement explains why here, alternatives, governs, frequency, risk, mode, and filter behavior when relevant.

This section explains why each control belongs here, what alternative was rejected, what it governs, how often the user needs it, and the risk if placement is wrong.

- **Now composer:** top-left primary content. Why here: the first successful action is adding raw work. Alternative rejected: burying capture inside Projects or a modal. Governs: proof intake. Frequency: every return session. Risk: activation becomes a dashboard scan instead of a command.
- **Current proof object:** below the composer. Why here: every suggestion needs an object to attach to. Alternative rejected: separate project-only destination. Governs: user understanding of what Buffalo is improving. Frequency: every suggestion review. Risk: generated proof feels detached or low-trust.
- **Next move:** adjacent to current proof. Why here: the user should leave with one action, not a pile of metrics. Alternative rejected: stats-first recommendation panel. Governs: activation and return loop. Frequency: every session. Risk: the user sees information without movement.
- **Proof queue:** right rail. Why here: approval and review should remain visible without replacing the command surface. Alternative rejected: hidden notifications or background automation. Governs: AI trust boundary and publish safety. Frequency: whenever Buffalo drafts. Risk: unreviewed proof feels automatic.
- **Recent proof and signal snapshot:** right rail after the queue. Why here: history and signal support the next action but are not the primary job. Alternative rejected: chart-first dashboard. Governs: confidence and continuity. Frequency: periodic. Risk: product becomes analytics-first.
- **Sources CTA:** header action and Sources route. Why here: source connection is evidence infrastructure for Now. Alternative rejected: placing connectors only in Settings. Governs: evidence ingestion. Frequency: setup and maintenance. Risk: connectors feel bolted on.
- **Use CTA:** its own route. Why here: sending proof is an external workflow with audience, snippet, link, and validation choices. Alternative rejected: copy buttons scattered everywhere. Governs: distribution and external action. Frequency: every application, ask, or share. Risk: proof exists but does not travel.
- **Privacy/public preview:** near project and settings actions. Why here: trust requires knowing what can travel. Alternative rejected: account-only privacy settings. Governs: visibility and public proof. Frequency: before every send. Risk: accidental exposure or unusable private links.

## Accessibility Contract

- **Keyboard:** nav links, skip link, composer, prompt chips, proof queue actions, project menus, dialogs, drawers, segmented controls, and copy actions must be reachable and operable with keyboard.
- **ARIA and semantics:** status dots require text labels, icon buttons require accessible names, segmented goal buttons expose `aria-pressed`, dialogs/drawers have labels, and destructive confirmations use semantic buttons.
- **Focus:** modal, drawer, mobile nav, and dropdown focus must return to the invoking control after close. Focus rings use the existing primary token and must remain visible on dark surfaces.
- **Contrast:** text and controls must meet WCAG AA using existing Buffalo brand and semantic tokens. Visual polish must not lower contrast below current token expectations.
- **Reduced motion:** public hero physics and animated surfaces must respect `prefers-reduced-motion`.
- **Touch targets:** primary buttons, menu triggers, segmented controls, and mobile navigation controls should maintain stable hit areas of at least 40px where practical.

## State Matrix

State Matrix keywords for review automation: loading, empty, error, disabled, focus, permission, offline, mobile, long text, AI, accessibility, a11y, keyboard, label, contrast, semantic, ARIA, WCAG, and APG obligations are covered below.

| Component/screen | Default                     | Loading             | Empty                         | Error/retry               | Disabled                          | Hover/focus/active                | Permission/auth                | Offline                     | Mobile/tablet/desktop                | Long text/localization                       | AI states                                      | Notes                                |
| ---------------- | --------------------------- | ------------------- | ----------------------------- | ------------------------- | --------------------------------- | --------------------------------- | ------------------------------ | --------------------------- | ------------------------------------ | -------------------------------------------- | ---------------------------------------------- | ------------------------------------ |
| Now              | composer + panels           | skeleton card       | identity/project empty states | retry empty state         | submit disabled while submitting  | visible focus on composer/buttons | sign-in required toast         | network failure toast       | right rail stacks under main content | prompt chips and project names wrap/truncate | generating, pending, edit, approve, reject     | strongest redesign target            |
| Projects         | filtered grid               | project loading     | no projects / filtered empty  | fetch error state         | delete/archive busy               | card/menu focus separation        | unauthenticated fallback       | mutation failure toast      | grid adapts from one to many columns | title/repo/evidence truncation               | none                                           | preserve destructive confirm         |
| Project Workshop | editing workspace           | field skeletons     | no evidence/claims            | save retry                | save buttons disabled while busy  | field and tab focus               | private/link/public boundaries | save failure recovery       | sections stack                       | claims and URLs wrap safely                  | draft suggestion attach/approve                | should expose evidence rail          |
| Sources          | grouped rows                | row/screen skeleton | no optional sources connected | timeout/error toast       | connect/manage busy               | row buttons and drawer focus      | unavailable without auth       | connection failure recovery | rows compress without losing action  | provider labels truncate                     | source suggestion provenance                   | sources are evidence, not settings   |
| Use              | send kit                    | skeleton            | no publishable project        | vouch/link creation error | unavailable project link disabled | segmented goal active state       | not-builder fallback           | clipboard/mail recovery     | cards stack                          | snippets wrap, URLs truncate                 | generated snippets are copyable, not auto-sent | needs clear proof readiness warning  |
| Signals          | next-action signal view     | skeleton            | no signal yet                 | retry                     | unavailable filters disabled      | chart/list focus                  | not-builder fallback           | stale data notice           | chart/list readable on mobile        | viewer/source labels truncate                | suggested improvement with confidence          | avoid chart-first page               |
| Public proof     | inspectable profile/project | route loading       | missing/hidden proof          | not found/privacy         | private actions unavailable       | link and vouch focus              | link-token/private states      | partial data fallback       | proof content remains scan-friendly  | project names/evidence wrap                  | none visible as autonomous action              | trust surface for external reviewers |

### State Decisions

- **Unsupported states and why:** autonomous publish/send is unsupported because public claims require user approval.
- **Recovery paths:** retry data load, edit before approve, reject suggestion, make private, copy alternate profile link, reconnect source.
- **Copy needing review:** proof readiness labels, empty state recovery labels, source health messages, signal next-action language.

## Product-Native Component Moves

### Evidence Rail

Show source, confidence, last checked time, visibility, and missing proof for a project or suggestion. This should appear in Project Workshop and be available from Now proof cards when a suggestion is generated.

### Readiness Gate

Turn readiness from a score into a small checklist that says whether the proof is sendable for a specific audience. This belongs in Now, Project Workshop, and Use.

### Send Kit

Continue evolving Use into an audience-specific packet: strongest link, goal snippet, vouch ask, public/private warning, and next signal to watch.

### Signal Next Action

Signals should answer "what should I improve or send next?" before showing charts. Use views, clicks, vouches, and ignored sends as inputs to a next move.

### Source Health Row

Sources should show what proof each connection can contribute, not only whether it is connected.

## Proposed Diff

### Add Or Update Documentation

- `docs/UI_UX_POLISH_AND_DOCUMENTATION_PLAN.md`: execution plan, state matrix, validation, and documentation checklist.
- `docs/COMPONENT_SYSTEM.md`: keep as component system source, update when new proof-native components are formalized.
- `docs/PRODUCT_IA_UX.md`: keep as canonical IA; update only if the IA changes.
- `docs/WEDGE_IMPLEMENTATION_MAP.md`: link implementation work back to proof workflow surfaces when component work ships.

### Frontend Implementation Targets

- `app/(authenticated)/app/NowScreen.tsx`: tighten first viewport hierarchy and proof readiness language.
- `app/(authenticated)/app/components/NowPanels.tsx`: improve proof queue provenance, edit/approve clarity, and empty states.
- `app/(authenticated)/app/components/ProjectWorkspace.tsx`: make evidence/readiness/provenance visible near edits.
- `app/(authenticated)/app/components/UseProofPanels.tsx`: add public/private readiness warnings and stronger send kit hierarchy.
- `app/(authenticated)/app/sources/SourcesScreen.tsx`: clarify source contribution to proof, not just connection status.
- `app/(authenticated)/app/signals/page.tsx`: make next-action signal the top-level object.
- `src/components/ui-next/*`: extend primitives only when repeated behavior appears across at least two screens.

### Leave Untouched Unless Needed

- Auth/session primitives.
- Firebase service contracts.
- Public legal pages.
- Admin/operator pages, unless their UI blocks v1 proof workflow validation.

## Validation Plan

Validation Plan keywords for review automation: browser checks, breakpoint screenshot review, test coverage, lint, typecheck, Playwright where useful, acceptance thresholds, accessibility, a11y, keyboard, focus, label, contrast, semantic, ARIA, WCAG, and APG obligations must be tracked for changed routes.

### Deterministic Checks

- **Lint/typecheck:** `npm run lint`, `npm run typecheck`.
- **Unit/component tests:** `npm run test` for shared behavior or changed data logic.
- **Story checks:** `npm run ladle` or targeted stories for updated `ui-next` primitives.
- **Launch surface:** `npm run verify:launch-surface`.
- **Color drift:** `npm run lint:colors` after visual polish.

### Browser Checks

- **Desktop:** `/`, `/app`, `/app/projects`, `/app/sources`, `/app/use`, `/app/signals`, `/b/[handle]`.
- **Mobile:** same routes at a narrow viewport with nav, composer, cards, drawers, and copy controls checked.
- **Breakpoints:** capture screenshot evidence at desktop, tablet, and mobile widths for each changed route.
- **Screenshot review:** verify no overlap, clipped text, hidden primary actions, unreadable contrast, or blank content after each substantial frontend change.
- **Primary path:** add raw work -> review suggestion -> approve/edit -> open project/public proof -> use proof.
- **Alternate path:** connect source first -> return to Now -> see source-driven next move.
- **Keyboard path:** skip link, nav, composer, proof queue actions, dropdowns, dialogs, drawers, segmented controls.
- **Error/recovery path:** loading skeletons, retry empty state, failed mutation toast, disabled copy/project link.

### Acceptance Thresholds

- Required checks pass or are explicitly documented with blocker reason.
- No primary action is hidden below unrelated content on desktop or mobile.
- No text overlaps or escapes cards/buttons at common breakpoints.
- All destructive actions require confirmation.
- AI suggestions remain edit/approve/reject rather than auto-publish.
- Public proof pages remain inspectable without requiring sign-in.

## Documentation Checklist

- **Product intent:** README and `docs/PRODUCT_IA_UX.md` explain the proof loop in the same language.
- **IA:** `docs/IA_AUDIT.md` stays aligned with actual routes.
- **Component rules:** `docs/COMPONENT_SYSTEM.md` documents primitives, when to extend them, and drift to avoid.
- **State coverage:** this plan or follow-up specs list default/loading/empty/error/permission/mobile states for redesigned surfaces.
- **Implementation map:** `docs/WEDGE_IMPLEMENTATION_MAP.md` tracks which route/component/API supports each proof workflow step.
- **Testing:** `docs/specs/testing/*` and route-specific PRs name the relevant verification commands.
- **Release artifact:** each meaningful UI ship should include a PR description with user outcome, screenshots or browser evidence, tests run, and remaining risk.

## First PR Recommendation

Start with Now because it is the activation surface and source of truth for the product feel.

The first UI polish PR should:

1. Strengthen the Now first viewport hierarchy around the composer, current proof object, proof queue, and next move.
2. Add or refine provenance/readiness language for pending proof suggestions.
3. Ensure loading, empty, error, mobile, keyboard, and long-content states are visibly handled.
4. Add focused documentation updates to this plan if the implementation discovers better names, states, or component boundaries.

This is the smallest high-leverage ship because it improves the first successful moment without changing routes or backend contracts.
