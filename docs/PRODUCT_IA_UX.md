# Buffalo Projects — Product IA / VA / UI / UX Blueprint

**Version:** 1.0  
**Last updated:** 2026-05-01  
**Status:** Product architecture blueprint  
**Primary source:** `PRD.md`  
**Design direction:** OpenAI restraint × Vercel infrastructure × GitHub proof density × Apple polish

---

## 1. Product Architecture Thesis

Buffalo Projects should not be organized like a generic dashboard app.

It should be organized around the lifecycle of proof:

```txt
Create proof → Strengthen proof → Use proof → Compound proof
```

The product starts with a single-user wedge: one student turns one real project into one credible public proof page.

The broader system expands into startup cohorts, opportunity readiness, vouches, analytics, MCP capture, partner surfaces, and institutional proof infrastructure.

The core distinction:

```txt
The page is the surface.
The proof graph is the asset.
```

---

## 2. Product Layers

| Layer                    | Purpose                               | Primary user question           |
| ------------------------ | ------------------------------------- | ------------------------------- |
| Public layer             | Explain and display proof             | “What is this builder/project?” |
| Builder layer            | Create and strengthen proof           | “What should I update next?”    |
| Proof intelligence layer | Audit, package, translate, prepare    | “Is this good enough to send?”  |
| Momentum layer           | Cohorts, opportunities, collaborators | “What can this proof unlock?”   |
| Trust/admin layer        | Moderation, quality, partners         | “Is this signal credible?”      |

The experience should feel like **Vercel for personal proof infrastructure**: dark, precise, structured, evidence-forward.

---

## 3. Product Mental Model

Do not model the product as:

```txt
Dashboard with features
```

Model it as:

```txt
Proof page
├── evidence
├── milestones
├── skills
├── readiness
├── application materials
├── opportunities
└── cohort progress
```

The entire product should organize around the **project proof object**, not the user profile, not the dashboard, and not the cohort.

---

## 4. Final Recommended Sitemap

```txt
/
├── /example
├── /how-it-works
├── /cohorts
├── /opportunities
│   └── /opportunities/[id]
├── /b/[handle]
│   └── /b/[handle]/[projectSlug]
├── /vouch/[token]
├── /signin
├── /signup
├── /onboarding
├── /legal/privacy
└── /legal/terms

/app
├── /app
├── /app/projects
│   ├── /app/projects/new
│   └── /app/projects/[projectId]
│       ├── /overview
│       ├── /proof
│       ├── /milestones
│       ├── /github
│       ├── /readiness
│       ├── /application-kit
│       ├── /interview
│       ├── /share
│       └── /settings
├── /app/proof
├── /app/opportunities
│   ├── /app/opportunities/saved
│   └── /app/opportunities/[id]
├── /app/cohort
│   ├── /app/cohort/overview
│   ├── /app/cohort/week/[week]
│   ├── /app/cohort/pod
│   ├── /app/cohort/demos
│   └── /app/cohort/resources
├── /app/analytics
├── /app/integrations
│   ├── /app/integrations/github
│   ├── /app/integrations/mcp
│   ├── /app/integrations/vercel
│   └── /app/integrations/imports
├── /app/profile
├── /app/settings
└── /admin
    ├── /admin/builders
    ├── /admin/projects
    ├── /admin/opportunities
    ├── /admin/cohorts
    ├── /admin/vouches
    ├── /admin/partners
    └── /admin/analytics
```

---

## 5. Canonical Route Decision

Use:

```txt
/b/[handle]
/b/[handle]/[projectSlug]
```

as the canonical public proof route structure.

Reason:

- `/b/[handle]` becomes the builder proof home.
- `/b/[handle]/[projectSlug]` becomes the canonical project proof page.
- The route keeps builder identity attached to project proof.
- Buffalo Projects is about builders accumulating proof over time, not isolated project pages.

Optional later:

```txt
/p/[projectSlug]
```

can exist as a short redirect, but it should not be the canonical route.

---

## 6. Navigation Model

## 6.1 Public Navigation

```txt
Buffalo Projects
Proof
Cohorts
Opportunities
Example
Sign in
Create page
```

