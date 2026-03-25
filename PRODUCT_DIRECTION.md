# Buffalo Product Direction

> Documented: February 2026
> Updated: March 25, 2026 — Feature hierarchy audit
> Status: Active — thesis locked, feature inventory current

## One-Liner

**You built something. We make sure it counts.** Buffalo is the modern guild for people who build things — a proof page that builds itself as you work, verified by people who witnessed it.

## The Thesis

The craft guild is dead. It used to provide apprenticeship, peer recognition, masterpiece review, membership, and a seal on your work. The degree replaced it 200 years ago. The degree is dying now (85% of employers claim skills-based hiring; 0.14% actually do it). Nothing has replaced it.

Buffalo is the replacement. Not a portfolio tool (stale in 3 months). Not a community (needs critical mass). Not a program (3-6% self-paced completion). A **recognition engine** — where your work is witnessed, verified, and made permanent.

## The Job

The job is not "build a portfolio." The job is:

**"Have my work — and therefore myself — confirmed as real and legitimate by someone whose opinion I respect."**

Three layers:

- **Functional:** A proof page that builds itself as you work. Not a portfolio you'll never update.
- **Emotional:** Your work is real. Someone who gets what you did confirms it matters.
- **Social:** Be found for what you build. Not who you know. Not how you perform online.

## Core Decisions (Locked)

| Decision       | Answer                                 | Rationale                                                          |
| -------------- | -------------------------------------- | ------------------------------------------------------------------ |
| Format         | Solo-first platform + optional cohorts | Proof page works with 1 user. Cohort amplifies but isn't required. |
| Brand scope    | City-agnostic platform                 | "Buffalo" is the brand, not a geographic limit                     |
| First market   | Western New York                       | Where we recruit first, where the ecosystem relationships are      |
| Governance     | Independent, community-run             | No university dependency                                           |
| Approach       | Software-first                         | The platform IS the guild infrastructure                           |
| Revenue        | Free. Always.                          | Open-source. Funded by org partnerships, never extraction.         |
| Builder tracks | Two: Builder + Impact Builder          | For anyone building — startup founders AND operators/PMs/makers    |
| Core product   | The proof page                         | Everything else feeds the proof page or amplifies it               |

## Two Tracks

### Builder Track — "Show what you shipped."

You're building a product, a project, a tool. The workspace helps you structure your thinking. The proof page shows what you shipped with evidence.

### Impact Builder Track — "Show what you changed."

You're not shipping a product — you're creating impact where you already are. A nurse redesigning patient intake. A PM automating a workflow. A teacher rebuilding curriculum.

### Shared Across Both

- Work logging (flexible, not milestone-gated)
- Evidence uploads and links
- Proof page (`/b/[handle]`) — auto-populated, shareable, permanent
- Project Context export (markdown for AI agents, JSON for machines)
- Vouches from qualified peers
- "Built with Buffalo" badge for deployed projects
- Tag-based opportunity matching

---

## Product Hierarchy

> Outcome → System → Feature → Micro-feature → Interaction
>
> Features are discrete, shippable units with a clear user goal.
> Micro-features are behaviors that make a feature feel 100% instead of 80%.
> Interactions are atomic UI moments — invisible until absent.

### Outcome

**Builders have permanent, living proof of what they built — and get found for it.**

Two measurable behaviors:

1. A builder shares their proof page URL with someone who matters
2. An evaluator finds a builder through the platform

---

## Systems & Features

### System 1: Proof Engine

The core product. Everything else feeds the proof page or amplifies it.

#### Feature: Proof Page (`/b/[handle]`) — BUILT

A single-scroll public page that presents a builder's work professionally. Sections hide when empty for external viewers; builders see guidance.

