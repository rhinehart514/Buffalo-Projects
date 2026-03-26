# Buffalo Product Direction

> Documented: February 2026
> Updated: March 26, 2026 — 5-category restructure, project page terminology, cohort-as-moat
> Status: Active — thesis locked, product open, feature inventory current

## One-Liner

**Your work is the resume. Everything else is theater.** Buffalo is recognition infrastructure for builders — a project page that builds itself from your actual output, verified by people who witnessed it. Solo builders get a project page. Cohort builders get a career.

## The Thesis

The craft guild is dead. It used to provide apprenticeship, peer recognition, masterpiece review, membership, and a seal on your work. The degree replaced it 200 years ago. The degree is dying now (85% of employers claim skills-based hiring; 0.14% actually do it). Nothing has replaced it.

Every existing system is broken:

- **Resumes** — self-reported fiction, unverified
- **LinkedIn** — a performance platform with endorsements from strangers
- **Portfolios** — stale in 90 days because they depend on you updating them
- **Degrees** — measure seat time, not output
- **GitHub** — green squares nobody looks at
- **Certificates** — prove you watched videos, not that you built anything

Buffalo is the replacement. Not a portfolio tool (stale in 3 months). Not a community (needs critical mass). Not a program (3-6% self-paced completion). A **recognition engine** — where your work is witnessed, verified, and made permanent. And a **cohort** that builds a builder culture where people actually ship.

## The Job

The job is not "build a portfolio." The job is:

**"Have my work — and therefore myself — confirmed as real and legitimate by someone whose opinion I respect."**

Three layers:

- **Functional:** A project page that builds itself as you work. Not a portfolio you'll never update.
- **Emotional:** Your work is real. Someone who gets what you did confirms it matters.
- **Social:** Be found for what you build. Not who you know. Not how you perform online.

## Two Modes

### Solo — "Your project page builds itself."

Sign up, connect GitHub, your project page starts building itself. No cohort needed. No commitment. No strings. Works for 1 person, day one.

### Cohort — "Ship something real. Walk away with proof and a network."

5 weeks. Small pods. Weekly sessions. Ship something real and demo it at the end. Accountability partners, structured feedback, and a network of people who actually build things. Starting in Buffalo, open everywhere.

The cohort exists to **build a builder culture in Buffalo**. AI is the timely wedge (why now), but the lasting value is the network of people who ship things together. Solo retention is 3-6%. Cohort retention is 85-96%. The cohort is the moat.

Two segments:

- **Builders** — people making things (code, products, prototypes)
- **Operators** — people running things (processes, businesses, workflows)

Core job for both: **learn to think with AI**

## Core Decisions (Locked)

| Decision       | Answer                                 | Rationale                                                             |
| -------------- | -------------------------------------- | --------------------------------------------------------------------- |
| Format         | Solo-first platform + optional cohorts | Project page works with 1 user. Cohort amplifies but isn't required.  |
| Brand scope    | City-agnostic platform                 | "Buffalo" is the brand, not a geographic limit                        |
| First market   | Western New York                       | Where we recruit first, where the ecosystem relationships are         |
| Governance     | Independent, community-run             | No university dependency                                              |
| Approach       | Software-first                         | The platform IS the guild infrastructure                              |
| Revenue        | Free. Always.                          | Open-source. Funded by org partnerships, never extraction.            |
| Builder tracks | Two: Builder + Impact Builder          | For anyone building — startup founders AND operators/PMs/makers       |
| Core product   | The project page                       | Everything else feeds the project page or amplifies it                |
| Cohort role    | Builder culture moat                   | Not an add-on. The network is the long-term defensibility.            |
| Access         | Open. No waitlist.                     | Killed: applications, waitlists, geographic restrictions, paid tiers. |

## Product Architecture: 5 Feature Categories

The product is organized around 5 categories, accessible via the dashboard sidebar. Solo = base layer. Cohort members get everything solo has PLUS the Cohort category.

### 1. Projects (solo)

Create, import, log work, track stages.

- Multiple projects per builder
- GitHub import (auto-create from repos)
- Work logging: commits, releases, manual entries
- Activity feed with timeline
- Project stages and status tracking

### 2. Profile (solo)

Your project page, analytics, sharing, and privacy.