Public navigation should imply the full product arc:

```txt
Proof page → startup cohort → opportunity
```

It should not over-index on “portfolio,” “community,” or “program.”

---

## 6.2 Authenticated Navigation

```txt
Home
Projects
Proof
Opportunities
Cohort
Analytics
Integrations
Profile
Settings
```

Visual priority should not be equal across all items.

| Tier        | Nav item      | Role                            |
| ----------- | ------------- | ------------------------------- |
| Primary     | Home          | Command center                  |
| Primary     | Projects      | Core work object                |
| Primary     | Proof         | Cross-project proof graph       |
| Primary     | Opportunities | Use proof externally            |
| Conditional | Cohort        | Appears if enrolled or eligible |
| Secondary   | Analytics     | Performance layer               |
| Secondary   | Integrations  | Evidence sources                |
| Secondary   | Profile       | Builder identity                |
| Secondary   | Settings      | Account/privacy                 |

Cohort should be visible enough to signal the startup path, but it should not dominate the first-run product.

---

## 7. Feature Bundles

Features should be bundled by user outcome, not implementation detail.

---

## 7.1 Bundle One — Proof Page

### Outcome

> “I have one credible public artifact.”

### Routes

```txt
/b/[handle]
/b/[handle]/[projectSlug]
/app/projects/[projectId]/share
```

### Includes

- Builder proof home
- Project proof page
- Dynamic OG image
- QR/share tools
- Public/private/link-only visibility
- Live demo links
- GitHub links
- Project status
- “What this proves”

### UI Aesthetic

- Public-facing
- Premium
- Sparse
- Strong project hero
- Thin source labels
- Evidence blocks
- Timeline
- GitHub/proof summary

### UX Judgment

This is the most important product surface. It must make a student look more credible than their resume, GitHub, or LinkedIn alone.

---

## 7.2 Bundle Two — Proof Workspace

### Outcome

> “I can strengthen the page.”

### Routes

```txt
/app/projects
/app/projects/new
/app/projects/[projectId]/overview
/app/projects/[projectId]/proof
/app/projects/[projectId]/milestones
/app/projects/[projectId]/github
/app/projects/[projectId]/settings
```

### Includes

- Project setup
- Evidence manager
- Milestone timeline
- GitHub translator
- Manual proof uploads
- Screenshot/demo/media links
- Project privacy
- Publishing state

### UI Aesthetic

- Console-like
- Vercel project settings energy
- Three-zone workspace:
  - left section nav
  - center editing canvas
  - right proof inspector

### UX Judgment

Do not make users “edit a profile.” Make them strengthen a project.

---

## 7.3 Bundle Three — Proof Intelligence

### Outcome

> “I know what proof is missing and how to package it.”

### Routes

```txt
/app/proof
/app/projects/[projectId]/readiness
/app/projects/[projectId]/application-kit
/app/projects/[projectId]/interview
```

### Includes

- Proof Readiness
- “What This Proves” engine
- Skill Evidence Map
- Application Kit
- Interview Defense Pack
- Review modes
- Next best action

### UI Aesthetic

- Calm diagnostic interface
- Audit panels
- Evidence-to-skill mapping
- No childish gamification
- Use terms like:
  - Strong
  - Medium
  - Missing
  - Ready

### UX Judgment

This is where Buffalo Projects becomes more than a portfolio. It tells the builder what to do next.

---

## 7.4 Bundle Four — Momentum Layer

### Outcome

> “My proof can unlock cohorts, collaborators, and opportunities.”

### Routes

```txt
/opportunities
/opportunities/[id]
/app/opportunities
/app/opportunities/saved
/app/opportunities/[id]
/cohorts
/app/cohort
/app/cohort/week/[week]
/app/cohort/pod
/app/cohort/demos
```

### Includes

- Opportunity Readiness
- Saved opportunities
- Cohort eligibility/readiness
- Weekly cohort milestones
- Pod accountability
- Demo artifacts
- Founder/startup progress

### UI Aesthetic

- More energetic than core proof workspace, but still restrained
- Timeline and progression language
- “Ready for cohort” / “Needs stronger proof” states
- No social feed as the core

