# STRATEGY.md

This file describes the Buffalo Projects bet. `AGENTS.md` describes how
to work in the repo. `DOMAIN.md` describes entity rules. `DESIGN.md`
describes visual judgment.

## Position

Buffalo Projects shows the work velocity of college builders in
Buffalo: what they built, what changed, where it came from, and who can
validate it.

The canonical readable output is `/b/[handle]`: a work record fed by
projects, GitHub, MCP, CLI logs, links, resumes/docs, work entries,
milestones, and vouches. Project pages are drill-downs. The page is how
the record is inspected and sent; the product focus is velocity, not a
static page.

Buffalo Projects is the product name. Buffalo is the place identity, not
a shorthand for the product and not a temporary wedge. The initial
market is college builders in Buffalo, NY: UB, Buffalo State, Canisius,
D'Youville, Daemen, Niagara, ECC, and nearby schools.

## Current Launch Narrative

The launch story is future-tense and shipping-forward: Buffalo Projects
will become the velocity layer for local builders. It will show what
builders keep shipping, connect the sources that prove it, and make the
local builder scene more visible through real work.

Marketing should feel like a continuous GTM cadence, not a static launch
page. The narrative is: Buffalo Projects will keep shipping public
pushes, builders will help choose what ships next, and each push should
make the ecosystem more inspectable.

Recruiter and hiring-agent language is intentionally quieter for launch.
Machine-readable pages, JSON, MCP, and `project.md` are still strategic
capabilities, but the landing page should not feel like a recruiter
search product. The builder's first reason to care is simpler: when
someone asks what you have been building, Buffalo Projects shows the
pace and progression.

The landing "next push" timer is a choice surface, not a fixed teaser.
It should let people pick which next push Buffalo Projects should ship.
Approved options:

1. Link projects to past Buffalo events so builders can attach work to
   hackathons, showcases, classes, pitch nights, and competitions.
2. Let event organizers validate winners, finalists, demos, prizes, or
   participation.
3. Ship a straight-to-the-point docs page for developers and agents:
   MCP, GitHub, links, resumes/docs, JSON, and `project.md`.

These are GTM artifacts, not generic browsing surfaces. They do not
reopen peer feeds, follows, reactions, or broad city/school directories.
The timer copy should be explicit about shipping: "what should Buffalo
Projects ship next?", "next public push", "shipping continuously", and
"help choose the next push" are the right family of phrases.

## Audience

Primary:

- college builders in Buffalo
- CS and software builders first
- students building projects, startups, automations, research tools,
  community projects, creative tools, and local ventures

Accepted but not the launch headline:

- non-CS builders with a live link, doc, resume, screenshot, video, or
  plain description
- mentors and collaborators who vouch
- Buffalo ecosystem partners who want to understand who is shipping

Deferred:

- recruiters as the main landing-page audience
- broad org discovery/search
- public city/school directories
- multi-city expansion

## The Bet

1. **The velocity record is the artifact.** Projects, milestones,
   vouches, source integrations, links, and resumes/docs all feed the
   same record. `/b/[handle]` is the readable output.

2. **The source loop is the moat.** Builders can log or connect work
   through the product, GitHub, links, resumes/docs, CLI, and MCP.
   Agents can read the public page, JSON, and `project.md`. Buffalo
   Projects becomes the structured velocity record resumes and LinkedIn
   do not provide.

3. **Buffalo Projects is the product; Buffalo is the ecosystem.** This
   is not a templated city network. Buffalo's schools, events, and local
   builder ecosystem are the differentiator.

4. **Outbound beats browsing for launch.** Builders need one page they
   can send. We should not build a marketplace before supply and trust
   exist.

## Money

Buffalo Projects is free for builders. Do not lead user-facing copy with
"free" or "free forever." Free is table stakes and belongs in legal,
FAQ, and support surfaces.

Do not monetize individual builders.

Future monetization is optional and post-launch:

- school or ecosystem partnerships
- sponsored Buffalo builder events
- API/agent access for institutional consumers
- outcome-priced org reach if the discovery substrate earns it

Existing Organization and Contact semantics are engineering substrate,
not current pricing.

## Copy Principles

- Lead with Buffalo Projects and work velocity, then shipped work, then
  source/agent utility.
- Prefer future-tense marketing on the landing: "will ship", "will
  connect", "will let builders choose", "next push". Product UI can stay
  present-tense for clarity.
- Use student-understandable verbs: built, shipped, logged, sent,
  vouched, connected.
- Avoid abstract startup phrasing in product UI.
- Avoid "proof page" in new copy.
- Avoid leading with recruiter/search language.
- Do not lead with "public work page" as the product promise. The page
  is the output; velocity is the reason to care.
- Vouches matter, but they should support the work rather than headline
  the product.

Approved directional lines:

- "Show your work velocity."
- "For college builders shipping in Buffalo."
- "Buffalo Projects will keep shipping for Buffalo builders."
- "Help choose what Buffalo Projects ships next."
- "What you built, what changed, and who can validate it."
- "Start with one project. Connect GitHub, links, resumes, or MCP when
  you are ready."

## What We Are Building Now

- `/join`: project-first onboarding that understands GitHub, resumes,
  links, docs, contributed work, and descriptions. It creates the first
  private work entry/source packet instead of a vouch-first request.
- `/app`: the builder hub for work, projects, next actions, and source
  connection, including the owner-side work activity heat map.
- `/app/[projectId]`: finish and publish the project page.
- `/b/[handle]`: the canonical readable output of the velocity record.
- `/b/[handle]/[project]`: project drill-down.
- Vouch request and redemption.
- Private contributed-project context and owner claim/request substrate.
- GitHub, LinkedIn, MCP, CLI, and email notification substrate.
- Public JSON and `project.md` machine-readable surfaces.
- Landing next-push chooser: a timer with selectable options for what
  Buffalo Projects should ship next.

## What We Are Not Building Now

- public browse/showcase
- vouch-first onboarding
- `/discover` UI
- `/programs` UI
- `/in/*` or `/at/*` directories
- peer feeds, follows, reactions, comments, or social notifications
- new city launches
- cohort/pod/week semantics
- new agent product chrome
- integrations beyond GitHub, LinkedIn, Resend, Anthropic, Upstash, and
  Firebase

Backend substrate for deferred surfaces can remain if tests and routes
make the pause explicit.

## Open Source Posture

Open source protocols, not the full product.

Good future candidates:

- `@buffalo/schema`
- `@buffalo/projectmd`
- `apps/cli`
- `apps/mcp`

Keep `apps/web`, Firebase data access, discovery search, and product UI
closed unless the business reason changes.

This is post-launch work. Do not let it distract from activation and the
work page.

## Post-Launch Gates

Consider these only after the day-one flow is working and people are
actually building velocity records:

1. Next-push chooser results: ship the winning option, not a founder
   pet artifact.
2. Event attachment for past Buffalo events.
3. Event organizer validation for winners, finalists, demos, prizes, or
   participation.
4. Straight-to-the-point developer/agent docs.
5. Public "what shipped in Buffalo this week" surface.
6. Carefully scoped org discovery/search.
7. Protocol open source extraction.
8. Buffalo ecosystem partnerships.

Every future surface must strengthen trust, activation, distribution, or
the work record. If it mainly creates browsing, moderation, or social
maintenance, refuse it.

## Day-One Success

A new builder can paste one shipped thing, create an account, land in
the app with that work preserved, publish a project, send a Buffalo
Projects link, and request a vouch without connecting GitHub or
understanding the data model.