- Project page at `/b/[handle]` — auto-updates from GitHub
- View analytics (total views, daily breakdown, top referrers)
- Privacy control (private → link-only → public)
- Page strength indicator (what actions improve your page)
- Vouch collection and display
- Share/embed buttons, QR code

### 3. Integrations (solo)

GitHub sync, URL monitoring, badges, weekly digest.

- GitHub OAuth + webhook (auto-populate profile, push/deploy events)
- URL health monitoring (live/down status dot)
- Badge embed codes for GitHub README
- Weekly digest email preferences

### 4. Opportunities (solo)

Browse, match, save.

- Public opportunity board (jobs, grants, internships, mentorships)
- Tag-based matching (builder skills ↔ opportunity tags)
- Saved opportunities (bookmarks)
- Community-posted opportunities (any auth user)

### 5. Cohort (cohort-only)

Tools, People, Events, Content — the builder culture layer.

- **Tools**: Workspaces (BMC, documents, export), builder toolkit
- **People**: Pods (4-6 builders), accountability partner matching, sounding board
- **Events**: Weekly sessions, 5-week shipping cycles, demo day
- **Content**: AI tool training, Buffalo resources directory (PUBLIC)

Workspace/Tools features are **cohort-only**. Solo users see a "Join the Cohort" CTA.

### Dashboard (hub)

The dashboard at `/dashboard` is a slim overview hub with summary cards linking to each category page. It is NOT a god-page — it shows quick stats, a cohort countdown (if applicable), and compact links to Profile, Integrations, and Projects.

---

## Systems & Features

### System 1: Project Page Engine

The core product. Everything else feeds the project page or amplifies it.

#### Feature: Project Page (`/b/[handle]`) — BUILT

A single-scroll public page that presents a builder's work professionally. Sections hide when empty for external viewers; builders see guidance.

| Micro-feature                                        | Status    | Description                                  |
| ---------------------------------------------------- | --------- | -------------------------------------------- |
| Identity block (name, photo, one-liner, tags, track) | Built     | Above-the-fold first impression              |
| Live project preview (iframe + status dot)           | Built     | Shows the actual deployed project            |
| Activity heatmap                                     | Built     | Visual proof of consistent work              |
| Animated milestone journey                           | Built     | Week-by-week story of what was built         |
| Vouch display cards                                  | Built     | Endorsements shown inline                    |
| Impact/metrics section                               | Built     | Quantified outcomes                          |
| About + social links                                 | Built     | Builder context                              |
| Matched opportunities                                | Built     | Relevant opportunities shown on project page |
| QR code generation                                   | Built     | Physical sharing affordance                  |
| Share button                                         | Built     | Social sharing                               |
| Adaptive section hiding                              | Built     | Empty sections invisible to visitors         |
| OG image (dynamic, auto-generated)                   | Built     | Social preview card                          |
| Schema markup (JSON-LD)                              | Built     | SEO discoverability                          |
| View tracking                                        | Built     | Records page views with referrer data        |
| Skill tag auto-detection from GitHub                 | Built     | Tags populated from repo languages/topics    |
| Cohort badge                                         | Built     | Trust signal (expandable)                    |
| Before/after transformation card                     | Not built | Visual storytelling for Impact track         |
| Project sub-pages (`/b/[handle]/[project]`)          | Not built | Deep dive into individual projects           |
| Body of Work section (repeat builders)               | Not built | Multiple ventures displayed                  |
| Mentored section (ecosystem leaders)                 | Not built | Mentor impact visualization                  |

#### Feature: View Analytics — BUILT

Builder sees who's looking at their project page. Accessed via Profile section.

| Micro-feature                             | Status    | Description                      |
| ----------------------------------------- | --------- | -------------------------------- |
| Total view count                          | Built     | Lifetime + 7-day rolling         |
| Views by day (chart data)                 | Built     | Daily breakdown                  |
| Top referrers                             | Built     | Where visitors come from (top 5) |
| Dashboard views card                      | Built     | At-a-glance in Profile page      |
| View notifications ("Your work was seen") | Not built | Push/email when someone views    |

#### Feature: Badge Distribution — BUILT

Embeddable badges for deployed projects and GitHub READMEs. Accessed via Integrations section.

| Micro-feature               | Status | Description            |
| --------------------------- | ------ | ---------------------- |
| "Buffalo Builder" SVG badge | Built  | Per-handle, cached 24h |
| "Built with Buffalo" badge  | Built  | For live project sites |
| Embed code copy             | Built  | One-click copy         |