### UX Judgment

Cohorts should feel like proof acceleration, not a separate student program bolted onto the app.

---

## 7.5 Bundle Five — Trust Layer

### Outcome

> “The proof is credible.”

### Routes

```txt
/vouch/[token]
/app/projects/[projectId]/proof
/admin/vouches
/admin/projects
```

### Includes

- Vouches
- Evidence source labels
- GitHub verification
- Manual evidence disclaimers
- Public/private proof state
- Moderation

### UI Aesthetic

- Source-first
- Clear provenance
- “GitHub,” “Manual,” “MCP draft,” “Uploaded,” “Vouched”
- Avoid overclaiming

### UX Judgment

A credibility product must show where claims come from. Otherwise it becomes another portfolio generator.

---

## 8. Authenticated App Shell

The authenticated shell should be closer to a Vercel project console than a generic student dashboard.

### Desktop Shell

```txt
┌───────────────────────────────────────────────────────────────┐
│ Buffalo Projects       Project Switcher       Preview/Publish │
├───────────────┬───────────────────────────────────────────────┤
│ Home          │                                               │
│ Projects      │  Main workspace                               │
│ Proof         │                                               │
│ Opportunities │                                               │
│ Cohort        │                                               │
│ Analytics     │                                               │
│ Integrations  │                                               │
│ Profile       │                                               │
│ Settings      │                                               │
└───────────────┴───────────────────────────────────────────────┘
```

---

## 9. Project Workspace Shell

```txt
┌───────────────────────────────────────────────────────────────┐
│ CampusCart · Live prototype · Updated 2d ago · Readiness: Med │
│ [Preview] [Share] [Publish changes]                           │
├──────────────┬─────────────────────────────┬──────────────────┤
│ Overview     │ Main editing canvas          │ Proof Inspector  │
│ Proof        │                              │                  │
│ Milestones   │ Forms, evidence, timeline    │ Missing proof    │
│ GitHub       │                              │ Next action      │
│ Readiness    │                              │ Page preview     │
│ App Kit      │                              │ Publish state    │
│ Interview    │                              │                  │
│ Share        │                              │                  │
└──────────────┴─────────────────────────────┴──────────────────┘
```

Key UX decision:

> The right rail should always answer: **what would make this project more credible?**

---

## 10. Page-by-Page IA

---

## 10.1 `/`

### Purpose

Introduce the thesis and show the product.

### IA

1. Hero
2. Product preview
3. Why resumes/portfolios fail
4. How proof pages work
5. Solo → cohort → opportunity arc
6. Example proof page
7. CTA

### UX Job

Make the user understand:

> “I can start with one project, but this can lead into cohorts and opportunities.”

---

## 10.2 `/example`

### Purpose

Show a complete proof page without requiring signup.

### IA

- Complete example proof page
- Toggle between:
  - technical project
  - startup project
  - research/project-based learning

### UX Job

The example should sell the product better than copy.

---

## 10.3 `/how-it-works`

### Purpose

Explain the proof system without overwhelming the landing page.

### IA

1. Start with a project
2. Connect work sources
3. Add milestones/evidence
4. Publish proof page
5. Use proof for applications/cohorts/opportunities

### UX Job

Turn ambiguity into a clear product model.

---

## 10.4 `/cohorts`

### Purpose

Position cohorts as proof acceleration.

### IA

1. Cohort thesis
2. Five-week build arc
3. Weekly milestones
4. Pod/accountability model
5. Demo/proof page outcome
6. Apply/join CTA

### UX Job

Make cohort feel like a structured proof sprint, not a generic student program.

---

## 10.5 `/opportunities`

### Purpose

Show opportunities as proof-aware next steps.

### IA

- Curated opportunities
- Type filter: internships, grants, fellowships, founder programs, hackathons
- Deadline
- Proof requirements
- Fit explanation when authenticated

### UX Job

Do not act like a generic job board. Act like a proof-aware opportunity router.

---

## 10.6 `/b/[handle]`

### Purpose

Builder proof home.

### IA

