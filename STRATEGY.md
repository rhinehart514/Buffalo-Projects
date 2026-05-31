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

The first product is a work-velocity record for college builders in
Buffalo: what they built, what changed, where it came from, and who can
validate it.

The public page at `/b/[handle]` is the readable output of that record.
It is not the whole product.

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

### Primary

- college builders in Buffalo
- CS/software builders first
- students building projects, startups, automations, AI tools, research
  tools, community projects, creative tools, and local ventures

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

- Buffalo Projects is for college builders shipping in Buffalo.
- The product starts with one project.
- The record grows as the builder ships more.
- Sources and validation make the work more trustworthy.
- Buffalo Projects will keep shipping public ecosystem pushes.
- Visitors/builders can help choose what ships next.

Preferred language:

- Show your work velocity.
- Start with one project.
- For college builders shipping in Buffalo.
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
