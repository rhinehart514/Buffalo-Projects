# Velocity GTM Run

Date: 2026-05-21
Mode: today
Product: Buffalo Projects
Repo: /Users/laneyfraass/Buffalo-Projects
Operator: solo founder

## Output Type

- [x] PATCH
- [ ] REPORT ONLY
- [ ] REFUSE

Reason if report-only or refuse: n/a

## Files Inspected

- git log -5 --stat (commits f762f110, ddc3e9b4, 327fe270, 0c82267e, 0fefb629)
- apps/web/app/(public)/_components/HomeScreen.tsx
- apps/web/app/(public)/page.tsx
- apps/web/app/(public)/example/page.tsx
- apps/web/public/llms.txt
- DOMAIN.md
- skill config.json, gotchas.md

## Reality Read

Product: A free, agent-readable network where students publish shipped work as a proof page at `/b/[handle]`; mentors vouch; orgs search by what was built.
User: College builders (publish side), orgs/recruiters/mentors (discover side).
ICP / audience wedge: Buffalo college builders who just shipped something real — hackathon teams, club project leads, course-project shippers — and have nowhere permanent to put it.
Pain: After the demo, the work disappears. Devpost rots, the repo goes stale, the resume flattens it to one line. Nobody comes looking, and when they do there is nothing to read.
Current workaround: Devpost page, a GitHub repo, a LinkedIn bullet, a Notion doc, a PDF resume.
Customer language: "show your work," "what I built," "after the demo day," "before/after," "shipped."
Buying trigger: Someone is about to come looking — a recruiter, a grant, a mentor, a hiring agent — and the builder has no single link to send.
Current offer: Free proof page, 3 minutes to publish. Free for students, mentors, orgs. No paid SKU live; the intended SKU is a billable org Contact.
Current value moment: The published `/b/[handle]` page — one sendable link.
Current proof: None real. `/example` is fictional (Maya Chen). `/discover` is empty. The homepage is 100% claim.
Current artifact surface: `/example` (fictional), `/b/[handle]` (no real instances), llms.txt, .well-known/buffalo.json, MCP, CLI.
Current distribution surface: Homepage, /example, /mentors, /programs, /in/buffalo, /at/[school]. No outreach has ever been sent. No `gtm/` directory existed before this run.
Current positioning: "Show your work. Built to be found." Three doors: students publish, mentors vouch, orgs find.
Current activation path: /signup → connect GitHub → publish `/b/[handle]`. Claims 3 minutes. Never dogfooded.
Current retention/community loop: Follows (mentor → builder milestone fan-out) shipped in code — but has zero participants because there are zero builders.
Main risk: Product escapism. ~5,000 LOC of new surface (Programs, Follows, agent docs, three doors, mentors) shipped in four commits with zero real builders on the platform. Build velocity is high; market velocity is zero.

## Core Diagnosis

Problem type: proof
Secondary problem type: distribution
Why this is the bottleneck: Every proof surface is fictional or empty. `/example` is Maya Chen, a fabricated student. `/discover` returns nothing. The homepage `HomeScreen` even declares a `BuilderShowcaseData` interface and a `showcase` prop — a designed-in slot for real builder proof — and renders it nowhere (`_props` is ignored, `page.tsx` passes nothing). The claim "students who ship publish here" has not one receipt. No real builder also means no touch path: there is no `gtm/`, no named recipient, no outreach ever sent.
What not to do: Ship another product surface. Programs and Follows were both built before a single real builder existed. Building a fourth door is escapism.
Smallest coherent move: The founder becomes builder #1 — publish a real `/b/[handle]` for Buffalo Projects' own shipped work — then send that real page to the UB Hacking builder network.
Expected market effect: The product stops being a demo of itself. There is one real, screenshotable proof page to send, and publishing it is a live test of the "3 minutes" activation claim.

## Velocity Scorecard