1. Builder identity
2. Featured project
3. Proof summary
4. Projects
5. Skills demonstrated
6. Milestones across projects
7. Vouches, if present
8. Current ask

### UX Job

Answer:

> “Who is this builder, and what proof do they have?”

---

## 10.7 `/b/[handle]/[projectSlug]`

### Purpose

Canonical public project proof page.

### IA

1. Project hero
2. What this proves
3. Evidence strip
4. Milestone timeline
5. GitHub summary
6. Skill Evidence Map
7. Vouches/validation
8. Current ask
9. Share/contact

### UX Job

Answer:

> “Is this project real, and what does it prove about the builder?”

---

## 10.8 `/app`

### Purpose

Proof command center.

### IA

1. Active proof page
2. Next best action
3. Proof readiness snapshot
4. Recent work
5. Application kit shortcut
6. Analytics summary
7. Cohort/opportunity prompts

### UX Job

Do not show generic stats. Show the highest-leverage next action.

---

## 10.9 `/app/projects`

### Purpose

Manage projects.

### IA

- Active projects
- Draft projects
- Archived projects
- Add/import project
- Proof readiness per project
- Last updated per project

### UX Job

Make it obvious which project needs attention.

---

## 10.10 `/app/projects/[projectId]/overview`

### Purpose

Basic project truth.

### IA

- Name
- One-liner
- Description
- Stage
- Role
- Category
- Current ask
- Live URL
- GitHub URL

### UX Job

Improve clarity.

---

## 10.11 `/app/projects/[projectId]/proof`

### Purpose

Evidence manager.

### IA

- Evidence items
- Source filters
- Add proof
- Upload screenshot
- Add demo
- Add metric
- Link evidence to milestone/skill

### UX Job

Make proof concrete.

---

## 10.12 `/app/projects/[projectId]/milestones`

### Purpose

Progress narrative.

### IA

- Timeline
- Add milestone
- Drafts from GitHub/MCP
- Linked evidence
- Public/private state

### UX Job

Turn messy work into a readable story.

---

## 10.13 `/app/projects/[projectId]/github`

### Purpose

Translate repo activity.

### IA

- Repo connection
- Recent commits
- Languages
- Work summary
- Suggested milestones
- Skills detected

### UX Job

Make GitHub legible to nontechnical reviewers.

---

## 10.14 `/app/projects/[projectId]/readiness`

### Purpose

Private proof audit.

### IA

- Clarity
- Evidence
- Recency
- Technical proof
- Specificity
- External validation
- Application readiness
- Next best action

### UX Job

Answer:

> “Is this ready to send?”

---

## 10.15 `/app/projects/[projectId]/application-kit`

### Purpose

Turn proof into materials.

### IA

- Resume bullet
- Internship paragraph
- Grant summary
- Founder-program blurb
- Cold email
- LinkedIn project text
- PDF summary

### UX Job

Convert proof into external leverage.

---

## 10.16 `/app/projects/[projectId]/interview`

### Purpose

Prepare to defend the work.

### IA

- Tell me about this project
- Architecture explanation
- Tradeoffs
- Failure/learning story
- STAR examples
- Likely questions

### UX Job

Make sure the builder can explain what they actually built.

---

## 10.17 `/app/projects/[projectId]/share`

### Purpose

Distribution.

### IA

- Copy link
- QR code
- OG card
- Launch card
- Email snippet
- LinkedIn post
- Resume link snippet

### UX Job

Make the proof page usable immediately.

---

## 10.18 `/app/opportunities`

### Purpose

Proof-aware opportunity layer.

### IA

- Recommended opportunities
- Saved opportunities
- Missing proof before applying
- Application asset generator
- Deadline/status

### UX Job

Do not act like a job board. Act like a proof-aware opportunity router.

---

## 10.19 `/app/cohort`

### Purpose

Proof acceleration environment.

### IA

- Cohort status
- Week progress
- Current deliverable
- Pod
- Demo timeline
- Proof page readiness
- Startup sprint artifacts

### UX Job

Make cohort progress flow into public proof.

---

## 10.20 `/app/analytics`

### Purpose

Show whether proof is working.

### IA

