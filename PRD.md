# Buffalo Projects - Product Requirements Document

**Version:** 2.0  
**Last updated:** 2026-05-01  
**Status:** Product strategy reset  
**Primary wedge:** Visibility layer for student builders

---

## 1. Executive Summary

Buffalo Projects helps student builders get seen for what they are building.

The first product should not depend on a network, cohort, employer marketplace, public directory, or institutional partnership. It must be valuable for one student on day one.

The core product is a living page that helps a builder show what they actually built, how the work changed over time, what evidence exists, what skills were demonstrated, and how the project can be used in applications, interviews, grants, accelerators, or collaborator outreach.

The long-term opportunity is larger than a page builder. Buffalo Projects can become the structured proof layer for early talent: a system that maps builders, projects, milestones, evidence, skills, applications, and opportunity readiness.

The page is the surface. The proof graph is the asset.

---

## 2. Core Thesis

**Get seen for what you build.**

In 2026, claims are cheap. Resumes can be inflated. LinkedIn summaries can be generated. Portfolio copy can be polished without substance. Credentials can be broad and slow to reflect actual capability.

The scarce signal is visible proof.

Buffalo Projects exists to help students convert real project work into credible, structured, portable proof that can travel.

---

## 3. Positioning

### Primary Positioning

> **Buffalo Projects helps student builders get seen for what they are building.**

### Student-Facing Line

> **Create a living page that gets your work seen.**

### Product Category

> **Proof-of-work infrastructure for student builders.**

### Longer Description

Buffalo Projects helps student builders turn projects, GitHub activity, milestones, demos, screenshots, technical decisions, and progress updates into public proof pages they can use for internships, grants, accelerators, research programs, founder programs, collaborators, and interviews.

### What Buffalo Projects Is

Buffalo Projects is a proof compiler for student builders.

It takes scattered evidence of work and turns it into a polished, structured, shareable artifact.

### What Buffalo Projects Is Not

Buffalo Projects is not:

- A social network
- A LinkedIn clone
- A resume builder
- A generic portfolio template
- A job board
- A cohort-first platform
- A badge system
- A student community feed
- A credential marketplace

These may become adjacent later. The first product must win as a single-player tool.

---

## 4. Strategic Mandate

### Single-User First

Buffalo Projects must deliver value when only one user exists.

No network effects required.  
No cohort required.  
No employer marketplace required.  
No vouches required.  
No partner relationships required.

The user should get immediate value from creating one high-quality proof page for one project.

### Core User Question

> **What have I actually built, and how do I prove it?**

### Product Promise

A student connects or creates a project, adds evidence, and receives a public proof page that makes their work look credible, current, and understandable.

The product should make the user feel:

> **This is the best link I have for showing what I actually built.**

---

## 5. Target User

### Primary User

A student builder working on something real but lacking a credible way to package and present it.

This includes:

- Student founders
- CS students
- Designers
- Product builders
- Indie hackers
- Research builders
- Hackathon builders
- Student operators
- Open-source contributors
- Students applying to internships, grants, accelerators, founder programs, research programs, or fellowships

### User State

The user likely has some combination of:

- A GitHub repo
- A live demo
- Screenshots
- A class project
- A hackathon project
- A pitch deck
- A Notion doc
- A partially built app
- A research prototype
- A few commits
- A few users
- A few notes
- No clean way to package any of it

### Core Pain

The user is doing real work, but the evidence is fragmented.

Their resume undersells them.  
Their GitHub lacks context.  
Their LinkedIn feels generic.  
Their portfolio is stale or too hard to maintain.  
Their project is real, but not legible.

---

## 6. Jobs To Be Done

### Primary Job

> When I am building something real, I want to turn my project into a credible public artifact, so I can prove my ability without relying on a static resume.

### Supporting Jobs

1. **Explain the project clearly**  
   Help me describe what I am building, why it matters, and what stage it is in.

2. **Show progress over time**  
   Help me turn messy work into a clean milestone timeline.

3. **Prove technical activity**  
   Help me make GitHub activity understandable to both technical and non-technical viewers.

