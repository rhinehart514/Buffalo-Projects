# Buffalo Projects — Wedge Implementation Map

**Status:** Implementation planning source of truth
**Last updated:** 2026-05-09
**Companion doc:** `docs/WEDGES.md`
**Primary wedge:** A profile that proves what you built
**Core product surface:** project-backed profile
**Core implementation principle:** keep the external surface simple; make every project internally dense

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
A profile that proves what you built.
```

---

## 2. Operating rule

Every route, component, API, doc, and workflow should answer at least one of:

```text
What did the student build?
What proves it?
What does it say about the student?
What is missing?
How can the student share or reuse it?
```

If a surface does not answer one of these, it is secondary, hidden, or out of scope for the first wedge.

---

## 3. Product surface taxonomy

| Surface type      | Product role         | Wedge-aligned job                          |
| ----------------- | -------------------- | ------------------------------------------ |
| Public profile    | Primary artifact     | Prove the student through projects         |
| Project page/card | Primary content unit | Show what one project proves               |
| Authenticated app | Workbench            | Help the student strengthen proof          |
| Readiness         | Diagnostic layer     | Show missing proof and next action         |
| Share/export      | Distribution layer   | Make proof travel                          |
| Vouches           | Trust multiplier     | Validate specific contribution/outcome     |
| Analytics         | Feedback layer       | Show whether proof is working              |
| Opportunities     | Downstream utility   | Use proof after profile exists             |
| Cohorts           | Expansion layer      | Accelerate proof production                |
| Open source       | Trust/reuse layer    | Make proof credible, copyable, and organic |
| MCP/integrations  | Hidden capture layer | Draft proof from where work happens        |

---

## 4. Route-by-route wedge map

### Public routes

| Route / file                                                           | Current role                 | Wedge-aligned job                                  | Required behavior                                                                                        | Priority |
| ---------------------------------------------------------------------- | ---------------------------- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------- |
| `app/(public)/page.tsx`                                                | Landing metadata + entry     | Sell the profile wedge                             | Metadata and hero should communicate “profile that proves what you built” or an equivalent simple phrase | P0       |
| `app/(public)/home/HomeScreen.tsx`                                     | Landing UI                   | Make the wedge visible in 8 seconds                | Above the fold: familiar object + clear outcome. CTA creates profile, not abstract “platform”            | P0       |
| `/example` / `app/(public)/example/page.tsx`                           | Example surface              | Show the product better than copy                  | Example must show projects, evidence, what-this-proves, milestones, and shareability                     | P0       |
| `/how-it-works`                                                        | Explanation                  | Explain profile → project → proof                  | Should not expand into broad platform language                                                           | P1       |
| `/b/[handle]` / `app/(public)/b/[handle]/page.tsx`                     | Public profile               | Canonical artifact for the wedge                   | Identity should be project-backed. Projects must show proof density. Subtle attribution required         | P0       |
| `/b/[handle]/[project]` / `app/(public)/b/[handle]/[project]/page.tsx` | Public project page          | Canonical project proof page                       | Must answer: what built, evidence, what proves, skills, current ask, source trust                        | P0       |
| `/vouch/[token]`                                                       | Witness form                 | Trust multiplier                                   | Vouch copy must ask about specific contribution/outcome, not generic praise                              | P1       |
| `/opportunities`                                                       | Public opportunity discovery | Downstream use of proof                            | Should frame opportunities as proof-aware. Do not present as generic job board                           | P2       |
| `/cohorts`                                                             | Cohort marketing             | Proof acceleration                                 | Position cohorts as proof sprint, not separate student community                                         | P2       |
| `/legal/privacy`                                                       | Trust surface                | Explain data/privacy expectations                  | Must include how public/private/link-only proof and exports behave                                       | P1       |
| `/legal/terms`                                                         | Trust surface                | Explain user ownership and platform display rights | Keep readable and non-marketing                                                                          | P1       |

### Auth and first-session routes

| Route / file                                        | Current role              | Wedge-aligned job             | Required behavior                                                                  | Priority |
| --------------------------------------------------- | ------------------------- | ----------------------------- | ---------------------------------------------------------------------------------- | -------- |
| `/join` / `app/(auth)/join/page.tsx` + `screen.tsx` | Artifact-first onboarding | First wedge activation        | First prompt should be “What did you build?” Then ask for one thing that proves it | P0       |
| `/signup`                                           | Account creation          | Secondary direct account path | Should route toward first project/profile creation, not an empty dashboard         | P0       |
| `/signin`                                           | Existing-user entry       | Return to proof workbench     | Respect redirect params and return to project/profile work                         | P1       |
| `/linkedin-complete`                                | OAuth completion          | Identity support              | Should be optional; identity should not dominate over project proof                | P2       |

### Authenticated app routes

| Route / file                                                    | Current role             | Wedge-aligned job             | Required behavior                                                                          | Priority |
| --------------------------------------------------------------- | ------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------ | -------- |
| `/app` / `DashboardScreen.tsx` + `components/SoloDashboard.tsx` | Command center           | Next proof action             | Home should show active profile/project and the highest-leverage proof action              | P0       |
| `/app/projects`                                                 | Project list             | Manage proof units            | Show which project is strongest/weakest, not just a list                                   | P0       |
| `/app/projects/new`                                             | Project creation         | Add first proof unit          | Ask what built + one proof item. Avoid complex goals on first pass                         | P0       |
| `/app/projects/[projectId]` / `ProjectWorkspace.tsx`            | Project workbench        | Strengthen one project        | Must expose summary, evidence, milestone, what-this-proves, share/publish state            | P0       |
| `/app/proof`                                                    | Cross-project proof view | Diagnostic layer              | Show missing proof across profile/projects and next best action                            | P1       |
| `/app/log`                                                      | Progress capture         | Retention mechanic            | Turn progress updates into proof/milestones                                                | P1       |
| `/app/profile`                                                  | Identity editing         | Support the proof profile     | Profile identity should support project proof, not replace it                              | P1       |
| `/app/analytics`                                                | Feedback                 | Improve profile after sharing | Analytics should recommend proof improvements, not just show counts                        | P1       |
| `/app/share`                                                    | Share/export workbench   | Make proof travel             | Should expose profile/project links, share copy, QR, and export actions after proof exists | P1       |
| `/app/integrations`                                             | Evidence sources         | Add proof sources             | Frame integrations as evidence sources                                                     | P2       |
| `/app/opportunities`                                            | Downstream outcome       | Use proof externally          | Only valuable after profile/project proof exists                                           | P2       |
| `/app/cohort`                                                   | Proof acceleration       | Structured proof production   | Should create milestones and public proof artifacts                                        | P2       |
| `/app/settings`                                                 | Account/privacy          | Trust and control             | Must clearly expose public/link/private controls                                           | P1       |
| `/admin`                                                        | Internal ops             | Trust/admin layer             | Must remain role-gated and hidden from normal wedge                                        | P1       |
| `/operator`                                                     | Partner/operator surface | Later-stage review            | Hidden/gated; do not market in first wedge                                                 | P3       |

---

## 5. File/domain implementation map

### Core files to align

| File / area                                               | Wedge responsibility                                                             |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `README.md`                                               | Present repo/product as a project-backed profile that proves what students built |
| `docs/WEDGES.md`                                          | Strategic wedge source of truth                                                  |
| `docs/WEDGE_IMPLEMENTATION_MAP.md`                        | Codebase implementation map                                                      |
| `docs/proof-rubric.md`                                    | Open-source/readiness rubric                                                     |
| `examples/*.md`                                           | Copyable proof examples across project types                                     |
| `app/(public)/page.tsx`                                   | Homepage metadata and canonical copy                                             |
| `app/(public)/home/HomeScreen.tsx`                        | Landing UI and CTA behavior                                                      |
| `app/(auth)/join/screen.tsx`                              | First-session “what did you build?” experience                                   |
| `app/(public)/b/[handle]/page.tsx`                        | Public profile artifact                                                          |
| `app/(public)/b/[handle]/[project]/page.tsx`              | Public project proof artifact                                                    |
| `app/(authenticated)/app/DashboardScreen.tsx`             | Authenticated app shell and dashboard routing                                    |
| `app/(authenticated)/app/components/proof-model.ts`       | Readiness, proof statements, application assets, interview defense               |
| `app/(authenticated)/app/components/ProjectWorkspace.tsx` | Project proof workbench                                                          |
| `app/(authenticated)/app/components/SoloDashboard.tsx`    | Next proof action command center                                                 |
| `src/types/accelerator.ts`                                | Current domain model; should gradually gain proof-domain clarity                 |
| `src/services/projectService.ts`                          | Project CRUD, privacy, share token, proof fields                                 |
| `src/services/vouchService.ts`                            | Trust multiplier logic                                                           |
| `src/services/workEntryService.ts`                        | Evidence/progress capture                                                        |
| `src/services/milestoneService.ts`                        | Progress timeline/proof timeline                                                 |
| `app/api/builder/projects/route.ts`                       | Authenticated project create/list API                                            |
| `app/api/builder/projects/[projectId]/route.ts`           | Authenticated project read/update/delete API                                     |
| `app/api/builder/projects/github-import/route.ts`         | GitHub import as evidence/project capture                                        |
| `app/api/github/repos/route.ts`                           | GitHub as evidence source, not the wedge                                         |
| `app/api/analytics/views/route.ts`                        | Profile/project view signal collection                                           |
| `app/api/analytics/clicks/route.ts`                       | Share/click signal collection                                                    |
| `scripts/assert-launch-surface.mjs`                       | Guard against premature B2B/placeholder launch surfaces                          |

### Naming guidance

Avoid introducing more broad “accelerator” naming for wedge-critical new code.

Prefer:

```text
proof
project-proof
evidence
readiness
profile-proof
distribution-asset
```

Accept legacy names where migration would be distracting.

---

## 6. Copy system

### Primary public copy

| Surface            | Copy                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Landing headline   | `A profile that proves what you built.`                                                                                        |
| Landing subhead    | `Buffalo Projects helps students turn projects, progress, evidence, and outcomes into a profile people can inspect and share.` |
| Primary CTA        | `Create your profile`                                                                                                          |
| Secondary CTA      | `View example`                                                                                                                 |
| Product prompt     | `What did you build?`                                                                                                          |
| Proof prompt       | `Add one thing that proves it.`                                                                                                |
| Post-publish       | `Your profile is live. Add one more proof item to make it stronger.`                                                           |
| Footer attribution | `Built on Buffalo Projects · Create your own project-backed profile`                                                           |

### Copy rules

Use:

```text
profile
project
proof
evidence
milestone
what this proves
skills demonstrated
ready to send
missing proof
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
Add one thing that proves this project exists.
```

---

## 7. Component requirements

### Public profile

Required sections:

```text
identity
featured / recent projects
proof summary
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
what-this-proves snippet
evidence chips
latest milestone or updated timestamp
primary CTA
privacy indicator for owner
```

### Project proof page

Required sections:

```text
project hero
what this proves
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
edit what-this-proves
set privacy
preview public page
copy share link
export proof.md
view next missing proof
```

### Readiness panel

Required dimensions:

```text
clarity
evidence
specificity
recency
skill proof
outcome proof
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

The implementation goal is not immediate schema churn. It is clearer proof-domain behavior.

### Project should act as the main proof unit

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
proof statements
skill evidence
application assets
privacy
share token
milestones
vouches
analytics events
```

### Future proof-domain abstraction

Create later if needed:

```ts
interface ProjectProof {
  builder: Builder;
  project: Project;
  evidence: WorkEntry[];
  milestones: Milestone[];
  vouches: Vouch[];
  proofStatements: string[];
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
| `/api/builder/projects`               | Support project create/list, including first proof unit capture     |
| `/api/builder/projects/[projectId]`   | Support project edit/publish/privacy/proof fields                   |
| `/api/builder/projects/github-import` | Treat GitHub import as evidence capture, not the core wedge         |
| `/api/github/*`                       | Treat GitHub as evidence source, not core wedge                     |
| `/api/vouch/*`                        | Attach vouches to contribution/outcome/project context              |
| `/api/analytics/*`                    | Track whether proof is working                                      |
| `/api/opportunities/*`                | Downstream only; proof-aware, not generic job-board logic           |

### New or future APIs

| API                                                 | Purpose                                  | Priority                  |
| --------------------------------------------------- | ---------------------------------------- | ------------------------- |
| `/api/builder/projects/[projectId]/export/proof-md` | Generate `proof.md` export               | P1                        |
| `/api/builder/projects/[projectId]/readiness`       | Return project readiness                 | P1 if not already covered |
| `/api/builder/projects/[projectId]/share-copy`      | Return share/resume/mentor snippets      | P1                        |
| `/api/builder/projects/[projectId]/readme-snippet`  | Technical README proof snippet           | P2                        |
| `/api/builder/projects/[projectId]/proof-type`      | Classify or update project proof grammar | P2                        |

---

## 10. Analytics events

Analytics should measure activation, quality, sharing, and retention.

### Activation events

```text
profile_create_started
profile_created
first_project_started
project_created
proof_item_added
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
proof_md_exported
readme_snippet_copied
vouch_requested
vouch_completed
```

### Retention events

```text
second_project_added
second_proof_item_added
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

Do not optimize for GitHub stars as a primary business metric. Stars are secondary. Published profiles and externally used proof are primary.

---

## 11. Privacy and trust requirements

Buffalo is a proof product. Trust failures damage the wedge.

### Rules

```text
No proof publishes without explicit user action.
Private proof must not leak through HTML, JSON, metadata, OG images, exports, or search.
Link-only proof requires exact token access.
AI/MCP-generated proof must default to draft.
User can hide/remove proof items.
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

For private profiles/projects, prefer server-side authorization before constructing sensitive payloads. Client-only privacy gates should not be the final trust model for sensitive proof.

---

## 12. Open-source implementation surface

Open source supports the wedge only if it makes the single-user profile more credible, reusable, or trusted.

### Add now

```text
docs/proof-rubric.md
examples/software-project.md
examples/research-project.md
examples/design-project.md
examples/ai-workflow-project.md
examples/business-project.md
examples/community-project.md
```

### Product features to add

```text
Copy proof.md
Download proof.md
Copy README proof snippet
```

### Delay

```text
standalone proof schema repo
CLI
MCP server as public GTM
GitHub Action
template marketplace
club proof walls
institutional reviewer tools
```

---

## 13. Test plan

### Unit tests

Test proof model helpers:

```text
deriveProofStatements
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
project with GitHub → technical proof strong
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
proof export respects privacy
vouch token rejects expired/redeemed tokens
project creation can produce first proof unit
GitHub import defaults private
```

### E2E tests

Critical flows:

```text
landing → create profile → add project → publish profile
join flow asks “What did you build?”
public profile shows project proof sections
project page shows what-this-proves and evidence
profile share button copies link
profile footer attribution visible to external viewer
owner sees empty states; external viewer does not
proof.md export contains project summary/evidence/profile link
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
4. Project cards include “what this proves.”
5. Public profile and project pages include subtle Buffalo attribution.
6. Share flow is obvious after publish.
7. Private/link-only proof does not leak.
8. Example profile demonstrates the desired output.

### P1 — Add density and reuse

1. Add `docs/proof-rubric.md`.
2. Add example proof files under `examples/`.
3. Add `proof.md` export.
4. Add README proof snippet generator.
5. Improve readiness diagnostics.
6. Add mentor/resume/application share snippets after profile exists.
7. Add analytics recommendations, not just counts.
8. Add vouch request flow tied to specific project contribution/outcome.

### P2 — Adaptation and expansion

1. Add project-type-specific proof sections.
2. Add deeper interview defense.
3. Add richer share/OG cards.
4. Add opportunity-readiness only after proof is strong.
5. Add cohort proof acceleration.
6. Add integration/MCP capture when base profile loop is proven.

### P3 — Platform

1. Standalone proof schema.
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
The project says what it proves.
The profile can be shared.
An external viewer understands the student’s work in under 30 seconds.
The student knows one next proof item to add.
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
Does this help one student create, strengthen, share, or reuse proof from a project?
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
