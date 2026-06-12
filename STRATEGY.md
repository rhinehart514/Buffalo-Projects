# STRATEGY.md

## Buffalo Projects Strategy

## Source Relationship

`COMPANY-THESIS.md` owns the long-term company vision.

`GTM-ENGINE.md` owns the daily public shipping model.

`ECOSYSTEM-MODEL.md` owns the event-builder-project-opportunity loop.

`WORK-SPEC.md` owns the work velocity vocabulary and product IA.

`DOMAIN.md` owns entity rules.

`DESIGN.md` owns visual and interaction judgment.

This file owns current product strategy: what Buffalo Projects is
building now, why, and what should stay out of scope until there is
signal.

## Position

Buffalo Projects is building the execution layer for Buffalo's startup
ecosystem.

The first product is a self-filling work record for Buffalo builders:
what they shipped, what changed, where it came from, and who can validate
it. The audience is the whole Buffalo / Western New York builder
ecosystem — anyone who actually ships (code, hardware, docs, demos,
research, civic and operator work), not only students or CS. (Updated
2026-06-11 to match the committed `MISSION.md` / `POSITIONING.md`;
supersedes the earlier "college builders" framing.)

The builder's record at `/b/[handle]` is the home object — the page a
builder sends, a 3-second human verdict that fills itself from their
work — and its machine-readable twin at `/b/[handle]/json` is the agent's
view. It is not the whole product.

The broader system connects:

```text
events
-> builders
-> projects
-> work
-> validation
-> opportunity
-> new builders
-> stronger events
```

And the reverse:

```text
builders
-> projects
-> work
-> visibility
-> opportunities
-> ecosystem activity
-> stronger events
-> stronger ecosystem
```

## Current Launch Focus

The launch wedge is still work.

Work is the first durable ecosystem primitive.

Buffalo Projects should help a builder:

1. Start with one project.
2. Preserve what they shipped.
3. Connect source evidence.
4. Publish or share a work record.
5. Request validation.
6. Return to log more work.

The day-one experience must work without GitHub.

A builder can paste a repo, live URL, document, resume, screenshot
context, or plain description of something shipped.

## Why Work Comes First

Work is concrete.

Work creates trust.

Work survives after events end.

Work lets Buffalo Projects avoid becoming a passive event calendar,
generic directory, or vague community site.

The initial product should answer:

- who is building?
- what are they building?
- what changed?
- where did the signal come from?
- who can validate it?
- what should happen next?

## Audience

### Primary (updated 2026-06-11 — supersedes "college/CS-first")

- Buffalo / Western New York builders — anyone who actually ships
- **artifact-agnostic**: code, hardware, docs, demos, research, civic and
  operator work all count; code is one evidence type, not the requirement
  (this artifact-agnosticism is the moat vs. code-centric incumbents)
- students, recent grads, and operators building projects, startups,
  automations, AI tools, research and community projects, creative tools,
  hardware, and local ventures

### Accepted

- non-CS builders with live links, docs, resumes, screenshots, videos,
  or plain descriptions
- mentors and collaborators who can validate work
- ecosystem partners who want to understand who is actually building
- event organizers who want durable output from their events

### Strategic Later

- founders outside colleges
- local startups looking for contributors
- sponsors
- schools
- accelerators
- civic partners
- investors
- talent buyers
- institutional consumers of ecosystem intelligence

### Do Not Lead With At Launch

- recruiters
- generic hiring
- broad org search
- city directory
- school directory
- multi-city expansion

These may become useful later, but they are not the first wedge.

## Product Bet

### 1. Work velocity is the first object.

The builder's work record is the foundation. Projects, milestones,
vouches, source integrations, links, resumes/docs, MCP, CLI, and events
should feed the same record.

### 2. Ecosystem continuity is the larger opportunity.

Events create moments. Buffalo Projects turns them into momentum.

The product should capture what happened after the event:

- what got built
- who kept going
- what project emerged
- who validated it
- what opportunity came next

### 3. Daily public shipping is the GTM advantage.

Buffalo Projects should ship public artifacts continuously.

Every push should create one or more of:

- more builders
- more projects
- more ecosystem visibility
- more opportunity
- more startup activity
- more ecosystem data
- more trust

### 4. Buffalo is the advantage.

Buffalo is not a placeholder city.

Buffalo is the ecosystem identity, trust network, and distribution wedge.

Do not treat Buffalo Projects as a templatable city network unless the
company thesis changes.

### 5. Outbound beats browsing for launch.

Builders need a useful record they can send.

Do not build a marketplace before supply and trust exist.

Public browse and broad discovery should remain signal-gated.

### 6. The record's job is to route the builder to opportunities. (Added 2026-06-12)

The record is not just a sendable page — its job is to match a builder's
shipped work against aggregated public supply (events, grants, programs)
and surface what they can act on next. This is single-player-first:
the product does not need a B2B demand side to deliver that value. The
opportunity-routing leg moves from the tail of the loop to the center —
the record is the mechanism. B2B demand-side tooling (employer/org MCP
queries) is deferred until 10–20 live discoverable builders exist.