4. **Create an application-ready link**  
   Help me generate one link I can send with internships, grants, fellowships, accelerators, cold emails, and collaborator outreach.

5. **Know what is missing**  
   Help me understand what proof would make my project more credible.

6. **Maintain freshness**  
   Help my page update as work happens, without forcing me to manually rebuild a portfolio.

7. **Prepare to defend the work**  
   Help me answer interview, grant, or program questions based on what I actually built.

---

## 7. Product Principles

### 1. The Page Is the Product

The dashboard exists to strengthen the public page.  
The integrations exist to feed the public page.  
The milestone system exists to make progress legible.  
The analytics exist to show whether the page is working.  
The share tools exist to distribute the page.

Everything serves the proof page.

### 2. Proof Over Claims

Do not ask students to claim skills. Make them connect skills to evidence.

Weak:

> React, Firebase, product strategy

Strong:

> Built the React dashboard, implemented Firebase auth and Firestore schema, interviewed 8 users, and redesigned onboarding based on feedback.

### 3. Structured Evidence Beats Pretty Profiles

A beautiful page matters, but credibility comes from evidence.

The product should prioritize:

- Projects
- Milestones
- GitHub activity
- Demos
- Screenshots
- Metrics
- Decisions
- User feedback
- Launch notes
- Application-ready summaries

### 4. Draft First, Publish Second

AI and automation can draft proof updates, but the builder should control what becomes public.

### 5. Every Update Should Strengthen the Proof Graph

A project update is not just content. It should become structured data.

---

## 8. Core Product Object

## The Proof Page

The central artifact is a public project page.

Recommended route:

```txt
/b/[handle]
/p/[projectSlug]
```

The page should quickly answer:

1. Who is this builder?
2. What are they building?
3. Is the project real?
4. What has shipped?
5. What proof exists?
6. What skills were demonstrated?
7. What should someone do next?

This is not a portfolio. It is a live project record.

---

## 9. Core Loop

### Single-Player Loop

1. Start with a project
2. Add proof
3. Publish a page
4. Use the page somewhere
5. See what happened
6. Improve the proof
7. Update as work ships

### Loop Statement

> **Build → capture → package → share → learn → strengthen → repeat.**

The loop is not social. The loop is personal leverage.

---

## 10. MVP Scope

The MVP should optimize for one outcome:

> **One student can create one credible public proof page for one real project.**

### Must-Have Capabilities

1. Create/import project
2. Publish public proof page
3. Add milestones
4. Add evidence artifacts
5. Connect GitHub
6. Translate GitHub activity into human-readable proof
7. Show Proof Readiness
8. Generate application materials
9. Share page
10. Track basic analytics

---

## 11. Core Features

## 11.1 Project Setup

The user creates or imports a project.

### Required Fields

- Project name
- One-line description
- Current stage
- Builder role
- Project category
- Primary skills
- Optional live URL
- Optional GitHub repo
- Optional screenshots/media

### Acceptance Criteria

- User can create a project in under 2 minutes
- User can publish or save as draft
- User can connect a GitHub repo during or after setup
- Empty states guide the user toward adding proof
- Sparse projects still render cleanly

---

## 11.2 Proof Page Generator

Buffalo Projects automatically creates a public proof page from project data.

### Page Sections

- Builder identity
- Project hero
- Live demo / GitHub links
- Project stage
- Last updated timestamp
- What this project proves
- Milestone timeline
- Evidence gallery
- GitHub activity summary
- Skills demonstrated
- Current ask
- Share controls

### Acceptance Criteria

- Empty sections are hidden
- Page is mobile-first and fast
- Page supports dynamic Open Graph image
- Page includes structured metadata for search/share previews
- Page can be public, unlisted, or private
- Page remains credible with limited initial data

---

## 11.3 “What This Proves” Engine

Every project page should include a section that explains what the work proves about the builder.

Most portfolios describe the object. Buffalo Projects should describe the capability.

### Example

