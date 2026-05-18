# UI/UX Redesign Brief

Status: ready for implementation planning
Last updated: 2026-05-18
Design approach: evidence workspace
Primary references: `PRODUCT.md`, `DESIGN.md`, `docs/PRODUCT_IA_UX.md`, `docs/product/DESIGN.md`, `docs/COMPONENT_SYSTEM.md`

## Objective

Prepare the first UI/UX redesign pass around the project loop:

```text
capture -> compile -> repair -> publish -> send -> learn
```

The redesign should make Buffalo feel like a calm evidence workspace, not a dark glass dashboard. Each surface must show the project object, the evidence that supports it, the current trust gap, and the next action.

## First Surfaces

### 1. `/app` Now

Purpose: activation and return-session command surface.

Primary job: the student drops raw work or opens the most important project action.

Required first viewport:

- Composer for raw work, repo, live URL, metric, screenshot note, or project question.
- Current project object or a focused empty state.
- One next project action, not a list of equal-weight tasks.
- Pending project suggestions with provenance and approval controls when present.
- Compact source/signal context only when it changes the next action.

Acceptance criteria:

- The first meaningful action is visible without scrolling on desktop and mobile.
- AI-created or AI-edited content is never framed as final until the user approves it.
- Every pending suggestion shows source/provenance, intended project change, edit/approve/reject controls, and a recovery path.
- No passive stat grid appears above the composer, current project, or next action.
- Empty, loading, error, disabled, permission, offline, reduced-motion, long-text, and mobile states are covered.
- Keyboard users can reach composer, prompt chips, queue actions, navigation, menus, and links in a sensible order.

### 2. `/b/[handle]` Public Profile

Purpose: external reviewer trust surface.

Primary job: help a reviewer decide whether the student's work is worth inspecting.

Required first viewport:

- Builder identity and role in plain language.
- Featured project or project set with evidence density, not generic stats.
- Clear project links and evidence cues.
- Privacy/visibility-safe owner actions only when the owner is viewing.
- Subtle path back to Buffalo without competing with the student's work.

Acceptance criteria:

- A first-time reviewer can understand who this is, what they built, and what to inspect next in under 30 seconds.
- The strongest project artifact is visible before decorative proof or broad profile text.
- Project cards show evidence type, freshness, or readiness in a consistent pattern.
- Owner-only edit or share controls do not appear as public calls to action.
- Empty public profiles explain what is missing without implying fake activity.
- Mobile layout preserves project hierarchy and avoids horizontal overflow.

### 3. `/b/[handle]/[project]` Public Project

Purpose: inspectable project packet.

Primary job: make one project believable.

Required first viewport:

- Project title, short claim, and current visibility/readiness context.
- Live artifact, repo, or strongest evidence link when available.
- What this shows, evidence, outcomes, and provenance arranged by reviewer value.
- Vouch/share actions placed after enough context to earn them.

Acceptance criteria:

- The page answers: what was built, what makes it believable, what evidence supports it, and what to inspect next.
- Evidence is grouped by source type and provenance, not only displayed as links.
- Missing evidence is framed as a trust gap, not as generic incompleteness.
- External links have clear labels and visible focus states.
- Not-found, private, unavailable, loading, and missing-evidence states are designed.
- Screenshots, long URLs, long project names, and long claims do not break layout on mobile.

## Design System Requirements

- Start from credibility workflow primitives: trust, workflow, object identity, structural shell, interaction controls, then visual treatment.
- Use `WorkspaceShell`, `WorkspaceRegion`, `InspectionDrawer`, `Rail`, `Surface`, `Composer`, `Button`, `Badge` or `StatusPill`, `EmptyState`, `Skeleton`, `Input`, `Textarea`, and existing nav primitives before creating new route-local patterns.
- Extend components through slots and semantic variants before adding route-local variants.
- Use semantic surface, text, border, state, and action tokens. Do not add route-local hex palettes.
- Use Buffalo blue for focus, selected state, and primary action only.
- Use success, warning, error, and info only for state meaning.
- Avoid gradient text, side-tab accent borders, decorative glows, decorative glass, bounce/elastic easing, and identical generic card grids.
- Keep motion tied to feedback, state change, reveal, or submit. Respect `prefers-reduced-motion`.

## Credibility Primitive Gaps To Formalize

These are product-native patterns that can become reusable components after they appear in at least two surfaces:

- `CoreObjectFrame`: title, owner/source, timestamps, visibility, evidence count, trust status, strongest artifact, primary action, and review state.
- `WorkspaceShell`: left navigation, central focus region, contextual right rail, composer region, and mobile collapse behavior.
- `InspectionDrawer`: evidence/source/review inspection without losing the current project or queue.
- `EvidenceRow`: dense repeated evidence unit with source, freshness, provenance, visibility, verification state, contribution score, artifact type, reviewer value, and risk state.
- `EvidenceRail`: source, provenance, visibility, last checked time, and contribution to project density.
- `TrustGapCard`: exact missing proof, why it matters, repair action, reviewer consequence, and dismissal or deferral path.
- `ReadinessGate`: audience-specific checklist for recruiter, YC, investor, grant, collaborator, or mentor readiness.
- `SendKit`: strongest link, goal snippet, privacy warning, vouch ask, and signal to watch.
- `SignalNextAction`: what to improve or send next based on views, clicks, vouches, or ignored sends.
- `SourceHealthRow`: what a source can contribute to project evidence, not only connected/disconnected state.
- `ReviewerQuestionList`: likely or actual reviewer questions mapped to claims and evidence.

## Validation Gates

Before a UI/UX redesign PR is ready:

- `npx impeccable detect --json --fast apps/web/app apps/web/src/components apps/web/src/styles apps/web/src/tokens` returns no findings.
- `pnpm --dir apps/web lint:colors` has no app-surface arbitrary radius or suppressed focus warnings. Email-template hardcoded colors may remain if documented in `docs/DESIGN_SYSTEM_DRIFT.md`.
- `pnpm --dir apps/web typecheck` passes.
- Changed routes are checked in browser at desktop and mobile widths.
- Changed routes are checked for keyboard order, focus visibility, loading, empty, error, disabled, permission, and long-content states.
- PR notes include screenshots or browser evidence, tests run, user outcome, and remaining risk.

## First Implementation Slice

Start with `/app` Now because it defines the product feel and activation path.

Slice scope:

1. Rework first viewport hierarchy around composer, current project, project queue, and one next action.
2. Add provenance and approval clarity to pending project suggestions.
3. Convert readiness language from generic score to sendability/trust gaps.
4. Keep Sources, Use, and Signals as supporting links, not equal-weight panels.
5. Verify mobile and keyboard behavior before moving to public surfaces.

Out of scope for the first slice:

- New authenticated routes.
- New marketplace, cohort, or opportunity-first IA.
- New visual effects system.
- New dependencies.
- Backend contract changes unless a missing state cannot be represented with existing data.