| Micro-feature                                        | Status    | Description                                |
| ---------------------------------------------------- | --------- | ------------------------------------------ |
| Identity block (name, photo, one-liner, tags, track) | Built     | Above-the-fold first impression            |
| Live project preview (iframe + status dot)           | Built     | Shows the actual deployed project          |
| Activity heatmap                                     | Built     | Visual proof of consistent work            |
| Animated milestone journey                           | Built     | Week-by-week story of what was built       |
| Vouch display cards                                  | Built     | Endorsements shown inline                  |
| Impact/metrics section                               | Built     | Quantified outcomes                        |
| About + social links                                 | Built     | Builder context                            |
| Matched opportunities                                | Built     | Relevant opportunities shown on proof page |
| QR code generation                                   | Built     | Physical sharing affordance                |
| Share button                                         | Built     | Social sharing                             |
| Adaptive section hiding                              | Built     | Empty sections invisible to visitors       |
| OG image (dynamic, auto-generated)                   | Built     | Social preview card                        |
| Schema markup (JSON-LD)                              | Built     | SEO discoverability                        |
| View tracking                                        | Built     | Records page views with referrer data      |
| Skill tag auto-detection from GitHub                 | Built     | Tags populated from repo languages/topics  |
| Cohort badge                                         | Built     | Trust signal (expandable)                  |
| Before/after transformation card                     | Not built | Visual storytelling for Impact track       |
| Project sub-pages (`/b/[handle]/[project]`)          | Not built | Deep dive into individual projects         |
| Body of Work section (repeat builders)               | Not built | Multiple ventures displayed                |
| Mentored section (ecosystem leaders)                 | Not built | Mentor impact visualization                |

#### Feature: View Analytics — BUILT

Builder sees who's looking at their proof page.

| Micro-feature                             | Status    | Description                      |
| ----------------------------------------- | --------- | -------------------------------- |
| Total view count                          | Built     | Lifetime + 7-day rolling         |
| Views by day (chart data)                 | Built     | Daily breakdown                  |
| Top referrers                             | Built     | Where visitors come from (top 5) |
| Dashboard views card                      | Built     | At-a-glance on dashboard         |
| View notifications ("Your work was seen") | Not built | Push/email when someone views    |

#### Feature: Badge Distribution — BUILT

Embeddable badges for deployed projects and GitHub READMEs.

| Micro-feature               | Status | Description            |
| --------------------------- | ------ | ---------------------- |
| "Buffalo Builder" SVG badge | Built  | Per-handle, cached 24h |
| "Built with Buffalo" badge  | Built  | For live project sites |
| Embed code copy (dashboard) | Built  | One-click copy         |

---

### System 2: Work Logging

How builders record what they did, shipped, and learned.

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

#### Feature: Project Context Workspace — BUILT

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

#### Feature: Context Export — BUILT

Export project context as markdown for AI agents, evaluators, applications.

| Micro-feature                                 | Status    | Description                     |
| --------------------------------------------- | --------- | ------------------------------- |
| Markdown export (canvas + milestones + links) | Built     | Full project context            |
| JSON export                                   | Not built | Machine-readable format         |
| PDF export                                    | Not built | Human-readable for applications |

#### Feature: Impact Canvas — NOT BUILT

Dedicated workspace for Impact Builder track (non-code builders).

| Micro-feature                                                         | Status    | Description                |
| --------------------------------------------------------------------- | --------- | -------------------------- |
| What was broken → What you changed → Who affected → Result → Evidence | Not built | Impact-specific structure  |
| Before/after framing                                                  | Not built | Visual comparison          |
| Metric-oriented prompts                                               | Not built | Quantified impact guidance |

---

### System 3: Recognition Network

How builders get witnessed, endorsed, and found.

#### Feature: Vouch Collection — BUILT

Structured endorsements from people who witnessed the work. No auth required to vouch.

