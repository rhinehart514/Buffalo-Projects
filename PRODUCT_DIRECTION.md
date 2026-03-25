# Buffalo Product Direction

> Documented: February 2026
> Updated: March 2026 — Thesis 4 (the modern guild)
> Status: Active — thesis locked, implementation evolving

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

### Builder Track

"Show what you shipped."

You're building a product, a project, a tool. The workspace helps you structure your thinking. The proof page shows what you shipped with evidence.

- Project Context workspace (evolved BMC — structured, AI-exportable, living document)
- Evidence links, screenshots, deploy tracking
- Work logs oriented around shipping
- Proof page shows: what you built, how it evolved, what impact it had

### Impact Builder Track

"Show what you changed."

You're not shipping a product — you're creating impact where you already are. A nurse redesigning patient intake. A PM automating a workflow. A teacher rebuilding curriculum.

- Impact Canvas (What was broken → What you changed → Who was affected → Measurable result → Evidence)
- Oriented around problem → solution → measurable impact
- Work logs oriented around outcomes
- Proof page shows: what you changed, the before/after, the metric that proves it

### Shared Across Both Tracks

- Work logging (flexible, not milestone-gated)
- Evidence uploads and links
- Proof page (/b/[handle]) — auto-populated, shareable, permanent
- Project Context export (markdown for AI agents, JSON for machines, PDF for humans)
- Vouches from qualified peers
- "Built with Buffalo" badge for deployed projects
- Optional weekly prompts for structure
- Tag-based opportunity matching

## Three Product Layers

### Layer 1: Proof Engine (Solo — Day 1 Value)

The always-available core. Works with 1 user, zero community.

- Project Context workspace (Builder Canvas or Impact Canvas)
- Work logging — "What did you do? Link? Result?"
- Proof page at /b/[handle] — auto-populates from work logs
- GitHub activity sync, deploy detection, live site monitoring
- Auto-narrative generation from work log entries
- Structured vouches from anyone
- Context export for AI agents (Claude, ChatGPT, etc.)
- Badge embed codes for GitHub README, deployed projects
- Proof page view notifications ("Your work was seen")

### Layer 2: Guild Structure (Cohort — Amplifier)

Optional 5-week program that accelerates the proof page journey. The guild apprenticeship.

- Cohort identity ("Spring 2026 Cohort")
- Weekly prompts with track-specific deliverables
- Pod accountability (groups of 4-6 who witness each other's work)
- Pod attestation — pod members vouch for what they saw
- Demo Day — public showcase of proof pages
- Mentor sessions — structured, not lectures
- Cohort completion as institutional credential

### Layer 3: Trust Network (Evaluation — Why You're Found)

The layer that connects builders to opportunities. Not a job board — a trust-verified talent pipeline.

- Opportunity feed (internships, jobs, grants, mentorships, events)
- Org contexts (any evaluator — employers, investors, grant committees, collaborators)
- Matching by work (what you built + your tags → relevant opportunities)
- "Open to" signals on proof page (job, freelance, mentorship, collaboration, investment)
- Proof page as structured data API (/api/b/[handle].json)
- Mentor attribution (mentors get proof of their impact too)
- Local ecosystem trust (WNY orgs know the cohort organizers, verify the process)

## The Guild Mapping

| Guild Function         | Buffalo's Version                                       |
| ---------------------- | ------------------------------------------------------- |
| Apprenticeship         | Cohort (optional) or solo work logs with weekly prompts |
| Journeyman recognition | First proof page with shipped work + vouch              |
| Masterpiece review     | Proof page + vouches + impact metrics                   |
| Guild membership       | "Buffalo Builder" — ongoing, present-tense identity     |
| Guild seal             | "Built with Buffalo" badge on deployed projects         |

## Project Context Engine

The workspace is a living, structured document that serves every audience:

**For the builder:** Think through your project progressively. Problem → Solution → Evidence → Stack → Users → Metrics → Learnings → What's Next.

**For AI agents:** Export as `buffalo-context.md`. Drop into Claude/ChatGPT for instant project context. No more "let me explain my project..." every session.

**For evaluators:** Structured, verifiable, timestamped project data. Investors, hiring managers, mentors, collaborators, grant committees all read from the same source.

**For applications:** Auto-fill accelerator applications, grant applications, job applications from one source of truth.

One input. Multiple outputs. The workspace that works for you across every context.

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

## What Exists vs. What's Needed

### Keep + Evolve

- Auth system → works, session cookie fix deployed
- BMC Canvas → evolve to Project Context Engine (Builder Canvas)
- Profile system → builder profile feeding proof page
- Evidence uploads → expand to auto-screenshot, deploy detection
- Opportunity feed → expand to trust network with org contexts
- Dashboard → reframe around work logging, not milestones
- Proof pages → add auto-narrative, metric hero, structured vouches, AI export

### Build New

- Impact Canvas (Impact Builder track workspace)
- Project Context export (markdown, JSON, PDF)
- GitHub activity sync (webhook → proof page)
- Deploy detection + live site monitoring
- Structured vouches (relationship, contribution, outcome)
- Auto-narrative generation from work logs
- Proof page view notifications
- Evaluator rubric view (Outcome, Constraints, Reproducibility, Communication)
- "Built with Buffalo" badge distribution mechanic
- Weekly self-digest email

### Cut

- EdWorkspace (doesn't fit direction)
- "Milestones" as rigid weekly gates (replace with flexible work logs)
- Application as gatekeeping (sign up directly, application is optional data collection)
- "Community feed" as launch feature (defer until critical mass)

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