---

### System 2: Work Logging

How builders record what they did, shipped, and learned. Accessed via Projects section.

#### Feature: Milestone Logging — BUILT

Structured weekly entries: shipped / learned / next + evidence links.

| Micro-feature                             | Status | Description                        |
| ----------------------------------------- | ------ | ---------------------------------- |
| Three-field form (shipped, learned, next) | Built  | Core input                         |
| Evidence link attachments                 | Built  | URLs inline with milestones        |
| Track-specific weekly prompts             | Built  | Builder vs. Impact Builder prompts |
| Draft auto-save (localStorage)            | Built  | Never lose work                    |
| Keyboard shortcut submit (Cmd+Enter)      | Built  | Power user affordance              |
| Edit mode for past milestones             | Built  | Correct mistakes                   |
| Validation (5000 char limit)              | Built  | Prevents abuse                     |

#### Feature: Work Entries — BUILT

Flexible work logging: GitHub auto-sync + manual entries.

| Micro-feature                       | Status | Description                   |
| ----------------------------------- | ------ | ----------------------------- |
| GitHub commit auto-logging          | Built  | Commits sync as work entries  |
| GitHub release auto-logging         | Built  | Releases sync as work entries |
| Manual work entry creation          | Built  | Log non-code work             |
| Activity feed with date grouping    | Built  | Timeline view of all work     |
| Project linking (repo URL matching) | Built  | Entries linked to projects    |

#### Feature: Project Context Workspace — BUILT (Cohort-only)

Structured thinking tool: Business Model Canvas, documents, journey, weekly updates.

| Micro-feature         | Status | Description                    |
| --------------------- | ------ | ------------------------------ |
| Business Model Canvas | Built  | 9-block structured canvas      |
| Document Manager      | Built  | File/link organization         |
| Project Journey view  | Built  | Timeline of project evolution  |
| Weekly Updates        | Built  | Structured periodic reflection |
| Version History       | Built  | Track workspace changes        |
| Autosave              | Built  | Fire-and-forget persistence    |
| Import                | Built  | Bring in external data         |

#### Feature: Context Export — BUILT (Cohort-only)

Export project context as markdown for AI agents, evaluators, applications.

| Micro-feature                                 | Status    | Description                     |
| --------------------------------------------- | --------- | ------------------------------- |
| Markdown export (canvas + milestones + links) | Built     | Full project context            |
| JSON export                                   | Not built | Machine-readable format         |
| PDF export                                    | Not built | Human-readable for applications |

---

### System 3: Recognition Network

How builders get witnessed, endorsed, and found.

#### Feature: Vouch Collection — BUILT

Structured endorsements from people who witnessed the work. No auth required to vouch. Accessed via Profile section.

| Micro-feature                                                 | Status    | Description               |
| ------------------------------------------------------------- | --------- | ------------------------- |
| Token-based vouch links (builder sends, anyone submits)       | Built     | Frictionless endorsement  |
| Vouch form (name, role, text)                                 | Built     | 500 char limit            |
| Vouch display on project page                                 | Built     | Quote + attribution cards |
| Dashboard vouch card (send links)                             | Built     | Easy access to share      |
| Invalid/completed token handling                              | Built     | Error states              |
| Structured vouch fields (relationship, contribution, outcome) | Not built | Richer endorsement data   |

#### Feature: Opportunity Feed — BUILT

Public opportunity board matched to builder skills. No auth required to browse. Accessed via Opportunities section.

| Micro-feature                                           | Status    | Description                            |
| ------------------------------------------------------- | --------- | -------------------------------------- |
| Type filters (job, internship, grant, mentorship, etc.) | Built     | Category browsing                      |
| Search                                                  | Built     | Text search                            |
| Tag-based matching (builder tags ↔ opportunity tags)    | Built     | Relevance matching                     |
| Saved opportunities (authenticated)                     | Built     | Personal bookmarks                     |
| Community POST (any auth user can submit)               | Built     | Crowdsourced opportunities             |
| Dashboard opportunity card                              | Built     | At-a-glance matches                    |
| Project page matched opportunities                      | Built     | Shown on public page                   |
| Evaluator rubric view                                   | Not built | Evaluator-facing structured assessment |
| Org contexts (employer-side creation)                   | Not built | Forage-style opt-in model              |