| Micro-feature                                                 | Status    | Description               |
| ------------------------------------------------------------- | --------- | ------------------------- |
| Token-based vouch links (builder sends, anyone submits)       | Built     | Frictionless endorsement  |
| Vouch form (name, role, text)                                 | Built     | 500 char limit            |
| Vouch display on proof page                                   | Built     | Quote + attribution cards |
| Dashboard vouch card (send links)                             | Built     | Easy access to share      |
| Invalid/completed token handling                              | Built     | Error states              |
| Structured vouch fields (relationship, contribution, outcome) | Not built | Richer endorsement data   |

#### Feature: Opportunity Feed — BUILT

Public opportunity board matched to builder skills. No auth required to browse.

| Micro-feature                                           | Status    | Description                            |
| ------------------------------------------------------- | --------- | -------------------------------------- |
| Type filters (job, internship, grant, mentorship, etc.) | Built     | Category browsing                      |
| Search                                                  | Built     | Text search                            |
| Tag-based matching (builder tags ↔ opportunity tags)    | Built     | Relevance matching                     |
| Saved opportunities (authenticated)                     | Built     | Personal bookmarks                     |
| Community POST (any auth user can submit)               | Built     | Crowdsourced opportunities             |
| Dashboard opportunity card                              | Built     | At-a-glance matches                    |
| Proof page matched opportunities                        | Built     | Shown on public page                   |
| Evaluator rubric view                                   | Not built | Evaluator-facing structured assessment |
| Org contexts (employer-side creation)                   | Not built | Forage-style opt-in model              |

---

### System 4: Automation Layer

Platform intelligence that makes the proof page self-updating.

#### Feature: GitHub Sync — BUILT

Connect GitHub once, proof page auto-updates from code activity.

| Micro-feature                                           | Status | Description        |
| ------------------------------------------------------- | ------ | ------------------ |
| GitHub OAuth flow                                       | Built  | One-click connect  |
| Auto-populate profile (username, avatar, bio, repo URL) | Built  | Zero-effort setup  |
| Tag detection from repo languages + topics              | Built  | Auto-skill-tagging |
| Webhook: push events → update lastActiveAt              | Built  | Activity freshness |
| Webhook: deployment_status → project status             | Built  | Deploy detection   |

#### Feature: URL Health Monitoring — BUILT

Platform checks if builder's live project is still up.

| Micro-feature                      | Status  | Description                        |
| ---------------------------------- | ------- | ---------------------------------- |
| HEAD request with 5s timeout       | Built   | Status check                       |
| Live/down status dot on proof page | Built   | Visual indicator                   |
| Batch processing (groups of 5)     | Built   | Scalable                           |
| CRON-triggered checks              | Built   | Automated                          |
| Auto-screenshot of live project    | Partial | Uses external API, not self-hosted |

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

The 5-week program that accelerates proof page creation. Amplifier, not core.

#### Feature: Dashboard — BUILT

Builder's home base. Six states: loading, error, not-signed-in, not-builder, ready, solo.

| Micro-feature                                                     | Status    | Description                  |
| ----------------------------------------------------------------- | --------- | ---------------------------- |
| Pre-launch state (setup prompts, countdown, curriculum preview)   | Built     | Before cohort starts         |
| Active state (week context, milestone form, pod status)           | Built     | During cohort                |
| Post-cohort state (proof page preview, share, keep-alive prompts) | Built     | After cohort ends            |
| Solo state (non-cohort builders)                                  | Built     | Solo onboarding              |
| Identity card                                                     | Built     | Name, one-liner, tags, track |
| Timeline (past milestones)                                        | Built     | Scrollable history           |
| Project preview card                                              | Built     | Live site iframe             |
| Network card (pod members)                                        | Built     | Social accountability        |
| Integrations card (GitHub, settings)                              | Built     | Connection management        |
| Export card                                                       | Built     | Context export access        |
| Metric widget                                                     | Built     | Custom metric tracking       |
| Pod effort signals ("3 of 5 submitted")                           | Not built | Social proof nudge           |
| Goal gradient progress bar                                        | Not built | Motivation mechanic          |
| "You shipped" celebration moment                                  | Not built | Confetti/animation on submit |
| Implementation intention prompt ("what + when")                   | Not built | Commitment device            |