Never seed opportunities manually. The supply must come from aggregated
public sources; curation by Buffalo Projects is an ops trap.

## Current Product Surfaces

### `/join`

Project-first onboarding.

Must accept:

- GitHub repos
- live URLs
- LinkedIn links
- docs
- resumes/PDFs
- screenshots/context
- plain descriptions

Must not be GitHub-gated.

### `/app`

The builder's private work surface.

Should prioritize:

- work log
- projects as grouping/filter context
- source connection
- next actions
- publication/sharing
- validation requests
- owner-side activity

### `/app/[projectId]`

Focused project workspace.

Used to complete, clarify, publish, or improve a project.

### `/b/[handle]`

Canonical public readable output of the builder's work record.

Should show work, progression, source evidence, and validation.

### `/b/[handle]/[project]`

Project drill-down.

Should support deeper inspection without making projects the only product
object.

### `/vouch/[token]`

Validation flow.

Vouches support work. They should not replace work.

### `/agents`, `/developers`, JSON, MCP, CLI, `project.md`

Strategic machine-readable and developer/agent capabilities.

Important, but not the main landing headline.

### `/events`

Temporary GTM event map with claim capture.

It is allowed because it creates participation and ecosystem data. It
must not become a passive event calendar or permanent top-level product
surface without strategy review.

## Ecosystem GTM Surfaces

These are valid future or near-term public pushes when scoped carefully:

- What Shipped in Buffalo This Week
- Buffalo Problem Bounties
- Event output pages
- Hackathon follow-up trackers
- Mentor Ask Board
- Open Roles on Local Projects
- Buffalo Builder Index
- Buffalo Startup Map
- Local Startup Opportunity Board
- Developer/agent docs
- Project-to-event routing pages

Each must create participation, not passive browsing.

## Landing Narrative

The landing should communicate:

- Buffalo Projects is for Buffalo builders — anyone shipping in Western
  New York (code, hardware, docs, demos, civic and operator work), not
  only students or CS.
- The product starts with one project.
- The record grows as the builder ships more.
- Sources and validation make the work more trustworthy.
- Buffalo Projects will keep shipping public ecosystem pushes.
- Visitors/builders can help choose what ships next.

Preferred language:

- Claim what you shipped. (hero, 2026-06-09 — the post-ship moment)
- Real commits, real links, and people who saw the work.
- A record that fills itself as you ship.
- Start with one project.
- For Buffalo builders — anyone shipping in Western New York.
- Events create moments. Buffalo Projects turns them into momentum.
- Turn projects into access.
- Build a record of what you keep shipping.
- Help choose what Buffalo Projects ships next.

Avoid:

- proof page
- portfolio site
- public work page as the main promise
- recruiter-first framing
- free/free forever as the main message
- generic SaaS language
- generic community language

## Next-Push Chooser

The landing countdown should be a choice surface, not a fake teaser.

It should ask:

```text
What should Buffalo Projects ship next?
```

Valid option families:

1. Event-to-project continuity
2. Buffalo Problem Bounties
3. Developer/agent docs
4. What Shipped in Buffalo This Week
5. Mentor Ask Board

If vote persistence is not implemented, do not fake persistence.

## What We Are Building Now

- project-first `/join`
- builder work log
- project/work record
- source ingestion
- GitHub, MCP, CLI, links, resumes/docs
- public builder work record
- project drill-down
- vouch request/redeem
- JSON and agent-readable outputs
- daily/weekly public GTM pushes that feed the product

## What We Are Not Building Now

- social feed
- follows
- reactions
- comments
- generic event calendar
- generic city directory
- generic school directory
- broad public browse without supply
- discovery/search marketplace without demand
- multi-city expansion
- generic accelerator/program management suite
- new integrations beyond current approved stack without strategy review

## Money

Buffalo Projects should not monetize individual builders early.

Builders need trust.

Future monetization may include:

- school partnerships
- ecosystem partnerships
- sponsored bounties
- sponsored events
- local startup intelligence
- talent/opportunity routing
- API/agent access for institutional users
- founder/community programs
- event infrastructure
- ecosystem reports
- sponsor challenges

Do not let monetization distort the work record.

## Success

### Product Success

- new builder can start with one project
- builder logs work without GitHub
- builder publishes or shares a record
- builder requests validation
- builder returns to log more work

### GTM Success

- public pushes create participation
- events produce projects/work records
- partners send builders/projects/opportunities
- ecosystem artifacts get shared
- Buffalo Projects becomes a known place to see who is building

### Company Success

Buffalo Projects becomes the place where Buffalo startup momentum is
captured, made visible, routed, and compounded.

## Strategic State — 2026-06-08

A dated checkpoint. This section records the honest current-state read and
the wedge sharpening from a divergent strategy review. It does not replace
the position above; it constrains what is worth doing *now*.

### The honest read

The product is built far ahead of its evidence. Three apps, five packages,
23 MCP tools, six crons, GEO/citation infrastructure, and a full GTM doc
suite — all touched by **zero real users**. The binding constraint is
**distribution, not product**, and more precisely it is one unshipped
non-build action.

