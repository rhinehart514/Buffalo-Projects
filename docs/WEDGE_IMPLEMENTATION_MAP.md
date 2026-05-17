# Buffalo Projects — Wedge Implementation Map

**Status:** Implementation planning source of truth
**Last updated:** 2026-05-16
**Companion doc:** `docs/WEDGES.md`
**Primary wedge:** Turn your real student projects into dense, sendable pages that make people actually believe you built something.
**Core product surface:** compressed project workflow
**Core implementation principle:** keep the first workflow simple; make every project internally dense

---

## 1. Purpose

`docs/WEDGES.md` defines the strategic wedge.

This document translates that wedge into the product/codebase surface area:

```text
wedge strategy
→ route behavior
→ component requirements
→ copy rules
→ data/model implications
→ analytics events
→ privacy/security requirements
→ tests
→ backlog
```

The goal is to prevent the codebase from drifting into:

```text
portfolio template
student LinkedIn
job board
cohort-first product
generic AI career tool
open-source protocol too early
```

The codebase should instead converge toward:

```text
Drop a project → make it dense → publish → send → improve from signals.
```

---

## 2. Operating rule

Every route, component, API, doc, and workflow should answer at least one of:

```text
What did the student build?
What evidence makes it believable?
What does it say about the student?
What is missing?
Where should the project page be sent?
What signal should improve it next?
```

If a surface does not answer one of these, it is secondary, hidden, or out of scope for the first wedge.

---

## 3. Product surface taxonomy

| Surface type      | Product role         | Wedge-aligned job                                          |
| ----------------- | -------------------- | ---------------------------------------------------------- |
| Public profile    | Primary artifact     | Make the student credible through projects                 |
| Project page/card | Primary content unit | Show what one project demonstrates                         |
| Authenticated app | Project workflow     | Capture, strengthen, publish, and send projects            |
| Project density   | Compression layer    | Show missing evidence and next action                      |
| Share/export      | Distribution layer   | Route project pages toward concrete goals                  |
| Vouches           | Trust multiplier     | Validate specific contribution/outcome                     |
| Analytics         | Feedback layer       | Show whether project is working                            |
| Opportunities     | Project routing      | Use projects after profile exists                          |
| Cohorts           | Project acceleration | Create milestones, outcomes, vouches, and project velocity |
| Open source       | Trust/reuse layer    | Make project standards credible, copyable, and organic     |
| MCP/integrations  | Hidden capture layer | Draft project context from where work happens              |

---

## 4. Route-by-route wedge map

### Public routes

| Route / file                                                           | Current role                 | Wedge-aligned job                                  | Required behavior                                                                                                                | Priority |
| ---------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | -------- |
| `apps/web/app/(public)/page.tsx`                                       | Landing metadata + entry     | Sell the project workflow                          | Metadata and hero should communicate “turn your real student projects into dense, sendable pages” or an equivalent simple phrase | P0       |
| `apps/web/app/(public)/home/HomeScreen.tsx`                            | Landing UI                   | Make the workflow visible in 8 seconds             | Above the fold: familiar artifact + clear workflow outcome. CTA starts project capture                                           | P0       |
| `/example` / `apps/web/app/(public)/example/page.tsx`                  | Example surface              | Show the product better than copy                  | Example must show projects, evidence, what-this-shows, milestones, and shareability                                              | P0       |
| `/how-it-works`                                                        | Explanation                  | Explain capture → project → send                   | Should present the platform as one compressed workflow                                                                           | P1       |
| `/b/[handle]` / `apps/web/app/(public)/b/[handle]/page.tsx`            | Public profile               | Canonical artifact for the wedge                   | Identity should be project-backed. Projects must show project density. Subtle attribution required                               | P0       |
| `/b/[handle]/[project]` / `apps/web/app/(public)/b/[handle]/[project]/page.tsx` | Public project page          | Canonical project page                             | Must answer: what was built, evidence, what it shows, skills, current ask, source trust                                          | P0       |
| `/vouch/[token]`                                                       | Witness form                 | Trust multiplier                                   | Vouch copy must ask about specific contribution/outcome, not generic praise                                                      | P1       |
| `/opportunities`                                                       | Public opportunity discovery | Downstream use of project                          | Should frame opportunities as project-aware. Do not present as generic job board                                                 | P2       |
| `/cohorts`                                                             | Cohort marketing             | Project acceleration                               | Position cohorts as project sprint, not separate student community                                                               | P2       |
| `/legal/privacy`                                                       | Trust surface                | Explain data/privacy expectations                  | Must include how public/private/link-only project and exports behave                                                             | P1       |
| `/legal/terms`                                                         | Trust surface                | Explain user ownership and platform display rights | Keep readable and non-marketing                                                                                                  | P1       |