- Page views
- Referrers
- Demo clicks
- GitHub clicks
- Contact clicks
- Share events
- Suggestions

### UX Job

Help the user improve the page, not chase vanity metrics.

---

## 10.21 `/app/integrations`

### Purpose

Connect proof sources.

### IA

- GitHub
- MCP
- Vercel
- Figma
- Notion
- Devpost/Replit later

### UX Job

Frame integrations as **evidence sources**, not settings.

---

## 10.22 `/app/profile`

### Purpose

Builder identity.

### IA

- Name
- Handle
- Photo
- One-liner
- School/location
- Social links
- Visibility

### UX Job

Support the proof page, but never dominate it.

---

## 11. Visual Architecture

Use three visual modes across the product.

| Mode     | Where used                               | Feel                |
| -------- | ---------------------------------------- | ------------------- |
| Artifact | Public pages, previews, share cards      | polished, cinematic |
| Console  | App shell, project workspace             | technical, precise  |
| Audit    | Readiness, application kit, review modes | diagnostic, calm    |

### Visual Rule

```txt
Public pages = beautiful proof artifact
App pages = proof console
Readiness/app kit = intelligent audit layer
Cohort/opportunity = momentum layer
```

---

## 12. Aesthetic System

## 12.1 Design Sentence

> Design Buffalo Projects like Vercel built a personal proof console for student founders.

## 12.2 Aesthetic Name

```txt
Midnight Proof Infrastructure
```

## 12.3 Mood

- Serious
- Premium
- Sparse
- Fast
- Builder-native
- Evidence-first
- Calm, not gamified
- More infrastructure than student club

## 12.4 Visual Influences

| Influence | Borrow                                                           |
| --------- | ---------------------------------------------------------------- |
| OpenAI    | restraint, calm intelligence, sparse hierarchy                   |
| Vercel    | infrastructure feel, black/white contrast, developer credibility |
| GitHub    | evidence density, source credibility, activity signals           |
| Apple     | polish, spacing, motion restraint                                |
| Linear    | hierarchy, command-center clarity                                |

## 12.5 Avoid

- Startup gradient soup
- Loud student-community energy
- Badge-heavy gamification
- Generic SaaS cards
- Fake AI sparkle
- Over-explaining
- Resume-template aesthetics
- Cartoon illustrations
- Dribbble-style decoration

---

## 13. Color and Material System

## 13.1 Base Palette

```txt
Background: #050607 / #07090B / #0B0D10
Surface:    #111317 / #11151A / rgba(255,255,255,0.03)
Border:     rgba(255,255,255,0.08–0.12)
Text:       #F5F7FA / #EDEFF3
Muted:      #AAB3BE / #8E99A8
Accent:     #5AA9FF / #7CC4FF / #9FD8FF
```

## 13.2 Material Layers

| Layer               | Use                                                  |
| ------------------- | ---------------------------------------------------- |
| Matte background    | App and public page base                             |
| Soft dark cards     | Standard product surfaces                            |
| Blue glass emphasis | Active proof, live states, selected states, key CTAs |

Blue glass should be restrained:

- translucent
- thin border
- soft glow
- minimal blur
- never neon
- never everywhere

---

## 14. Typography

Recommended stack:

```css
font-family: "Geist", "Geist Sans", "Inter", system-ui, sans-serif;
```

Monospace:

```css
font-family: "Geist Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
```

Use mono for:

- GitHub labels
- timestamps
- source chips
- status details
- technical proof snippets
- route/previews

Type should feel:

- modern
- technical
- premium
- sharp without being cold

---

## 15. UI Component System

Core components should map directly to product meaning.