```txt
What this project proves
- Built a full-stack product from scratch
- Designed and implemented authentication
- Shipped weekly under self-directed constraints
- Interviewed users and changed onboarding based on feedback
- Connected frontend, backend, and database architecture
```

### Acceptance Criteria

- System generates draft proof statements from project data
- User can edit all statements
- Proof statements link back to evidence where possible
- Unsupported claims are flagged as weak or unverified

---

## 11.4 Milestone Log

Milestones turn messy work into a readable story of progress.

### Milestone Types

- Started project
- Shipped feature
- Fixed major issue
- Launched demo
- Got first user
- Completed research
- Changed direction
- Reached usage milestone
- Submitted application
- Published update
- Added integration
- Learned / invalidated assumption

### Fields

- Title
- Date
- Description
- Project link
- Proof type
- Optional URL
- Optional image
- Optional GitHub reference
- Visibility
- Source: manual, GitHub, MCP, import, draft

### Acceptance Criteria

- User can add/edit/delete milestones
- Milestones can be public or private
- Milestones can attach evidence
- Milestones appear on proof page timeline
- Milestones can be drafted from GitHub activity

---

## 11.5 GitHub Translator

GitHub is evidence-rich but context-poor. Buffalo Projects should translate repo activity into proof a human reviewer can understand.

### Capabilities

- Connect GitHub account
- Select repo
- Import recent commits
- Detect languages and stack
- Summarize recent work
- Identify meaningful commits
- Suggest milestones
- Map activity to demonstrated skills
- Show last active date

### Example Output

```txt
Recent work focused on authentication, dashboard structure, and Firebase data modeling. This demonstrates full-stack implementation, state management, and product architecture.
```

### Acceptance Criteria

- User can connect GitHub through OAuth
- User can select a repo per project
- System imports activity without exposing private repo content publicly by default
- User can review summaries before publishing
- User can disconnect GitHub

---

## 11.6 Proof Readiness Engine

Proof Readiness is a private audit that tells the user whether a project is credible enough to share.

Do not frame this as a game score. It should feel like a serious review checklist.

### Dimensions

| Dimension             | Meaning                                     |
| --------------------- | ------------------------------------------- |
| Clarity               | Can someone understand the project quickly? |
| Evidence              | Is there real proof of work?                |
| Recency               | Has the project been updated recently?      |
| Technical proof       | Is implementation visible or explainable?   |
| Specificity           | Are claims concrete?                        |
| External validation   | Is there feedback, usage, or a witness?     |
| Application readiness | Is the project usable in an application?    |

### Acceptance Criteria

- User sees complete, weak, and missing signals
- System recommends the next best action
- Checklist updates as proof is added
- Readiness remains private unless user chooses to show it

---

## 11.7 Application Kit Generator

The proof page should convert into real-world materials.

### Outputs

- Resume bullet
- LinkedIn project description
- Internship application paragraph
- Grant summary
- Founder-program blurb
- Cold email snippet
- Interview talking points
- One-page PDF summary
- QR code
- Share text

### Acceptance Criteria

- User selects an output type
- Output is generated from structured proof, not generic self-promotion
- User can edit and copy output
- Output links back to the proof page where appropriate

---

## 11.8 Interview Defense Pack

Buffalo Projects should help the user defend the work, not just present it.

### Outputs

- “Tell me about this project” answer
- Architecture explanation
- Technical tradeoffs
- Product decisions
- Failure/learning story
- STAR stories
- Likely reviewer questions
- “What would you do differently?” answer

### Acceptance Criteria

- Generated from actual project evidence
- Flags unsupported or vague answers
- Encourages honest explanation of tradeoffs and constraints

---

## 11.9 Analytics

Analytics should answer whether the proof page is working.

### Metrics

- Total views
- Recent views
- Referrers where available
- Demo clicks
- GitHub clicks
- Contact clicks
- Share events
- Most-viewed projects

### Acceptance Criteria

- User can see page-level analytics
- Analytics are simple and not vanity-heavy
- User receives suggestions based on behavior

Example:

```txt
12 people viewed your page after you shared it. 5 clicked GitHub, but only 1 clicked the demo. Consider moving the demo link higher.
```

---

## 11.10 Share System

The page should be easy to use anywhere credibility is needed.

### Share Outputs

- Copy link
- QR code
- Dynamic OG card
- LinkedIn post text
- Email snippet
- Resume link snippet
- Application text
- PDF summary

### Acceptance Criteria

- User can share immediately after publishing
- OG image is generated dynamically
- Share copy is editable
- QR code is exportable

---

## 12. High-Upside Features

These are not decorative features. These are the features that can create data, workflow lock-in, distribution, and category ownership.

## 12.1 Proof Graph

The underlying data model should form a graph:

```txt
Builder → Project → Milestone → Evidence → Skill → Outcome
```

### Objects

- Builder
- Project
- Milestone
- Evidence item
- Skill evidence
- Application asset
- Opportunity match
- Review mode
- Vouch / external validation
- Analytics event

### Strategic Value

The proof graph is the long-term asset. It enables readiness, matching, review, analytics, and eventual ecosystem/employer surfaces.

---

## 12.2 Skill Evidence Map

Every claimed skill should connect to proof.

### Example

| Skill            | Evidence                                      |
| ---------------- | --------------------------------------------- |
| React            | Built dashboard and milestone editor          |
| Firebase         | Implemented auth and Firestore schema         |
| UX research      | Interviewed 8 students and changed onboarding |
| Product strategy | Repositioned project after user feedback      |
| Shipping         | Logged 5 milestones over 4 weeks              |

### Acceptance Criteria

- User can claim skills
- System identifies supported and unsupported skills
- Skills can be linked to milestones, GitHub activity, or evidence items
- Unsupported skills are marked as weak/private until evidence exists

---

## 12.3 Proof Diary

A lightweight daily/weekly log that turns casual updates into structured proof.

### Prompt

```txt
What changed this week?
```

### User Input Example

```txt
Fixed auth, redesigned onboarding, talked to 4 users, realized the dashboard was confusing.
```

### System Output

- Draft milestone
- Skills demonstrated
- Proof page update
- Resume bullet
- Interview talking point
- Missing proof suggestion

### Strategic Value

This creates retention and longitudinal proof. Buffalo Projects should become the place where progress compounds.

---

## 12.4 MCP Proof Capture

Create an open-source MCP server that lets builders update Buffalo Projects from AI coding assistants and developer workflows.

### Name

```txt
buffalo-projects-mcp
```

### Purpose

Let students update proof pages from wherever they build: Cursor, Claude Code, ChatGPT, VS Code, terminal workflows, or other MCP-compatible clients.

### V1 Tools

```txt
connect_project
summarize_recent_work
draft_milestone
publish_milestone
review_proof_readiness
generate_application_copy
find_matching_opportunities
```

### Product Rule

AI drafts. Builder publishes.

### Acceptance Criteria

- Open-source repo exists
- Read-only mode is default
- No repo writes
- No secret collection
- User approves public updates
- Actions are logged
- Local project scope is explicit

---

## 12.5 Opportunity Readiness

Buffalo Projects should not start as a generic job board. It should tell users which opportunities their proof can support.

### Opportunity Types

- Internships
- Grants
- Fellowships
- Research programs
- Founder programs
- Startup competitions
- Hackathons
- Open-source programs
- Local ecosystem programs

### Match Output

| Field           | Description                                |
| --------------- | ------------------------------------------ |
| Opportunity     | Name of opportunity                        |
| Fit             | High / medium / low                        |
| Why             | Why this project matches                   |
| Missing proof   | What the student should add                |
| Suggested asset | Application paragraph, resume bullet, etc. |
| Action          | Save, apply, improve proof first           |

### Acceptance Criteria

- User can browse curated opportunities
- System explains fit based on proof, not only keywords
- System identifies missing proof before applying
- User can generate application materials from project evidence

---

## 12.6 Review Modes

Let users review their proof page through different lenses.

### Modes