### Auth and first-session routes

| Route / file                                        | Current role              | Wedge-aligned job             | Required behavior                                                           | Priority |
| --------------------------------------------------- | ------------------------- | ----------------------------- | --------------------------------------------------------------------------- | -------- |
| `/join` / `apps/web/app/(auth)/join/page.tsx` + `screen.tsx` | Artifact-first onboarding | First wedge activation        | First prompt should be “What did you build?” Then ask for one evidence item | P0       |
| `/signup`                                           | Account creation          | Secondary direct account path | Should route toward Now or first project creation, not an empty surface     | P0       |
| `/signin`                                           | Existing-user entry       | Return to project workbench   | Respect redirect params and return to project/profile work                  | P1       |
| `/linkedin-complete`                                | OAuth completion          | Identity support              | Should be optional; identity should not dominate over project density       | P2       |

### Authenticated app routes

| Route / file                                         | Current role             | Wedge-aligned job         | Required behavior                                                                            | Priority |
| ---------------------------------------------------- | ------------------------ | ------------------------- | -------------------------------------------------------------------------------------------- | -------- |
| `/app` / `NowScreen.tsx`                             | Command surface          | Next project action       | Home should center project input, suggestions, sources, and the highest-leverage next action | P0       |
| `/app/projects`                                      | Project list             | Manage project units      | Show which project is strongest/weakest, not just a list                                     | P0       |
| `/app/projects/new`                                  | Project creation         | Add first project unit    | Ask what built + one evidence item. Avoid complex goals on first pass                        | P0       |
| `/app/projects/[projectId]` / `ProjectWorkspace.tsx` | Project workbench        | Strengthen one project    | Must expose summary, evidence, milestone, what-this-shows, share/publish state               | P0       |
| `/app/sources`                                       | Sources                  | Add project sources       | Frame MCP and integrations as evidence sources that feed Now                                 | P1       |
| `/app/use`                                           | Use project              | Make project pages travel | Package profile/project links for vouches, opportunities, cohorts, and direct sends          | P1       |
| `/app/signals`                                       | Signals                  | Improve project after use | Signals should recommend project improvements, not just show counts                          | P1       |
| `/app/settings`                                      | Account/privacy          | Trust and control         | Must clearly expose public/link/private controls                                             | P1       |
| `/admin`                                             | Internal ops             | Trust/admin layer         | Must remain role-gated and hidden from normal wedge                                          | P1       |
| `/operator`                                          | Partner/operator surface | Later-stage review        | Hidden/gated; do not market in first wedge                                                   | P3       |

---

## 5. File/domain implementation map

### Core files to align

