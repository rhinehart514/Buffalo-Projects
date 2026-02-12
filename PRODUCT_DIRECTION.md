# Buffalo Product Direction

> Documented: February 2026
> Status: Active — all decisions locked, ready for implementation

## One-Liner

**Buffalo is a software-first builder accelerator** — a free 10-week cohort program for anyone who wants to build something that differentiates their career. Not just startups. Not just tech. Anyone with a project and the drive to execute.

## Core Decisions (Locked)

| Decision        | Answer                                  | Rationale                                                               |
| --------------- | --------------------------------------- | ----------------------------------------------------------------------- |
| Format          | 10-week seasonal cohort                 | Creates cadence, accountability, community                              |
| Brand scope     | City-agnostic platform                  | "Buffalo" is the brand, not a geographic limit                          |
| First community | Western New York                        | Where we recruit first, where the heart is                              |
| Governance      | Independent, community-run              | No university dependency. Location is a recruitment pond, not a partner |
| Approach        | Software-first                          | The platform IS the accelerator experience                              |
| Post-program    | Community + workspace + future cohorts  | You never leave Buffalo                                                 |
| Builder tracks  | Two: Startup Builder & Operator Builder | For anyone building — not just founders                                 |
| Codebase        | Full teardown is on the table           | Existing code serves the new direction, not the other way around        |

## Two Tracks

### Startup Builder Track

"Build your company."

Traditional accelerator framing. You have an idea or early-stage company. Over 10 weeks you validate, build, and ship.

- BMC Canvas is the core workspace tool (exists today)
- Market validation, customer discovery, revenue modeling
- Milestones oriented around shipping to real customers
- Demo Day = pitch your company

### Operator Builder Track

"Build something that changes how you work."

Not starting a company — creating impact where you already are. A nurse redesigning patient onboarding. A marketer building a campaign system. A manager creating a workflow that saves their team 10 hours a week. A teacher rethinking their curriculum.

- Impact Canvas (6 blocks: Current State, Root Causes, Stakeholders, Desired State, Your Solution, Impact Metrics)
- Oriented around problem → solution → measurable impact
- Milestones oriented around delivering real results to your team/org/community
- Demo Day = show what you built and the impact it had

### Shared Across Both Tracks

- Evidence uploads (prove what you built)
- Peer feedback from cohort
- Progress tracking (week-by-week)
- Publishing/showcase (portfolio of work)
- Community access
- Builder profile

## Three Product Layers

### Layer 1: Cohort Engine

What makes it a program, not just a tool.

- Application flow (apply → accepted → join cohort)
- Cohort identity ("Spring 2026 Cohort" — name, members, timeline)
- Week-by-week progression (10 milestones with prompts/deliverables)
- Cohort dashboard (see peers, their progress, your week)
- Demo Day showcase (end-of-cohort publishing event)

### Layer 2: Track-Specific Workspaces

Where the two builder types diverge.

- Startup track: BMC Canvas + validation tools (partially exists)
- Operator track: Impact Canvas (6 blocks) + weekly build logs
- Both share: evidence, progress tracking, peer feedback, publishing

### Layer 3: Community + Retention

Why you never leave.

- Alumni network (past cohort members keep access)
- Mentor role (alumni mentor future cohorts)
- Community feed (updates, wins, asks)
- Ongoing workspace (keep building after program ends)
- Future cohorts (apply again or mentor)

## What Exists vs. What's Needed

### Keep

- Auth system (works)
- BMC Canvas (startup track core)
- Profile system (becomes builder profile)
- Version history (shows builder journey)
- Evidence uploads (proves work)

### Reshape

- Workspace editor → add track logic, cohort context
- Publishing/gallery → Demo Day showcase
- Give/Ask matching → cohort peer matching
- Onboarding modals → cohort onboarding
- TwentySix routes (`app/26/`) → cohort infrastructure

### Cut

- EdWorkspace (doesn't fit new direction)
- Landing page (complete rebuild for new positioning)

### Build New

- Cohort engine (application, progression, dashboard)
- Impact Canvas (6-block operator track workspace)
- Community layer (feed, alumni, mentoring)
- Week-by-week milestone system (reflections + build logs)
- Pod system (auto-assignment, pod dashboard)
- Demo Day showcase (public gallery, voting)
- Landing page (complete rebuild for accelerator positioning)
- Mentor profiles page (content in codebase)

## Resolved Questions (from 10-agent brainstorm)

1. **Operator track workspace** → **Impact Canvas** (6 blocks: Current State, Root Causes, Stakeholders, Desired State, Your Solution, Impact Metrics)
2. **10-week curriculum arc** → 3 phases: Foundation (W1-3), Build (W4-7), Ship (W8-10) with weekly rituals
3. **Cohort size** → **Unlimited enrollment**, personal experience via auto-assigned pods of 4-6
4. **Facilitator model** → **Platform delivers curriculum** (not a person). Mentors do office hours, not teaching
5. **Feature set for Cohort 1 MVP** → See `BUFFALO_ACCELERATOR_PLAN.md` Phase 1

## Resolved Questions (Final 3 — Feb 2026)

1. **Revenue model** → **Free. Always.** Open-source accelerator. No paid tiers, no freemium. Funded by community sponsorship if needed, never extraction.
2. **Application filter** → **Minimal.** Everyone gets in. Application exists to collect data for pod matching and create commitment signal, not to gatekeep.
3. **Mission/Governance docs** → **Rewrite now.** MISSION.md and GOVERNANCE.md updated for accelerator direction.

## Non-Goals (For Now)

- University partnerships (location for recruiting only)
- Multi-city expansion (prove it in WNY first)
- Platform-as-a-service (don't build for other accelerator operators yet)
- Mobile app
- AI-powered curriculum