- Recruiter review
- Technical reviewer
- Grant reviewer
- Founder-program reviewer
- Professor review
- Investor-style review
- Collaborator review

### Output

- What is credible
- What is unclear
- What is missing
- What should be rewritten
- What questions the reviewer will ask
- Whether the page is ready to send

### Strategic Value

This gives students expert-like feedback without requiring an expert network on day one.

---

## 12.7 Launch Cards

Every milestone can produce a high-quality share card.

### Card Types

- Shipped this week
- Project is live
- New milestone
- Added GitHub proof
- Looking for beta users
- Application-ready

### Acceptance Criteria

- Cards look premium and non-generic
- Cards link back to the proof page
- User can export image or share text
- Cards do not feel like badges or gamification

---

## 13. Information Architecture

## Public Routes

```txt
/                           Landing page
/example                    Example proof page
/b/[handle]                 Builder proof page
/p/[projectSlug]            Project proof page
/signin                     Sign in
/signup                     Create account
/opportunities              Curated opportunities, later-stage
/opportunities/[id]         Opportunity detail
/vouch/[token]              Optional external vouch form
/legal/terms                Terms
/legal/privacy              Privacy
```

## Authenticated Routes

```txt
/dashboard                  Proof command center
/projects                   Project list
/projects/new               Create project
/projects/[id]              Project overview
/projects/[id]/edit         Edit project
/projects/[id]/proof        Evidence and milestones
/projects/[id]/readiness    Proof Readiness
/projects/[id]/application-kit Application materials
/projects/[id]/interview    Interview Defense Pack
/projects/[id]/share        Share tools
/analytics                  Page analytics
/integrations/github        GitHub connection
/integrations/mcp           MCP setup
/settings                   Account, privacy, API keys
```

## Later Routes

```txt
/directory                  Public builder/project directory
/cohort                     Cohort workspace
/admin                      Admin tools
/partners                   Partner/institution surfaces
/employer                   Employer surfaces
```

These should not drive the first product.

---

## 14. First Session Flow

### Target

User reaches a live proof page in under 3 minutes.

### Flow

1. Land on homepage
2. Click **Create your proof page**
3. Sign up with email/GitHub
4. Enter project name and one-liner
5. Add GitHub repo or live URL
6. Add one milestone or screenshot
7. Preview generated page
8. Publish or save draft
9. Receive next best action from Proof Readiness

### Success Moment

The first session should end with:

> **Your proof page is live. Here is what to improve next.**

---

## 15. Data Model

## Builder

| Field          | Type                            | Notes                                 |
| -------------- | ------------------------------- | ------------------------------------- |
| `uid`          | string                          | Firebase Auth UID                     |
| `handle`       | string                          | Unique, URL-safe                      |
| `name`         | string                          | Display name                          |
| `email`        | string                          | Private                               |
| `avatarUrl`    | string?                         | Profile image                         |
| `oneLiner`     | string?                         | Short builder description             |
| `location`     | string?                         | Optional                              |
| `school`       | string?                         | Optional                              |
| `privacy`      | `public` \| `link` \| `private` | Default visibility                    |
| `goals`        | string[]                        | Internship, grant, collaborator, etc. |
| `createdAt`    | timestamp                       |                                       |
| `lastActiveAt` | timestamp                       |                                       |

## Project

| Field           | Type                            | Notes                                             |
| --------------- | ------------------------------- | ------------------------------------------------- |
| `id`            | string                          | Auto-generated                                    |
| `builderId`     | string                          | Owner UID                                         |
| `slug`          | string                          | URL-safe                                          |
| `title`         | string                          | Project name                                      |
| `oneLiner`      | string                          | Short description                                 |
| `description`   | string                          | Full description                                  |
| `stage`         | enum                            | idea, building, prototype, live, paused, archived |
| `category`      | string                          | App, research, open-source, etc.                  |
| `role`          | string                          | Founder, engineer, designer, operator, etc.       |
| `liveUrl`       | string?                         | Demo URL                                          |
| `githubRepoUrl` | string?                         | Source repo                                       |
| `coverImageUrl` | string?                         | Hero media                                        |
| `privacy`       | `public` \| `link` \| `private` |                                                   |
| `currentAsk`    | string?                         | Feedback, users, internship, collaborators        |
| `lastUpdatedAt` | timestamp                       |                                                   |
| `createdAt`     | timestamp                       |                                                   |