#### Feature: Cohort Showcase — BUILT

Public page showing all builders in a cohort.

| Micro-feature           | Status | Description                           |
| ----------------------- | ------ | ------------------------------------- |
| Builder grid with cards | Built  | Name, handle, one-liner, avatar, tags |
| Season/year URL scheme  | Built  | `/cohorts/spring-2026`                |
| SEO metadata            | Built  | Discoverable                          |
| CTA to join             | Built  | Recruitment                           |

#### Feature: Pod Management — BUILT

Small groups (4-6) for accountability during cohort.

| Micro-feature                                      | Status    | Description         |
| -------------------------------------------------- | --------- | ------------------- |
| Pod view with member cards                         | Built     | See your pod        |
| Pod comments                                       | Built     | Async communication |
| Member → proof page links                          | Built     | Cross-linking       |
| Pod attestation (members vouch for witnessed work) | Not built | Peer verification   |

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
| **View Notifications** | Proof Engine | "Know when someone looks at my work"                        | Solo retention mechanic      |
| **Project Sub-Pages**  | Proof Engine | "Deep dive into individual projects"                        | Repeat/accomplished builders |
| **Structured Vouches** | Recognition  | "Richer endorsements (relationship, contribution, outcome)" | Trust depth                  |
| **Org Contexts**       | Recognition  | "Employers create contexts, builders opt in"                | Forage model / Layer 3       |
| **Evaluator Rubric**   | Recognition  | "Structured assessment for hiring/grants"                   | Layer 3                      |

## Micro-features Not Built (grouped by parent)

| Parent Feature | Micro-feature                    | Impact                             |
| -------------- | -------------------------------- | ---------------------------------- |
| Proof Page     | Before/after transformation card | Impact Builder visual storytelling |
| Proof Page     | Project sub-pages                | Depth for accomplished builders    |
| Proof Page     | Body of Work section             | Multiple ventures                  |
| Proof Page     | Mentored section                 | Mentor impact viz                  |
| Context Export | JSON export                      | Machine-readable                   |
| Context Export | PDF export                       | Application-ready                  |
| Dashboard      | Pod effort signals               | Social proof nudge                 |
| Dashboard      | Goal gradient                    | Motivation mechanic                |
| Dashboard      | Celebration moment               | Dopamine on submit                 |
| Dashboard      | Implementation intention prompt  | Commitment device                  |
| Pod            | Pod attestation                  | Peer verification                  |
| URL Monitor    | Self-hosted screenshot           | Remove external dependency         |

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

**Use:** "nothing to show for it", "nobody noticed", "your work counts", "make it real", "be found for what you build", "your proof page builds itself"

**Avoid:** "proof of work" (crypto association), "operator builder" (internal jargon — say "impact builder"), "portfolio" alone (implies maintenance burden), "community" as primary pitch (needs critical mass)

## Non-Goals (For Now)

- University partnerships (location for recruiting only)
- Multi-city expansion (prove it in WNY first)
- Platform-as-a-service (don't build for other accelerator operators yet)
- Mobile app
- AI-powered curriculum
- Paid tiers (free always)

## Thesis Evolution

| Version | Date     | Thesis                                                | Why It Changed                                                             |
| ------- | -------- | ----------------------------------------------------- | -------------------------------------------------------------------------- |
| v1      | Feb 2026 | "5-week cohort helps builders ship"                   | Too narrow — only serves active cohort members                             |
| v2      | Feb 2026 | "Software-first accelerator with two tracks"          | Still cohort-dependent, linear growth                                      |
| v3      | Mar 2026 | "Open builder community where opportunities find you" | Community-first needs critical mass; no Day 1 solo value                   |
| v4      | Mar 2026 | "You built something. We make sure it counts."        | Solo-first. Recognition > portfolio. Guild > community. Works with 1 user. |