| File / area                                               | Wedge responsibility                                                                |
| --------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `README.md`                                               | Present repo/product as a compressed project workflow with project-backed artifacts |
| `docs/WEDGES.md`                                          | Strategic wedge source of truth                                                     |
| `docs/WEDGE_IMPLEMENTATION_MAP.md`                        | Codebase implementation map                                                         |
| `docs/project-density-rubric.md`                          | Open-source density rubric                                                          |
| `examples/*.md`                                           | Copyable project examples across project types                                      |
| `apps/web/app/(public)/page.tsx`                          | Homepage metadata and canonical copy                                                |
| `apps/web/app/(public)/home/HomeScreen.tsx`               | Landing UI and CTA behavior                                                         |
| `apps/web/app/(auth)/join/screen.tsx`                     | First-session “what did you build?” experience                                      |
| `apps/web/app/(public)/b/[handle]/page.tsx`               | Public profile artifact                                                             |
| `apps/web/app/(public)/b/[handle]/[project]/page.tsx`     | Public project artifact                                                             |
| `apps/web/app/(authenticated)/app/NowScreen.tsx`          | Authenticated command surface                                                       |
| `apps/web/app/(authenticated)/app/components/proof-model.ts` | Density, project statements, application assets, interview defense               |
| `apps/web/app/(authenticated)/app/components/ProjectWorkspace.tsx` | Project workbench                                                           |
| `apps/web/app/(authenticated)/app/components/NowPanels.tsx` | Next project action command center                                                |
| `apps/web/src/types/accelerator.ts`                       | Current domain model; should gradually gain project-domain clarity                  |
| `apps/web/src/services/projectService.ts`                 | Project CRUD, privacy, share token, project fields                                  |
| `apps/web/src/services/vouchService.ts`                   | Trust multiplier logic                                                              |
| `apps/web/src/services/workEntryService.ts`               | Evidence/progress capture                                                           |
| `apps/web/src/services/milestoneService.ts`               | Progress timeline/project timeline                                                  |
| `apps/web/app/api/builder/projects/route.ts`              | Authenticated project create/list API                                               |
| `apps/web/app/api/builder/projects/[projectId]/route.ts`  | Authenticated project read/update/delete API                                        |
| `apps/web/app/api/builder/projects/github-import/route.ts` | GitHub import as evidence/project capture                                           |
| `apps/web/app/api/github/repos/route.ts`                  | GitHub as evidence source, not the wedge                                            |
| `apps/web/app/api/analytics/views/route.ts`               | Profile/project view signal collection                                              |
| `apps/web/app/api/analytics/clicks/route.ts`              | Share/click signal collection                                                       |
| `apps/web/scripts/assert-launch-surface.mjs`              | Guard against premature B2B/placeholder launch surfaces                             |

### Naming guidance

Avoid broad student-startup accelerator naming for wedge-critical new code.

“Project accelerator” is allowed when the surface still centers the project workflow: capture work, make projects dense, send the strongest link, and improve from signals.

Prefer:

```text
project
project-page
evidence
project-density
profile-project
distribution-asset
```

Accept legacy names where migration would be distracting.

---

## 6. Copy system

### Primary public copy

| Surface            | Copy                                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing headline   | `Turn your real student projects into dense, sendable pages that make people actually believe you built something.`                             |
| Landing subhead    | `Drop a project. Buffalo structures the evidence, milestones, and outcomes, diagnoses density gaps, publishes the page, and helps you send it.` |
| Primary CTA        | `Drop a project`                                                                                                                                |
| Secondary CTA      | `View example`                                                                                                                                  |
| Product prompt     | `What did you build?`                                                                                                                           |
| Project prompt     | `Add one piece of evidence.`                                                                                                                    |
| Post-publish       | `Your project page is live. Send the strongest link or add one more evidence item.`                                                             |
| Footer attribution | `Built on Buffalo Projects · Create projects you can send`                                                                                      |

### Copy rules

Use:

```text
profile
project
project page
evidence
milestone
what this shows
skills demonstrated
ready to send
missing evidence
share
export
```

Avoid:

```text
supercharge
unlock your potential
AI-powered platform
student LinkedIn
portfolio builder
career operating system
community of innovators
badge collection
marketplace
```

### Empty-state rules

Empty states should always be actionable.

Bad:

```text
Nothing here yet.
```

Good:

```text
Add one thing that shows this project exists.
```

---

## 7. Component requirements

### Public profile

Required sections:

```text
identity
featured / recent projects
project summary
project cards
milestone journey
evidence/source signals
vouches if present
current ask / contact
share controls
subtle Buffalo attribution
```

### Project card

Every project card should answer:

```text
What was built?
What does it prove?
What evidence exists?
What changed recently?
What should a viewer click?
```

Minimum card fields:

```text
title
one-liner
stage/status
what-this-shows snippet
evidence chips
latest milestone or updated timestamp
primary CTA
privacy indicator for owner
```

### Project page

Required sections:

```text
project hero
what this shows
evidence
milestones
skills demonstrated
source/provenance labels
current ask
share/contact actions
```

### Project workspace

Required owner-only functions:

```text
edit project summary
add evidence
add milestone
edit what-this-shows
set privacy
preview public page
copy share link
export project.md
view next missing project
```

### Readiness panel

Required dimensions:

