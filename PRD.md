# Buffalo Projects - Product Requirements Document

**Version:** 3.0
**Last updated:** 2026-05-16
**Status:** Platform release alignment
**Primary wedge:** Turn your real student projects into dense, sendable pages that make people actually believe you built something.
**Canonical strategy docs:** `docs/WEDGES.md`, `docs/WEDGE_IMPLEMENTATION_MAP.md`

---

## 1. Executive Summary

Buffalo Projects helps students across majors turn real work into dense, sendable project pages they can inspect, improve, publish, send, and strengthen from signals.

The first workflow must be valuable for one student on day one. It should not require a cohort, network, employer marketplace, public directory, or institutional partnership.

The product surface is a compressed project workflow:

```text
Capture one real project.
Structure it.
Diagnose gaps.
Publish the project page.
Send.
Improve from signals.
```

The public artifact is still the project-backed profile. The platform is the workflow around it: each project should collect summary, evidence, milestones, what-this-shows statements, skills demonstrated, outcomes, vouches, density, share links, reusable application assets, and signals from where the project travels.

---

## 2. Platform Release Scope

### P0 platform release loop

1. A student pastes or describes one real thing they built.
2. Buffalo creates a dense project draft with project facts, evidence, and an initial what-this-shows claim.
3. The student fixes the most important density gap.
4. Buffalo shows density, publish state, and the best next action.
5. The student sends a profile or project link toward a goal.
6. Analytics, vouches, and responses point to what project should improve next.

### P0 product surfaces

- Landing page with the profile wedge.
- First-session prompt: `What did you build?`
- Public profile at `/b/[handle]`.
- Project page at `/b/[handle]/[project]`.
- Authenticated Now surface for project intake, review, and next action.
- Project workspace for summary, evidence, density, privacy, and share/export.
- Use surface with profile link, project link, vouch request, opportunity/cohort routing, and `project.md` copy.
- Basic project signals: profile views, project clicks, referrers, and next density recommendations.
- Goal-based distribution: mentor, internship, grant, collaborator, user, or demo-day sends.

---

## 3. Secondary Surfaces

These can exist at launch, but they must not compete with the wedge.

### Advanced send goals

Launch/campaign mechanics are project distribution. They are useful after a dense project exists, but they should stay attached to a specific project, goal, and share link.

### Cohorts

Cohorts are project acceleration: a structured way to create more milestones, evidence, outcomes, vouches, and public projects. They should feel like a workflow accelerator, not a separate community product.

### Opportunities

Opportunities are project routing. They should be framed as places to use projects, not as a generic job board.

### Open source

Open source supports credibility and reuse through docs, project rubrics, examples, and exports. Public protocol/CLI/MCP work is later.

---

## 4. Success Criteria

The launch is wedge-aligned when:

- A new student can create a profile.
- They can add one project.
- The project says what it shows.
- The profile can be shared.
- An external viewer understands the student's work in under 30 seconds.
- The student knows one next density gap to fix.
- The public profile creates a subtle path back to Buffalo Projects.

Primary metrics:

- Profile created.
- First project added.
- First evidence item added.
- Profile published or link-shared.
- Profile link copied.
- Project link copied.
- Goal send created.
- Evidence clicked by viewer.
- Readiness improved.

Secondary metrics:

- Vouch requested/completed.
- `project.md` copied.
- Signals viewed.
- Opportunity saved/applied.
- Cohort interest.

---

## 5. Non-Goals For Launch

Buffalo Projects should not launch as:

- A student LinkedIn.
- A generic portfolio builder.
- A resume builder.
- A job board.
- A cohort-first platform.
- A social feed.
- An employer portal.
- A public project protocol.
- An MCP product.

Those may become adjacent later. The platform release is a compressed project workflow whose public artifact is a project-backed profile.