---

### System 4: Automation Layer

Platform intelligence that makes the project page self-updating. Accessed via Integrations section.

#### Feature: GitHub Sync — BUILT

Connect GitHub once, project page auto-updates from code activity.

| Micro-feature                                           | Status | Description        |
| ------------------------------------------------------- | ------ | ------------------ |
| GitHub OAuth flow                                       | Built  | One-click connect  |
| Auto-populate profile (username, avatar, bio, repo URL) | Built  | Zero-effort setup  |
| Tag detection from repo languages + topics              | Built  | Auto-skill-tagging |
| Webhook: push events → update lastActiveAt              | Built  | Activity freshness |
| Webhook: deployment_status → project status             | Built  | Deploy detection   |
| Auto-log commits as work entries                        | Built  | Work log fills in  |
| Auto-log releases as work entries                       | Built  | Releases captured  |

#### Feature: URL Health Monitoring — BUILT

Platform checks if builder's live project is still up.

| Micro-feature                        | Status  | Description                        |
| ------------------------------------ | ------- | ---------------------------------- |
| HEAD request with 5s timeout         | Built   | Status check                       |
| Live/down status dot on project page | Built   | Visual indicator                   |
| Batch processing (groups of 5)       | Built   | Scalable                           |
| CRON-triggered checks                | Built   | Automated                          |
| Auto-screenshot of live project      | Partial | Uses external API, not self-hosted |

#### Feature: Weekly Digest — BUILT

Passive engagement: what happened this week across the platform.

| Micro-feature                                              | Status | Description                       |
| ---------------------------------------------------------- | ------ | --------------------------------- |
| Digest data generation (milestones, opportunities, counts) | Built  | Content assembly                  |
| Personalized HTML email                                    | Built  | Per-builder content               |
| Email opt-out respect                                      | Built  | `emailNotifications` flag         |
| Resend integration                                         | Built  | Email provider (needs env config) |

---

### System 5: Cohort Engine

The 5-week program that builds a builder culture. Not just an amplifier — the cohort is the community moat and the retention mechanism.

#### Feature: Dashboard — BUILT

Builder's home base. Hub-and-spoke model: slim overview with summary cards linking to dedicated pages.

| Micro-feature                                  | Status | Description                      |
| ---------------------------------------------- | ------ | -------------------------------- |
| Welcome header with quick stats                | Built  | Work entries, projects, vouches  |
| Cohort countdown card                          | Built  | Days until next cohort           |
| Profile summary card → /dashboard/profile      | Built  | Handle, project page link        |
| Integrations summary → /dashboard/integrations | Built  | GitHub connection status         |
| Activity CTA → /dashboard/log                  | Built  | Link to work activity            |
| Org links                                      | Built  | Organization dashboard links     |
| Dynamic sidebar (solo vs cohort)               | Built  | Role-based nav with builderMode  |
| CohortGate access control                      | Built  | Cohort-only pages gated with CTA |

#### Feature: Cohort Showcase — BUILT

Public page showing all builders in a cohort.

| Micro-feature           | Status | Description                           |
| ----------------------- | ------ | ------------------------------------- |
| Builder grid with cards | Built  | Name, handle, one-liner, avatar, tags |
| Season/year URL scheme  | Built  | `/cohorts/spring-2026`                |
| SEO metadata            | Built  | Discoverable                          |
| CTA to join             | Built  | Recruitment                           |

#### Feature: Pod Management — BUILT

Small groups (4-6) for accountability during cohort. Accessed via Cohort > My Pod.

| Micro-feature                                      | Status    | Description         |
| -------------------------------------------------- | --------- | ------------------- |
| Pod view with member cards                         | Built     | See your pod        |
| Pod comments                                       | Built     | Async communication |
| Member → project page links                        | Built     | Cross-linking       |
| Pod attestation (members vouch for witnessed work) | Not built | Peer verification   |

#### Feature: Cohort Access Gating — BUILT

Role-based access: solo users see CTA, cohort members see full features.