**Fact (verified 2026-06-08):** `buffaloprojects.com/b/jacob-rhinehart/json`
returns HTTP 404. No real, published, non-empty builder page exists in
production. `gtm/outreach-targets.md` gates all outreach on "builder #1
live"; the `buffalo-gtm` skill's artifact verifier refuses to greenlight a
send against a 404/empty page. So the entire GTM machine is blocked on a
~30-minute action the founder controls (complete `/join`, publish one real
project public) that has slipped 18 days past the kill rule
`gtm/velocity-run.md` set on 2026-05-21.

### Wedge sharpening (informed by external evidence)

WORK-SPEC §10's falsifiable assumption (at the time: "does a Buffalo CS
student feel logging pain?"; updated 2026-06-12 to the artifact-agnostic
framing) — is now better-informed. External evidence (comp graveyard:
Polywork shut Jan 2025, Read.cv acqui-hired/shut 2025, Fueler pre-PMF at
80k users; the PMC study of 22,183 Devpost projects showing ~5% see any
activity past six months; AI now spins a portfolio shell in under an hour)
points to one conclusion:

- **The felt pain is "being seen / believed / getting the opportunity," not
  "logging."** A daily-log habit is a vitamin that journaling tools reliably
  fail to make stick.
- **The painkiller is the post-ship moment** — "I shipped a real thing and
  it's about to go invisible; where does it go now?" — at the hackathon /
  release / demo-day boundary, not a recurring habit.
- **The two elements AI cannot commoditize are the moat:** automatic
  source-backed aggregation (GitHub/MCP/CLI) and on-the-record third-party
  **vouches**. A generated portfolio proves nothing; a record of real
  commits plus a mentor who attests "I saw this get built" proves something.

This does **not** require rebuilding the product. It is a copy/GTM
reframing of the entry question from *"log your work"* to *"claim your
shipped work and get it vouched, before it rots."*

### What the divergence converged on

Five independent strategic lenses (distribution-first, niche-down to the
post-hackathon receipt, agent-readable-as-channel, event-output-page,
adversarial pivot-to-demand-side) were scored on the founder rubric. They
disagreed on altitude but **converged on the same first move**: publish
builder #1 and make human contact. Even the adversarial "change the object"
lens concluded that changing the noun before any reality contact is
sophisticated avoidance of the one move every bet requires.

- **Lead bet — the Post-Hackathon Receipt (scored highest):** claim your
  shipped hackathon/project work in the decay window, with an organizer or
  mentor vouch attached. Activated builder-side (Devpost team DMs) and
  carried organizer-side (the event-output page). These are the same wedge
  at two altitudes.
- **Demote to background instrument:** "agents read your record" as a
  *primary* channel — founder-flattering, gated on the same prerequisite
  (one published builder), no faster to first customer than emailing the
  teams the repo already has drafted messages for. Keep the JSON twin / MCP
  / GEO as a moat and a future demand-side wedge, not the launch headline.
- **Deferred (where the money likely is, later):** the employer/demand
  side — a Buffalo founder/recruiter paying $29–99/mo to query "who in
  Buffalo actually shipped X." Real but cold-start-hard; gated on 10–20
  live, discoverable builders existing first. Do not build the employer-side
  MCP until a buyer says they'd pay.

### Re-armed kill rule

Run one weekly send loop for **3 consecutive weeks** (publish builder #1 →
send to a named target → log the result). If after 3 weeks zero real
Buffalo builders have published a non-empty `/b/[handle]` **and** zero named
carriers (UB Hacking org, the three faculty advisors, any of the Devpost
teams) have replied with intent: the wedge is not pulling organically. Stop
net-new product work and switch to in-person touch at a UB CS space (MOS
Wednesdays in Fall, or direct faculty contact now).

### Pre-flight honesty fixes (before any first send)

Three surfaces over-claim and would burn a first recruited builder's trust
(`buffalo-gtm` / honest-surfaces rule). Fix before sending, not after:

1. **CLI state mismatch (HIGH).** Settings labels CLI "Installable /
   connected: true" (`SourcesSection.tsx:259`) while the hub source dock
   says "Soon" and the onboarding tour says "not live yet." Pick one truth
   and apply it everywhere.
2. **"Sign in to vouch" dead-end (HIGH).** `/mentors` offers a sign-in
   vouch path that has no post-signin UI; the only built path is the token
   link. Remove the unbuilt path or build the minimal form.
3. **"Agent-readable: Soon" mislabel (MEDIUM).** `ProjectDetailScreen`
   tags the JSON twin "Soon" though `/b/[handle]/json` and the MCP are
   live. Replace with real links — it is one of the strongest
   first-impression differentiators.

### GTM loops

The personalized GTM loops/harnesses for this repo live in
`gtm/loops.md` — six interactive (free-pool) loops, each gated on the
dogfood-artifact verifier. None should be wired to the scheduled/headless
metered pool (the June-15-2026 split) without explicit founder opt-in and a
stated cost.
