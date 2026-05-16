# Buffalo Project Platform Release Arc

**Status:** Active release plan
**Date:** 2026-05-11
**Market claim:** Turn your real student projects into dense, sendable pages that make people actually believe you built something.
**Public posture:** Open-source project accelerator.
**Release type:** Workflow compression platform release

## Why This Release

Buffalo already has the pieces of a platform: profiles, project pages, readiness, vouches, share assets, analytics, cohorts, opportunities, open-source trust surfaces, and private operator surfaces.

This release makes those pieces read as one workflow:

```text
Capture work
→ Structure project
→ Diagnose gaps
→ Publish the page
→ Send it toward a goal
→ Improve from signals
```

The release should not announce a broad feature bundle. It should show one compressed motion from scattered work to sendable project.

## Narrative

### Public headline

Turn your real student projects into dense, sendable pages that make people actually believe you built something.

### Supporting copy

Buffalo Projects is an open-source project accelerator that helps students capture projects, evidence, milestones, vouches, and outcomes, then turns them into project-backed profiles, project pages, application assets, and share links.

### Internal product frame

The profile is the artifact. The project workflow is the platform.

## PR Sequence

### PR 1 — Platform Narrative Reset

**Product Change:** Reframe Buffalo from a profile wedge to a compressed project workflow while preserving the public profile as the primary artifact.

**User Capability:** Users understand that Buffalo is not just a page builder; it helps them capture, improve, publish, send, and learn from project.

**Scope:**

- Update homepage, metadata, README, PRD, product direction, wedge docs, how-it-works, cohorts, and opportunities copy.
- Reframe cohorts as project acceleration.
- Reframe opportunities as project routing.
- Keep first-session language concrete and non-platform-heavy.

**Explicitly exclude:**

- New pricing.
- New enterprise or institution claims.
- New protocol, CLI, or MCP public positioning.

**Wedge Movement:** Surface, density, distribution.

**Demo Project:** Homepage and how-it-works screenshots showing the new workflow claim.

**GTM Classification:** Product PR.

**Feedback Question:** Do new users understand Buffalo as a workflow that gets project ready to send?

**Next PR:** Compress the first project workflow.

### PR 2 — First Project Workflow Compression

**Product Change:** Make `/join` and `/app/projects/new` feel like one guided path from raw project input to project page.

**User Capability:** A user can start with a repo, URL, doc, workflow, or description and end with a structured project page with next action.

**Scope:**

- Tighten first-step copy around project workflow.
- Create clearer success states after publish or draft.
- Make generated preview language say project page, not generic profile.
- Route users toward readiness, send, or vouch after creation.

**Explicitly exclude:**

- Full AI rewrite of the project parser.
- New multi-step onboarding.
- Project-type-specific grammar beyond copy and next-action framing.

**Wedge Movement:** Velocity, friction, trust.

**Demo Project:** Screen recording from `/join` to project readiness.

**GTM Classification:** Product PR.

**Feedback Question:** Can a first-time user reach a sendable project object without understanding the whole platform?

**Next PR:** Build goal-based send states.

### PR 3 — Project Studio Command Center

**Product Change:** Reframe `/app` as Project Workflow, not a dashboard.

**User Capability:** Returning users see the next project action: create packet, fix gap, send project, or improve from signals.

**Scope:**

- Update dashboard command copy.
- Keep readiness and missing project visible.
- Make the assistant rail describe missing project, send target, and next action.
- Preserve current data model.

**Explicitly exclude:**

- New dashboard widgets.
- Admin/operator expansion.
- Cohort-first IA.

**Wedge Movement:** Retention, density, friction.

**Demo Project:** Authenticated `/app` screenshot for no-project, in-progress, and ready-to-send states.

**GTM Classification:** Internal PR unless paired with PR 2.

**Feedback Question:** Does the app tell the user exactly what to do next?

**Next PR:** Send-to-goal flow.

### PR 4 — Goal-Based Project Distribution

**Product Change:** Make sharing goal-aware: mentor, internship, grant, collaborators, users, or demo day.

**User Capability:** Users can choose where the project is going and copy a link/snippet suited to that goal.

**Scope:**

- Extend share kit copy and IA around strongest project link.
- Use existing application assets and readiness logic.
- Make analytics copy connect opens/clicks/replies to next project improvements.

**Explicitly exclude:**

- Full campaign automation.
- New outbound email sending.
- Partner matching.

**Wedge Movement:** Distribution, trust, retention.

**Demo Project:** Share page showing strongest link, goal snippet, vouch request, and signal loop.

**GTM Classification:** Product PR.

**Feedback Question:** Which send goal produces the highest open/click/vouch rate?

**Next PR:** Platform release package.

### PR 5 — Release Package And Project Artifact

**Product Change:** Package the platform release as a visible before/after.

**User Capability:** New users and reviewers can understand the full project workflow in under 90 seconds.

**Scope:**

- Add launch notes/changelog.
- Produce demo script.
- Update example profile link/copy.
- Define rollout and rollback criteria.

**Explicitly exclude:**

- Paid launch.
- Institution-wide claims.
- Public protocol claims.

**Wedge Movement:** Distribution, surface, trust.

**Demo Project:** Founder demo: paste project, produce project page, fix readiness, publish, send strongest link.

**GTM Classification:** Narrative PR.

**Feedback Question:** Does the release create a clear before/after that users repeat back accurately?

### PR 6 — Open Source Trust Layer

**Product Change:** Make the public repo support the hosted project accelerator without promising a premature protocol.

**User Capability:** Contributors and reviewers can inspect the project rubric, examples, governance, security posture, and roadmap.

**Scope:**

- Root contribution and governance docs.
- Public roadmap for trust layer, contributor platform, and later protocol/tooling.
- Issue/PR templates that protect the project workflow and reject fake FOMO.
- README language that separates hosted product from open-source project infrastructure.

**Explicitly exclude:**

- Public operator attention.
- CLI, GitHub Action, MCP, or protocol launch.
- Self-hosting claims for private production workflows.

## Rollout Gate

Ship the narrative publicly only when:

- `npm run typecheck` passes.
- `npm run lint` passes.
- `/`, `/how-it-works`, `/join`, `/app`, `/app/projects/new`, `/app/use`, and `/app/signals` all use the same workflow language.
- The demo can be explained in one sentence: paste project, get project, send link.
- Public project visibility uses real builders or clearly labeled examples.
- Operator attention remains private until real partners exist.
- The repo has `LICENSE`, `SECURITY.md`, `CONTRIBUTING.md`, `GOVERNANCE.md`, `ROADMAP.md`, issue templates, and the project rubric.

## What Waits

- Public project graph language.
- MCP, CLI, GitHub Action, and protocol positioning.
- Employer, university, and partner launches.
- Automated campaign sending.
- Pricing changes.