```text
clarity
evidence
specificity
recency
skill project
outcome project
external validation
application readiness
```

Labels:

```text
Strong
Medium
Missing
```

No gamified point/badge language.

---

## 8. Data/model implications

The current model already contains most needed primitives:

```text
Builder
Project
Milestone
WorkEntry
Vouch
ReadinessSnapshot
DistributionAsset
ApplicationAsset
Opportunity
OpportunityApplication
```

The implementation goal is not immediate schema churn. It is clearer project-domain behavior.

### Project should act as the main project unit

Project should support:

```text
title
one-liner/description
stage
category/type
role
project URL
GitHub URL
evidence bindings
project statements
skill evidence
application assets
privacy
share token
milestones
vouches
analytics events
```

### Future project-domain abstraction

Create later if needed:

```ts
interface ProjectProject {
  builder: Builder;
  project: Project;
  evidence: WorkEntry[];
  milestones: Milestone[];
  vouches: Vouch[];
  projectStatements: string[];
  skillEvidence: SkillEvidence[];
  readiness: ReadinessItem[];
  applicationAssets: ApplicationAssets;
  shareAssets: DistributionAsset[];
}
```

This should be an aggregation/service object first, not necessarily a new Firestore collection.

---

## 9. API requirements

### Existing APIs to align

| API area                              | Required wedge behavior                                             |
| ------------------------------------- | ------------------------------------------------------------------- |
| `/api/builder`                        | Create/update builder profile without dumping user into empty state |
| `/api/builder/projects`               | Support project create/list, including first project unit capture   |
| `/api/builder/projects/[projectId]`   | Support project edit/publish/privacy/project fields                 |
| `/api/builder/projects/github-import` | Treat GitHub import as evidence capture, not the core wedge         |
| `/api/github/*`                       | Treat GitHub as evidence source, not core wedge                     |
| `/api/vouch/*`                        | Attach vouches to contribution/outcome/project context              |
| `/api/analytics/*`                    | Track whether project is working                                    |
| `/api/opportunities/*`                | Downstream only; project-aware, not generic job-board logic         |

### New or future APIs

| API                                                   | Purpose                                     | Priority                  |
| ----------------------------------------------------- | ------------------------------------------- | ------------------------- |
| `/api/builder/projects/[projectId]/export/project-md` | Generate `project.md` export                | P1                        |
| `/api/builder/projects/[projectId]/readiness`         | Return project readiness                    | P1 if not already covered |
| `/api/builder/projects/[projectId]/share-copy`        | Return share/resume/mentor snippets         | P1                        |
| `/api/builder/projects/[projectId]/readme-snippet`    | Technical README project snippet            | P2                        |
| `/api/builder/projects/[projectId]/project-type`      | Classify or update project template grammar | P2                        |

---

## 10. Analytics events

Analytics should measure activation, quality, sharing, and retention.

### Activation events

```text
profile_create_started
profile_created
first_project_started
project_created
project_item_added
profile_published
time_to_first_project
time_to_first_publish
```

### Share/distribution events

```text
profile_link_copied
project_link_copied
share_card_generated
qr_generated
profile_shared
project_shared
attribution_clicked
external_viewer_landed
```

### Quality events

```text
what_this_proves_added
milestone_added
evidence_added
skill_evidence_added
project_md_exported
readme_snippet_copied
vouch_requested
vouch_completed
```

### Retention events

```text
second_project_added
second_project_item_added
readiness_viewed
readiness_improved
analytics_viewed
project_updated_after_view
```

### Downstream events

```text
application_copy_generated
interview_defense_viewed
opportunity_saved
opportunity_applied
```

Do not optimize for GitHub stars as a primary business metric. Stars are secondary. Published profiles and externally used project are primary.

---

## 11. Privacy and trust requirements

Buffalo is a project product. Trust failures damage the wedge.

### Rules

```text
No project publishes without explicit user action.
Private project must not leak through HTML, JSON, metadata, OG images, exports, or search.
Link-only project requires exact token access.
AI/MCP-generated project must default to draft.
User can hide/remove project items.
Evidence source labels should be visible where useful.
Private repo contents should never be exposed by default.
Vouch forms should validate token expiry/redeem state.
Analytics should not expose invasive viewer details to students.
```