| Component              | Used in                      | Purpose                                       |
| ---------------------- | ---------------------------- | --------------------------------------------- |
| `ProofPageHero`        | public project page          | Top-level project credibility                 |
| `ProofCard`            | evidence manager/public page | Show one piece of evidence                    |
| `SourceBadge`          | proof cards                  | Show provenance                               |
| `MilestoneTimeline`    | public/project/cohort        | Show progress                                 |
| `ReadinessPanel`       | dashboard/project            | Audit proof quality                           |
| `NextBestAction`       | dashboard/right rail         | Focus the user                                |
| `SkillEvidenceMap`     | public/readiness             | Connect skill to proof                        |
| `GitHubSummaryCard`    | GitHub/public page           | Translate technical activity                  |
| `ApplicationAssetCard` | app kit                      | Generated usable copy                         |
| `LaunchCardPreview`    | share                        | Shareable proof artifact                      |
| `CohortProgressRail`   | cohort                       | Weekly proof production                       |
| `OpportunityFitCard`   | opportunities                | Match proof to opportunity                    |
| `PagePreviewFrame`     | dashboard/share              | Preview public page                           |
| `PublishState`         | project workspace            | Draft/public/changes pending state            |
| `ProofInspector`       | project workspace            | Right rail with missing proof and next action |

Every card should answer one of:

1. What was built?
2. What proof exists?
3. What changed?
4. What does this demonstrate?
5. What should the builder do next?

If a component cannot answer one of these, it is probably noise.

---

## 16. UX Flows

## 16.1 First Session Flow

```txt
Landing
→ Sign up
→ Add project
→ Add GitHub/live URL or one milestone
→ Preview proof page
→ Publish or save draft
→ Proof Readiness gives next action
```

Success moment:

> “Your proof page is live. Here is what to improve next.”

---

## 16.2 Returning User Flow

```txt
App home
→ See active project
→ Review next best action
→ Add proof / accept GitHub milestone draft
→ Publish update
→ Generate share/application asset
```

---

## 16.3 Cohort User Flow

```txt
App home
→ Cohort week
→ Deliverable
→ Add/update milestone
→ Publish proof update
→ Demo/share
```

Cohort should not be a separate productivity app. It should be a proof-production layer.

---

## 16.4 Opportunity Flow

```txt
Opportunity
→ See fit/missing proof
→ Improve project readiness
→ Generate application kit
→ Apply externally or save
```

Opportunities should be proof-aware, not keyword-only.

---

## 17. Primary vs. Secondary Product Areas

## 17.1 Primary Now

- Public proof page
- Project workspace
- Milestones
- Evidence manager
- GitHub translator
- Proof Readiness
- Application Kit
- Share

## 17.2 Secondary but Visible

- Cohort
- Opportunities
- Vouches
- Analytics
- MCP

## 17.3 Later / Admin-Heavy

- Directory
- Employer browse
- University dashboards
- Public rankings
- Partner collections

This avoids over-scoping without hiding the startup/cohort ambition.

---

## 18. Mobile IA and UX

Mobile must prioritize action and review, not full editing complexity.

## 18.1 Public Mobile Page Order

```txt
Project hero
CTA buttons
What this proves
Evidence carousel
Timeline
Skills
Current ask
```

## 18.2 App Mobile Order

```txt
Next best action
Active project
Proof readiness
Recent activity
Share / application kit
```

## 18.3 Mobile Rules

- No hover-only interactions
- No tiny timeline dots
- Sticky bottom action when useful
- Large touch targets
- One-column public proof pages
- Use drawers for right-rail inspector content
- Do not compress desktop tables into unreadable grids

---

## 19. Product Copy Rules

## 19.1 Use

- Proof
- Work
- Build
- Ship
- Evidence
- Milestone
- Project
- Demonstrated
- Readiness
- Application kit
- Living page
- What this proves
- Cohort-ready
- Opportunity-aware

## 19.2 Avoid

- Showcase
- Personal brand
- Supercharge
- Unlock your potential
- Dream job
- Community of innovators
- AI-powered platform
- Seamless experience
- Level up
- Badge collection

---

## 20. Product-Wide UX Principle

At every point in the app, Buffalo Projects should answer three questions:

1. What proof do I already have?
2. What proof is missing?
3. What should I do next?

If a page cannot answer at least one of these, it probably should not exist yet.

---

## 21. Final Operating Model

```txt
Marketing site explains proof.
Public pages display proof.
App workspace strengthens proof.
Intelligence layer audits/packages proof.
Momentum layer turns proof into cohorts/opportunities.
Admin layer protects proof quality.
```

Everything should support the external promise:

> **Get seen for what you build.**