| Micro-feature                                  | Status | Description                          |
| ---------------------------------------------- | ------ | ------------------------------------ |
| CohortGate component                           | Built  | Loading → gate → children pattern    |
| Workspace editor gated                         | Built  | Solo users see "Join cohort" CTA     |
| Cohort nav items (Home, Tools, Pod, Resources) | Built  | Dynamic sidebar for cohort mode      |
| Solo "Join the Cohort" CTA in sidebar          | Built  | Non-cohort users see recruitment CTA |
| builderMode in auth store                      | Built  | Persisted across sessions            |

---

### System 6: Identity & Auth — BUILT

| Feature                                              | Status |
| ---------------------------------------------------- | ------ |
| LinkedIn OAuth (primary)                             | Built  |
| Email/password auth                                  | Built  |
| Session cookie (server-side, Vercel Edge compatible) | Built  |
| Builder profile                                      | Built  |
| Handle system (`/b/[handle]`)                        | Built  |
| Photo upload                                         | Built  |
| Admin panel (16+ endpoints)                          | Built  |
| Mentor profiles + application                        | Built  |
| Builders directory (search, filter by cohort/track)  | Built  |

---

## What's Not Built (Feature-Level)

Only listing actual features — things a builder would notice and use deliberately.

| Feature                | System       | User Goal                                                   | Priority Signal              |
| ---------------------- | ------------ | ----------------------------------------------------------- | ---------------------------- |
| **Impact Canvas**      | Work Logging | "Structure my non-code impact work"                         | Blocks Impact Builder track  |
| **View Notifications** | Project Page | "Know when someone looks at my work"                        | Solo retention mechanic      |
| **Project Sub-Pages**  | Project Page | "Deep dive into individual projects"                        | Repeat/accomplished builders |
| **Structured Vouches** | Recognition  | "Richer endorsements (relationship, contribution, outcome)" | Trust depth                  |
| **Org Contexts**       | Recognition  | "Employers create contexts, builders opt in"                | Forage model / Layer 3       |
| **Evaluator Rubric**   | Recognition  | "Structured assessment for hiring/grants"                   | Layer 3                      |

---

## Who Needs This (Trigger Moments)

1. **Structural Exclusion** — "The system rejected me" (bootcamp grads, international students, career changers)
2. **Forced Restart** — "Laid off, nothing portable" (5+ years in-house work trapped behind a corporate firewall)
3. **Application Black Hole** — "127 apps, 3 rejections" (job seekers doing everything right, getting nothing back)
4. **First Client Problem** — "Zero reviews = zero visibility" (new freelancers, consultants)
5. **Pivot Proof Gap** — "Years of work, no artifact" (operators, PMs, career changers with invisible impact)
6. **Confidence Crisis** — "Can I call myself a builder?" (self-taught, students, imposter syndrome)
7. **Pitch Moment** — "I need someone to believe" (founders, grant applicants)

## Language Guide

**Use:** "your work is the resume", "everything else is theater", "recognition infrastructure", "project page builds itself", "nothing to show for it", "nobody noticed", "make it real", "be found for what you build", "solo builders get a project page, cohort builders get a career"

**Avoid:** "proof of work" (crypto association), "proof page" (old terminology — use "project page"), "operator builder" (internal jargon — say "impact builder"), "portfolio" alone (implies maintenance burden), "community" as primary pitch (needs critical mass)

## Non-Goals (For Now)

- University partnerships (location for recruiting only)
- Multi-city expansion (prove it in WNY first)
- Platform-as-a-service (don't build for other accelerator operators yet)
- Mobile app
- AI-powered curriculum
- Paid tiers (free always)

## Thesis Evolution

| Version | Date     | Thesis                                                 | Why It Changed                                                                 |
| ------- | -------- | ------------------------------------------------------ | ------------------------------------------------------------------------------ |
| v1      | Feb 2026 | "5-week cohort helps builders ship"                    | Too narrow — only serves active cohort members                                 |
| v2      | Feb 2026 | "Software-first accelerator with two tracks"           | Still cohort-dependent, linear growth                                          |
| v3      | Mar 2026 | "Open builder community where opportunities find you"  | Community-first needs critical mass; no Day 1 solo value                       |
| v4      | Mar 2026 | "You built something. We make sure it counts."         | Solo-first. Recognition > portfolio. Guild > community. Works with 1 user.     |
| v5      | Mar 2026 | "Your work is the resume. Everything else is theater." | Disruptive positioning. 5-category product. Cohort = culture moat, not add-on. |