## EvidenceItem

| Field         | Type           | Notes                                                                  |
| ------------- | -------------- | ---------------------------------------------------------------------- |
| `id`          | string         |                                                                        |
| `builderId`   | string         |                                                                        |
| `projectId`   | string         |                                                                        |
| `type`        | enum           | github_commit, release, screenshot, demo, metric, note, feedback, link |
| `title`       | string         | Evidence title                                                         |
| `description` | string?        | Human explanation                                                      |
| `url`         | string?        | External link                                                          |
| `mediaUrl`    | string?        | Stored file                                                            |
| `source`      | enum           | manual, github, mcp, import                                            |
| `visibility`  | public/private |                                                                        |
| `occurredAt`  | timestamp      | When evidence happened                                                 |
| `createdAt`   | timestamp      |                                                                        |

## Milestone

| Field                | Type            | Notes                                                          |
| -------------------- | --------------- | -------------------------------------------------------------- |
| `id`                 | string          |                                                                |
| `builderId`          | string          |                                                                |
| `projectId`          | string          |                                                                |
| `type`               | enum            | shipped, learned, launched, validated, fixed, pivoted, applied |
| `title`              | string          |                                                                |
| `description`        | string          |                                                                |
| `evidenceIds`        | string[]        | Linked evidence                                                |
| `skillsDemonstrated` | string[]        | Linked skills                                                  |
| `source`             | enum            | manual, github, mcp, agent-draft                               |
| `status`             | draft/published |                                                                |
| `occurredAt`         | timestamp       |                                                                |
| `createdAt`          | timestamp       |                                                                |

## SkillEvidence

| Field         | Type            | Notes                              |
| ------------- | --------------- | ---------------------------------- |
| `id`          | string          |                                    |
| `builderId`   | string          |                                    |
| `projectId`   | string          |                                    |
| `skill`       | string          | React, Firebase, UX research, etc. |
| `evidenceIds` | string[]        | Supporting evidence                |
| `confidence`  | low/medium/high | System-estimated support           |
| `summary`     | string          | Human-readable proof               |

## ApplicationAsset

| Field               | Type      | Notes                                                      |
| ------------------- | --------- | ---------------------------------------------------------- |
| `id`                | string    |                                                            |
| `builderId`         | string    |                                                            |
| `projectId`         | string    |                                                            |
| `type`              | enum      | resume_bullet, grant_summary, email, interview_answer, pdf |
| `content`           | string    | Generated/editable content                                 |
| `sourceEvidenceIds` | string[]  | Evidence used                                              |
| `createdAt`         | timestamp |                                                            |

## Opportunity

| Field               | Type       | Notes                                                               |
| ------------------- | ---------- | ------------------------------------------------------------------- |
| `id`                | string     |                                                                     |
| `title`             | string     |                                                                     |
| `organization`      | string     |                                                                     |
| `type`              | enum       | internship, grant, fellowship, research, founder_program, hackathon |
| `description`       | string     |                                                                     |
| `url`               | string     | Apply/info URL                                                      |
| `deadline`          | timestamp? | Optional                                                            |
| `location`          | string?    | Optional                                                            |
| `tags`              | string[]   | Skills/categories                                                   |
| `proofRequirements` | string[]   | Required/desired proof                                              |
| `active`            | boolean    |                                                                     |

## OpportunityMatch

| Field                  | Type                    | Notes            |
| ---------------------- | ----------------------- | ---------------- |
| `id`                   | string                  |                  |
| `builderId`            | string                  |                  |
| `projectId`            | string                  |                  |
| `opportunityId`        | string                  |                  |
| `fit`                  | low/medium/high         |                  |
| `fitReasons`           | string[]                | Why it matches   |
| `missingProof`         | string[]                | What to add      |
| `recommendedAssetType` | string                  | Suggested output |
| `status`               | saved/applied/dismissed |                  |