Product surface velocity: 5/5 — ~5,000 LOC of new surface in four commits. Overbuilt, not underbuilt. This is the problem, not the strength.
Activation velocity: 2/5 — "3 minutes" is claimed on the homepage and never dogfounded. Unverified.
Proof velocity: 1/5 — zero real builders. Every surface is fictional (Maya Chen) or empty.
Artifact velocity: 2/5 — `/example` exists but is fabricated; there is no real shareable proof object.
Touch velocity: 0/5 — no `gtm/`, no named recipients, no outreach ever sent.
Learning velocity: 1/5 — no analytics events wired, no replies, no decision loop.

Bottleneck: proof

## Signal Map

### Signal 1

Surface: UB Hacking (UB's student hackathon) + its Devpost project galleries
URL: https://ubhacking.cse.buffalo.edu/ · https://www.linkedin.com/company/ubhacking · https://ub-ai-hackathon.devpost.com/
Quote: "UB Hacking 2025 delivered an incredible hackathon experience for 530 hackers… projecting 650… working closely with the Buffalo startup and tech community to help students turn ideas into real products."
Carrier: The UB Hacking organizing team; individual project teams on Devpost; UB ACM (founded UB Hacking in 2012).
Pain moment: 530 students built and demoed a real project in 24 hours — then it dies on a Devpost page nobody revisits. That is exactly Buffalo Projects' line: "After the demo day. After the launch. After it caught."
Build-adjacent answer: No new build needed. The publish flow already exists. A hackathon project maps 1:1 onto a Project + Milestones on a proof page.
Artifact answer: A real `/b/[handle]` proof page — starting with the founder's own.
Reach path: Email/DM the UB Hacking org to offer Buffalo Projects as the permanent "after the hackathon" home; comment on/DM Devpost teams whose project actually shipped.
Score: 23/25 (freshness 4, specificity 5, reachability 5, artifactability 5, repeatability 4)

## Product / Feature / GTM Impact

Decision: expose
Feature/workflow/positioning affected: The homepage real-builder showcase slot (`HomeScreen` `showcase` prop) — designed, then left unwired.
Why evidence forces this: The homepage is 100% claim because there is no real builder to show. The slot for proof already exists in code and renders nothing.
Distribution consequence: Once builder #1 exists and the slot is wired, every visitor sees a real shipped page instead of an assertion, and every future signup compounds into permanent homepage proof.
Build size: 30m (founder publishes builder #1) + 2h (wire the `showcase` slot, sequenced after #1 is live).
Risk: Wiring the slot before a real builder exists would fabricate proof — do not. It is correctly sequenced after the founder publishes.

## Recommendation Protocol

Diagnosis: proof
Market assumption: Buffalo builders who just shipped will publish a permanent proof page if shown one real example and a 3-minute path.
Product implication: No new surface. Dogfood the existing publish flow; wire the dormant homepage showcase slot afterward.
GTM implication: Stand up `gtm/`; send the founder's real proof page to the UB Hacking network.
Proof needed: One real `/b/[handle]` published by a human; one positive reply from a named Buffalo carrier within 72h.
Next move: Publish builder #1 today.

## Build-To-Distribute Decision

Chosen signal: UB Hacking — 530 hackers with shipped projects and no permanent home for them.
Velocity bottleneck: proof
Product/feature/GTM impact: expose
Move: Founder publishes their own real proof page (Buffalo Projects is shipped work — dogfood it).
Artifact: The founder's `/b/[handle]` proof page — the first real one, screenshotable.
Touch path: UB Hacking org + Devpost project teams + UB ACM. See gtm/outreach-targets.md.
Loop: Every hackathon team that publishes becomes a real `/discover` result and a homepage showcase candidate, which makes the next builder's signup easier.
Why this beats another feature: The product already has more surface than it has users. The only thing it has never had is one real builder.

## Patch Plan

### Product / Surface Change

File: gtm/velocity-run.md, gtm/outreach-targets.md (new `gtm/` directory)
Change: Stand up the GTM working surface — this run record + the named touch plan. Homepage `showcase` wiring is specified but deferred until builder #1 is live (see Ship This Week).
Why: There was no `gtm/` directory. Build velocity had no market-facing counterpart.
Time: 30m

### Artifact

File: published at runtime — `/b/[founder-handle]`
Type: real proof page (the first one)
Title: The founder's own Buffalo Projects proof page
Audience: Buffalo college builders, starting with UB Hacking participants
Pain: Shipped real work, nowhere permanent and credible to point at
Promise: One sendable link, agent-readable, in 3 minutes
Proof: The page itself — real projects, real milestones, real outcomes
CTA: Make yours → /signup

### Touch Motion

Target 1: UB Hacking organizing team — see gtm/outreach-targets.md for full plan (3 targets).
Why them: 530 builders with shipped projects and no permanent home for them.
Channel: Email / LinkedIn DM
Timing: Within 72h of builder #1 going live
First message: See gtm/outreach-targets.md
Follow-up: See gtm/outreach-targets.md
Success signal: One reply agreeing to point participants at Buffalo Projects, or one builder publishing.

## Community Loop

Who gathers: UB Hacking participants and UB ACM members.
Shared pain: Built something real, then watched it go invisible after the demo.
Shared object: The proof page — `/b/[handle]`.
Ritual: After every hackathon / project sprint, publish or update your proof page.
Founder role: Builder #1 and host — publishes first, shows the shape.
Product role: The permanent, agent-readable home for work that was built in a burst.
First 10 people: UB Hacking 2025 Devpost teams whose project visibly shipped.
First artifact: The founder's own proof page.
Return reason: Milestones + Follows — a mentor following you sees every new milestone.
Network effect: Each published page is a new `/discover` result and homepage showcase candidate, lowering friction for the next builder.

## Measurement

Primary metric: Real proof pages published (`signed_up` → `first_value_reached` = published `/b/[handle]`). Target: builder #1 today, 3 by end of week.
Guardrail metric: Lines of new product surface shipped this week. Target: ~0. Building more surface before 3 real builders exist is the failure mode.
Decision window: 72 hours.
Kill rule: If after 72h zero real builders have published (founder included) and zero named carriers have replied, stop all product work and spend the next session entirely on in-person touch — go to a UB CS space and watch one person publish.

## Ship Today

1. Founder publishes builder #1 — a real `/b/[handle]` for Buffalo Projects' own shipped work. Time the run; if it exceeds 3 minutes, log the activation bug. — 30m
2. gtm/velocity-run.md + gtm/outreach-targets.md committed. — done
3. Send Target 1 (UB Hacking org) the first message from gtm/outreach-targets.md. — 30m

## Ship This Week

1. Wire the dormant `showcase` slot in `HomeScreen` — render a real builder showcase section, passed from `page.tsx`, sourced from the latest published builder. (~2h, only after builder #1 is live.)
2. Reach 10 UB Hacking 2025 Devpost teams whose project shipped — one short message each.
3. Wire the minimum activation events — `signed_up`, `first_value_reached` — so the primary metric is measurable instead of guessed.

## Kill

- Do not build a fourth door, a fifth agent surface, or any new top-level route until 3 real builders have published.
- Do not polish `/example` or add more agent-readable plumbing — both are already ahead of demand.
- Do not run paid channels.

## Patch Contract

Files inspected: HomeScreen.tsx, page.tsx, example/page.tsx, llms.txt, DOMAIN.md, git log, skill config/gotchas
Core diagnosis: proof (primary), distribution (secondary)
Files changed: gtm/velocity-run.md, gtm/outreach-targets.md (new); .claude/skills/velocity-gtm/logs/velocity-runs.jsonl (appended)
Artifact created: The founder's real `/b/[handle]` proof page (published at runtime — builder #1)
Recipients/channel: UB Hacking org, UB Hacking 2025 Devpost teams, UB ACM — email / LinkedIn DM / Devpost comment
Metric/event: Real proof pages published (signed_up → first_value_reached)
Decision window: 72 hours
Kill rule: If 0 builders published and 0 carrier replies in 72h, switch entirely to in-person touch.
Run log path: .claude/skills/velocity-gtm/logs/velocity-runs.jsonl

## Validation

- [x] One primary bottleneck selected
- [x] Product/GTM impact selected
- [x] File-level patch or explicit report-only reason
- [x] Artifact has audience, pain, proof, CTA
- [x] Touch plan has named recipients or specific community surface
- [x] Metric/event selected
- [x] Decision window selected
- [x] Kill rule selected
- [x] Run log written