### Required privacy states

```text
private
link-only
public
encrypted where supported
```

### Special note

For private profiles/projects, prefer server-side authorization before constructing sensitive payloads. Client-only privacy gates should not be the final trust model for sensitive project.

---

## 12. Open-source implementation surface

Open source supports the wedge only if it makes the single-user profile more credible, reusable, or trusted.

### Add now

```text
docs/project-rubric.md
examples/software-project.md
examples/research-project.md
examples/design-project.md
examples/ai-workflow-project.md
examples/business-project.md
examples/community-project.md
```

### Product features to add

```text
Copy project.md
Download project.md
Copy README project snippet
```

### Delay

```text
standalone project schema repo
CLI
MCP server as public GTM
GitHub Action
template marketplace
club project walls
institutional reviewer tools
```

---

## 13. Test plan

### Unit tests

Test project model helpers:

```text
deriveProjectStatements
deriveReadiness
nextBestAction
deriveGoalReadiness
deriveApplicationAssets
deriveInterviewDefensePack
```

Expected cases:

```text
project with no evidence → missing evidence
project with demo → evidence strong/medium
project with GitHub → technical project strong
project with vouch → external validation strong
project public/link → application readiness medium/strong
private project → not share-ready
```

### Route/API tests

Required:

```text
project privacy update validates allowed values
link-only project requires exact token
private project metadata does not leak
project export respects privacy
vouch token rejects expired/redeemed tokens
project creation can produce first project unit
GitHub import defaults private
```

### E2E tests

Critical flows:

```text
landing → create profile → add project → publish profile
join flow asks “What did you build?”
public profile shows project page sections
project page shows what-this-shows and evidence
profile share button copies link
profile footer attribution visible to external viewer
owner sees empty states; external viewer does not
project.md export contains project summary/evidence/profile link
analytics zero-state does not feel broken
```

### Visual/accessibility checks

```text
public profile mobile layout
project card density without clutter
share modal accessible
QR/share buttons accessible
readiness labels readable
footer attribution visible but not distracting
```

---

## 14. P0/P1/P2 backlog

### P0 — Align core wedge

1. Homepage/landing copy reflects profile wedge.
2. `/join` and first project creation ask “What did you build?”
3. Public profile is clearly project-backed.
4. Project cards include “what this shows.”
5. Public profile and project pages include subtle Buffalo attribution.
6. Share flow is obvious after publish.
7. Private/link-only project does not leak.
8. Example profile demonstrates the desired output.

### P1 — Add density and reuse

1. Add `docs/project-rubric.md`.
2. Add example project files under `examples/`.
3. Add `project.md` export.
4. Add README project snippet generator.
5. Improve readiness diagnostics.
6. Add mentor/resume/application share snippets after profile exists.
7. Add analytics recommendations, not just counts.
8. Add vouch request flow tied to specific project contribution/outcome.

### P2 — Adaptation and expansion

1. Add project-type-specific project sections.
2. Add deeper interview defense.
3. Add richer share/OG cards.
4. Add opportunity-readiness only after project is strong.
5. Add cohort project acceleration.
6. Add integration/MCP capture when base profile loop is proven.

### P3 — Platform

1. Standalone project schema.
2. CLI.
3. GitHub Action.
4. MCP server public release.
5. Institution/reviewer dashboards.
6. Partner/opportunity-owner workflows.

---

## 15. Definition of done for wedge alignment

A release is wedge-aligned when:

```text
A new student can create a profile.
They can add one project.
The project says what it shows.
The profile can be shared.
An external viewer understands the student’s work in under 30 seconds.
The student knows one next project item to add.
The profile creates a subtle path back to Buffalo Projects.
```

A release is not wedge-aligned if it mainly adds:

```text
more dashboard surface
generic AI chat
job-board browsing
social/community feeds
cohort/admin complexity
MCP/protocol infrastructure
without improving the project-backed profile
```

---

## 16. Contributor guidance

Before adding a feature, answer:

```text
Does this help one student create, strengthen, share, or reuse project from a project?
```

If yes, proceed.

If no, it is probably:

```text
too early
downstream
admin-only
or outside the first wedge
```

Use `docs/WEDGES.md` for strategy and this document for implementation alignment.