---

## 16. Integrations

### V1

| Source          | Purpose                              |
| --------------- | ------------------------------------ |
| GitHub          | Commits, repos, languages, releases  |
| Manual evidence | Screenshots, notes, links, demo URLs |
| MCP server      | Draft updates from build context     |

### Later

| Source       | Purpose                           |
| ------------ | --------------------------------- |
| Vercel       | Deployment events                 |
| Figma        | Design artifacts                  |
| Notion       | Research/project notes            |
| Devpost      | Hackathon imports                 |
| Replit       | Student coding projects           |
| Google Drive | Docs/decks/screenshots            |
| LinkedIn     | Share/export, not source of truth |

---

## 17. Privacy and Trust

### Visibility Levels

| Setting   | Meaning                |
| --------- | ---------------------- |
| Public    | Searchable/shareable   |
| Link-only | Accessible by URL only |
| Private   | Owner only             |

### Trust Principles

- Private repos should not expose code by default
- AI-generated content must be editable
- Public publishing requires explicit user action
- Evidence source should be visible where useful
- User can remove or hide any proof item
- MCP should default to draft-only public changes

---

## 18. Technical Stack

Use current stack unless there is a clear reason to change.

| Layer         | Tooling                                               |
| ------------- | ----------------------------------------------------- |
| Framework     | Next.js 15 App Router                                 |
| UI            | React, TypeScript                                     |
| Styling       | Tailwind CSS, custom design system                    |
| Backend       | Firebase Auth, Firestore, Storage, Next.js API routes |
| Deployment    | Vercel                                                |
| State         | Zustand                                               |
| Testing       | Vitest, Playwright                                    |
| Animation     | Framer Motion; use GSAP/Lenis selectively             |
| Analytics     | PostHog or equivalent                                 |
| Email         | Resend or equivalent                                  |
| Rate limiting | Upstash Redis or equivalent                           |

---

## 19. API Surface

```txt
/api/builder                     GET/POST builder profile
/api/projects                    GET/POST projects
/api/projects/[id]               GET/PATCH/DELETE project
/api/projects/[id]/publish       Publish project page
/api/projects/[id]/evidence      CRUD evidence items
/api/projects/[id]/milestones    CRUD milestones
/api/projects/[id]/readiness     Proof Readiness audit
/api/projects/[id]/application-kit Generate application assets
/api/projects/[id]/interview     Generate Interview Defense Pack
/api/github/connect              Start OAuth
/api/github/callback             Complete OAuth
/api/github/repos                List repos
/api/github/sync                 Sync selected repo
/api/github/translate            Summarize repo activity
/api/opportunities               Curated opportunity list
/api/opportunities/[id]/match     Match project to opportunity
/api/analytics/page-view         Track page views
/api/analytics/click             Track outbound clicks
/api/mcp/*                       MCP auth/session endpoints
/api/admin/*                     Admin tools, later-stage
```

---

## 20. Success Metrics

### Activation

| Metric                                          |      Target |
| ----------------------------------------------- | ----------: |
| Time to first project                           | < 2 minutes |
| Time to first live proof page                   | < 3 minutes |
| Published projects with at least one proof item |       > 70% |
| GitHub connect rate among technical users       |       > 50% |

### Engagement

| Metric                                            | Target |
| ------------------------------------------------- | -----: |
| Users logging second milestone within 14 days     |  > 35% |
| Users improving Proof Readiness after first audit |  > 40% |
| Users generating application assets               |  > 30% |
| Users returning after external page view          |  > 25% |

### Utility

| Metric                                                |             Target |
| ----------------------------------------------------- | -----------------: |
| Proof pages shared at least once                      |              > 50% |
| Generated assets copied/exported                      |              > 35% |
| Demo/GitHub/contact click-through                     |     Track baseline |
| Users who say page is better than resume/GitHub alone | Qualitative target |

### Quality

