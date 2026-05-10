# Buffalo Projects - Product Requirements Document

**Version:** 3.0
**Last updated:** 2026-05-09
**Status:** MVP++ launch alignment
**Primary wedge:** A profile that proves what you built
**Canonical strategy docs:** `docs/WEDGES.md`, `docs/WEDGE_IMPLEMENTATION_MAP.md`

---

## 1. Executive Summary

Buffalo Projects helps students turn real work into a project-backed profile that makes their projects legible, credible, and shareable.

The first product must be valuable for one student on day one. It should not require a cohort, network, employer marketplace, public directory, or institutional partnership.

The product surface is familiar:

```text
Create profile.
Add projects.
Prove the work.
Share anywhere.
```

The internal product is denser: each project should collect summary, evidence, milestones, what-this-proves statements, skills demonstrated, outcomes, vouches, readiness, share links, and reusable application assets.

---

## 2. MVP++ Scope

### P0 launch loop

1. A student creates a profile.
2. They add one project.
3. They attach at least one proof item: repo, live URL, screenshot, doc, metric, or progress note.
4. Buffalo shows what the project proves and what proof is missing.
5. The student publishes or link-shares the profile.
6. A reviewer can inspect the profile and understand the work in under 30 seconds.

### P0 product surfaces

- Landing page with the profile wedge.
- First-session prompt: `What did you build?`
- Public profile at `/b/[handle]`.
- Project proof view at `/b/[handle]/[project]`.
- Authenticated Now surface for proof intake, review, and next action.
- Project workspace for summary, evidence, readiness, privacy, and share/export.
- Use surface with profile link, project link, vouch request, opportunity/cohort routing, and `proof.md` copy.
- Basic proof signals: profile views, proof clicks, referrers, and next proof recommendations.

---

## 3. Secondary Surfaces

These can exist at launch, but they must not compete with the wedge.

### Advanced send goals

Launch/campaign mechanics are advanced share goals. They are useful after proof exists, but they are not the first product promise.

### Cohorts

Cohorts should be teased as proof acceleration: a structured way to create more milestones, evidence, and public proof. They are not the main wedge.

### Opportunities

Opportunities are downstream utility. They should be framed as places to use proof, not as a generic job board.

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

Those may become adjacent later. The launch product is a project-backed profile that proves what a student built.
