# Buffalo Product Direction

> Documented: February 2026
> Updated: March 2026 — Thesis 3 (ecosystem reframe)
> Status: Active — all decisions locked, ready for implementation

## One-Liner

**Buffalo is an open builder community where opportunities find you.** The cohort gets you started. The platform keeps you connected. Free, open-source, for anyone building something that differentiates their career.

## Core Decisions (Locked)

| Decision        | Answer                                  | Rationale                                                               |
| --------------- | --------------------------------------- | ----------------------------------------------------------------------- |
| Format          | Open platform + seasonal cohorts       | Platform is always available; cohorts create cadence + accountability    |
| Brand scope     | City-agnostic platform                  | "Buffalo" is the brand, not a geographic limit                          |
| First community | Western New York                        | Where we recruit first, where the heart is                              |
| Governance      | Independent, community-run              | No university dependency. Location is a recruitment pond, not a partner |
| Approach        | Software-first                          | The platform IS the accelerator experience                              |
| Post-program    | Community + workspace + opportunities   | You never leave Buffalo — the opportunity ecosystem is why you stay     |
| Builder tracks  | Two: Startup Builder & Operator Builder | For anyone building — not just founders                                 |
| Codebase        | Full teardown is on the table           | Existing code serves the new direction, not the other way around        |

## Two Tracks

### Startup Builder Track

"Build your company."

Traditional accelerator framing. You have an idea or early-stage company. Over 5 weeks you validate, build, and ship.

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

### Layer 1: Builder Platform (Solo Mode)

The always-available workspace. No cohort required.

- Project workspace with milestones and evidence uploads
- Builder profile and proof page (/b/[handle])
- Track selection (Startup or Operator)
- Progress tracking and build logs
- Available to anyone, anytime — the foundation everything else builds on

### Layer 2: Cohort Engine (Seasonal Program)

What makes it an accelerator, not just a tool. 5-week seasonal program.

- Application flow (apply → accepted → join cohort)
- Cohort identity ("Spring 2026 Cohort" — name, members, timeline)
- Week-by-week progression (5 weekly milestones with prompts/deliverables)
- Pod accountability (auto-assigned groups of 4-6)
- Cohort dashboard (see peers, their progress, your week)
- Demo Day showcase (end-of-cohort publishing event)

### Layer 3: Opportunity Ecosystem (Retention Layer)

Why you stay. The open feed that connects building to outcomes.

- Opportunity feed (internships, jobs, grants, mentorships, events)
- Org contexts (employers/orgs post opportunities, builders opt in)
- Tag matching (opportunities matched to builder's project tags)
- Community feed (updates, wins, asks from all builders)
- Alumni network (past cohort members keep access, mentor future cohorts)
- Open to all builders — cohort alumni and solo builders alike

## What Exists vs. What's Needed

### Keep

- Auth system (works)
- BMC Canvas (startup track core)
- Profile system (becomes builder profile)
- Version history (shows builder journey)
- Evidence uploads (proves work)
- Opportunity feed (public, filterable, in nav)
- Dashboard with milestone submission
- Proof pages (/b/[handle])

### Reshape

- Workspace editor → add track logic, solo mode support
- Publishing/gallery → Demo Day showcase
- Give/Ask matching → cohort peer matching
- Onboarding modals → solo builder onboarding (no cohort required)
- TwentySix routes (`app/26/`) → cohort infrastructure
- Dashboard → support both cohort members and solo builders

### Cut

- EdWorkspace (doesn't fit new direction)
- Landing page (complete rebuild for ecosystem positioning)

### Build New

- Solo builder onboarding (project without cohort)
- Impact Canvas (6-block operator track workspace)
- Org-side opportunity creation (contexts, not just listings)
- Tag-to-opportunity matching engine
- Community layer (feed, alumni, mentoring)
- Demo Day showcase (public gallery, voting)
- Landing page (complete rebuild for ecosystem positioning)
- Mentor profiles page (content in codebase)

## Resolved Questions (from 10-agent brainstorm)

1. **Operator track workspace** → **Impact Canvas** (6 blocks: Current State, Root Causes, Stakeholders, Desired State, Your Solution, Impact Metrics)
2. **5-week curriculum arc** → Orientation (W1), Build (W2), Distribute (W3), Iterate (W4), Demo Day (W5) with weekly milestones
3. **Cohort size** → **Unlimited enrollment**, personal experience via auto-assigned pods of 4-6
4. **Facilitator model** → **Platform delivers curriculum** (not a person). Mentors do office hours, not teaching
5. **Feature set for Cohort 1 MVP** → See `BUFFALO_ACCELERATOR_PLAN.md` Phase 1

## Resolved Questions (Final 3 — Feb 2026)

1. **Revenue model** → **Free. Always.** Open-source accelerator. No paid tiers, no freemium. Funded by community sponsorship if needed, never extraction.
2. **Application filter** → **Minimal.** Everyone gets in. Application exists to collect data for pod matching and create commitment signal, not to gatekeep.
3. **Mission/Governance docs** → **Rewrite now.** MISSION.md and GOVERNANCE.md updated for accelerator direction.

## Resolved Questions (Mar 2026 — Thesis 3)

1. **What's the return trigger?** → **Opportunity ecosystem.** Builders come back for new opportunities matched to their project work, not just milestone deadlines.
2. **Do you need a cohort to use Buffalo?** → **No.** Solo mode is always available. The cohort is an accelerant, not a gate.
3. **What's the moat?** → **Local ecosystem knowledge.** Tech Buffalo, 43North, UB — curated opportunities that generic job boards don't have.

## Non-Goals (For Now)

- University partnerships (location for recruiting only)
- Multi-city expansion (prove it in WNY first)
- Platform-as-a-service (don't build for other accelerator operators yet)
- Mobile app
- AI-powered curriculum