| Metric                                          |             Target |
| ----------------------------------------------- | -----------------: |
| Published pages with clear one-liner            |              > 90% |
| Published pages with milestone timeline         |              > 60% |
| Published pages with evidence artifact          |              > 70% |
| Published pages with last updated under 30 days | > 50% active users |

---

## 21. Roadmap

## Phase 1 — Own the Artifact

Goal: one student can create one credible proof page.

Build:

- Project setup
- Proof page generator
- Milestone log
- Evidence items
- Share tools
- Dynamic OG image
- Basic analytics

## Phase 2 — Own Proof Intelligence

Goal: the product tells the student what proof is missing.

Build:

- What This Proves engine
- Proof Readiness
- Skill Evidence Map
- Application Kit Generator
- Review modes

## Phase 3 — Own the Workflow

Goal: proof updates from where building happens.

Build:

- GitHub Translator
- Proof Diary
- MCP server
- Launch cards
- Deployment/import integrations

## Phase 4 — Own the Outcome Layer

Goal: proof maps to opportunities.

Build:

- Opportunity Readiness
- Curated opportunity scanner
- Application materials per opportunity
- Interview Defense Pack
- Saved opportunities

## Phase 5 — Own the Network Later

Goal: after single-user value works, expose network/institutional surfaces.

Build later:

- Builder/project directory
- Vouches
- Cohorts
- Employer views
- University/program dashboards
- Partner collections
- Admin trust systems

---

## 22. Non-Goals for V1

Do not prioritize:

- Social feed
- Public rankings
- Complex employer marketplace
- Cohort management as the core product
- Badges as the main proof mechanism
- Peer comments
- Public leaderboards
- Heavy partner dashboards
- Automated job applications
- Autonomous public posting
- Broad profile browsing

The first win is individual utility.

---

## 23. Design Direction

### Product Feel

Buffalo Projects should feel:

- Serious
- Premium
- Sparse
- Fast
- Builder-native
- Evidence-first
- Calm, not gamified
- More like infrastructure than a student club

### Visual References

Directionally:

- OpenAI restraint
- Apple polish
- GitHub proof density
- Linear hierarchy
- Vercel/Arc-level product storytelling

### Avoid

- Startup gradient soup
- Loud student-community energy
- Badge-heavy gamification
- Generic SaaS cards
- Fake AI sparkle
- Over-explaining
- Resume-template aesthetics

### UI Principle

Every card should answer one of these:

1. What was built?
2. What proof exists?
3. What changed?
4. What does this demonstrate?
5. What should the builder do next?

If a component cannot answer one of these, it is probably noise.

---

## 24. Landing Page Messaging

### Hero Option A

**Get seen for what you build.**

Buffalo Projects helps student builders turn real projects, GitHub activity, milestones, demos, and screenshots into public pages people actually want to open.

CTA: **Create your page**  
Secondary CTA: **View example**

### Hero Option B

**Stop describing your potential. Show the work.**

Create a living project page that proves what you are building, what has shipped, and why it matters.

### Hero Option C

**A proof page for what you actually built.**

Connect your project, add evidence, and publish one credible link for internships, grants, accelerators, and interviews.

---

## 25. Copy System

### Use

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

### Avoid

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

## 26. Open Questions

1. Should the public page route prioritize builder identity (`/b/[handle]`) or project identity (`/p/[projectSlug]`)?
2. Should Proof Readiness be visible publicly or always private by default?
3. Should the MCP server live in the same repo or a separate `buffalo-projects-mcp` repo?
4. Which application asset should be generated first: resume bullet, internship paragraph, or one-page PDF?
5. Should opportunities begin as a curated static list, admin-managed database, or user-added links?
6. What is the minimum GitHub activity required to generate a useful milestone draft?
7. Should vouches remain in V1 as optional proof, or move fully to later-stage?

---

## 27. Final Product Filter

Every proposed feature must pass this test:

> **Does this increase the builder’s verified proof of work?**

If yes, it belongs.

If not, it is likely noise.

Buffalo Projects should become the place a student points to when someone asks:

> **What have you actually built?**
