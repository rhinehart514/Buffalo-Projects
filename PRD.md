# Buffalo Projects - Product Requirements Document

**Version:** 3.0
**Last updated:** 2026-05-09
**Status:** Platform release alignment
**Primary wedge:** Turn real work into proof you can send
**Canonical strategy docs:** `docs/WEDGES.md`, `docs/WEDGE_IMPLEMENTATION_MAP.md`

---

## 1. Executive Summary

Buffalo Projects helps students turn scattered real work into proof they can inspect, improve, publish, send, and strengthen from signals.

The first workflow must be valuable for one student on day one. It should not require a cohort, network, employer marketplace, public directory, or institutional partnership.

The product surface is a compressed proof workflow:

```text
Capture work.
Structure proof.
Diagnose gaps.
Publish.
Send.
Improve.
```

The public artifact is still the project-backed profile. The platform is the workflow around it: each project should collect summary, evidence, milestones, what-this-proves statements, skills demonstrated, outcomes, vouches, readiness, share links, reusable application assets, and signals from where the proof travels.

---

## 2. Platform Release Scope

### P0 platform release loop

1. A student pastes or describes one real thing they built.
2. Buffalo creates a proof packet with project facts, evidence, and an initial what-this-proves claim.
3. The student fixes the most important missing proof.
4. Buffalo shows readiness, publish state, and the best next action.
5. The student sends a profile or project link toward a goal.
6. Analytics, vouches, and responses point to what proof should improve next.

### P0 product surfaces

- Landing page with the profile wedge.
- First-session prompt: `What did you build?`
- Public profile at `/b/[handle]`.
- Project proof view at `/b/[handle]/[project]`.
- Authenticated Now surface for proof intake, review, and next action.
- Project workspace for summary, evidence, readiness, privacy, and share/export.
- Use surface with profile link, project link, vouch request, opportunity/cohort routing, and `proof.md` copy.
- Basic proof signals: profile views, proof clicks, referrers, and next proof recommendations.
- Goal-based distribution: mentor, internship, grant, collaborator, user, or demo-day sends.

---

## 3. Secondary Surfaces

These can exist at launch, but they must not compete with the wedge.

### Advanced send goals

Launch/campaign mechanics are proof distribution. They are useful after proof exists, but they should stay attached to a specific project, goal, and share link.

### Cohorts

Cohorts are proof acceleration: a structured way to create more milestones, evidence, vouches, and public proof. They should feel like a workflow accelerator, not a separate community product.

### Opportunities

Opportunities are proof routing. They should be framed as places to use proof, not as a generic job board.

### Open source

Open source supports credibility and reuse through docs, proof rubrics, examples, and exports. Public protocol/CLI/MCP work is later.

---

## 4. Success Criteria

The launch is wedge-aligned when:

- A new student can create a profile.
- They can add one project.
- The project says what it proves.
- The profile can be shared.
- An external viewer understands the student's work in under 30 seconds.
- The student knows one next proof item to add.
- The public profile creates a subtle path back to Buffalo Projects.

Primary metrics:

- Profile created.
- First project added.
- First proof item added.
- Profile published or link-shared.
- Profile link copied.
- Project link copied.
- Goal send created.
- Evidence clicked by viewer.
- Readiness improved.

Secondary metrics:

- Vouch requested/completed.
- `proof.md` copied.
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
- A public proof protocol.
- An MCP product.

Those may become adjacent later. The platform release is a compressed proof workflow whose public artifact is a project-backed profile.
