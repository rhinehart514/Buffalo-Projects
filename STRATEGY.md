# STRATEGY.md

Strategic position for Buffalo Projects. Working doc — the source of
truth when the product, copy, and other docs disagree with each other.

`CLAUDE.md` describes how to work in this repo. `DOMAIN.md` describes
the data model and invariants. **This file describes the bet.**

> **Noun update (2026-05-28).** The primary noun is **work** — the public
> page is "[Name]'s work" (you *log* your work, others *see* your work,
> the headline is *Show your work*). "Proof page" is retired. The full IA
> contract is in `WORK-SPEC.md`.

> **Direction update (2026-05-29).** Pulling the Buffalo-ecosystem energy
> (see "Post-launch direction" and "ecosystem partnerships" below)
> **forward into the launch narrative.** The landing now leads with
> movement — *"the start of something big," "get on the map,"* and a live
> countdown to a continuous cadence of **pushes** — instead of the
> individual *"send one link to land work"* / recruiter frame.
> **Recruiters are deferred ("down the road"):** the machine-readable /
> hiring-agent moat (bet #2) still stands as product capability, but it is
> no longer the landing pitch. **The next push is a Buffalo *events* GTM
> asset** — one public surface of all Buffalo events, where builders attach
> projects to the past events they shipped at and show progression since.
> This is a sanctioned upcoming GTM artifact (**teased** on the landing now,
> **not built**), and it *qualifies* the "No peer browsing / pure outbound"
> line below: a curated **events** directory is allowed as a GTM asset;
> general peer feeds / follows / reactions are still refused. The bet's
> three commitments — profile is the artifact, the agent loop is the moat,
> Buffalo is the identity — are unchanged.

## Position

Buffalo Projects is where college builders shipping in Buffalo show
their work — one page they send to land work.

A profile at `/b/[handle]` that auto-populates from a builder's
terminal, their AI co-pilot (via MCP), and GitHub. Inspectable by
people, machine-readable by hiring agents. Built for the Buffalo
college builder community — and, in time, the wider Buffalo
entrepreneurship ecosystem (43North, Beta Boom, BNMC, Z80 Labs,
UB Blackstone Launchpad, and the rest).

## Who it's for

College builders in Buffalo, NY. UB, Buff State, Canisius, and the
rest. **CS-first wedge** — the substrate (commits, repos, MCP, CLI)
assumes code. Non-CS builders aren't blocked: a film student with a
Vimeo link, a research student with a paper, a civic organizer with
press coverage all produce a usable work page. But CS is the sharp
edge we lead with at launch.

**Future audience expansion (post-launch):** Buffalo's wider
entrepreneurship ecosystem. Accelerator alumni, school founders'
programs, civic-tech projects, local startup hires. Buffalo Projects
becomes the proof-feeder for the Buffalo accelerator pipeline.

## The bet — three things we are committing to

1. **The profile is the artifact.** Not the project. Projects feed
   the profile; the profile is what builders send and what orgs
   find. `/b/[handle]` is canonical; `/b/[handle]/[project]` is a
   drill-down.

2. **The agent loop is bidirectional and is the moat.**
   - **Builders write** to the profile through the `buffalo` CLI,
     GitHub webhooks (commit → milestone), and MCP (Claude / Cursor /
     any agent host writes shipped work via `/api/mcp`).
   - **Hiring agents read** the profile through MCP, the JSON twin
     at `/b/[handle]/json`, `project.md`, and `/llms.txt`.
   - LinkedIn locks down its API. Resumes are PDF noise. We are the
     canonical, machine-readable shape of a student who ships.

3. **Buffalo is the identity, not a wedge.** We are not "Buffalo
   first, then Pittsburgh." We are the platform for the Buffalo
   college builder community. The `BuffaloSchool` enum is correctly
   hardcoded. Templatable-city routing is deferred and may never
   ship.

## How money works

**Free is table stakes, not a pitch.** Buffalo Projects is free
forever for everyone — builders, mentors, orgs, recruiters. No paid
tiers, no hidden fees. `/legal/terms` is the contract.

Free is implicit. **Do not lead user-facing copy with "free" or
"free forever."** Differentiation lives in Buffalo identity, the
agent loop, and the auto-log. Free belongs in `/legal/terms` and
FAQ surfaces only.

The `Organization → Contact` write semantics in `DOMAIN.md` are
**engineering substrate, not current pricing.** They preserve the
option to flip outcome-priced reach on later without a data
migration. They are not how the product makes money today.

Future monetization (TBD, not on the launch surface): agent / API
tier for enterprise consumers, school partnerships (UB / Canisius /
Buff State), sponsored events, Buffalo accelerator partnerships
(43North, Beta Boom). Not from individual builders, ever.

## Copy principles

- **Lead with Buffalo identity** (place) over capability (auto-log)
  over price (free). The hero pitch is "Show your work — for college
  builders shipping in Buffalo."
- **Free is table stakes.** Never lead with free in user-facing
  copy. Surface free in `/legal/terms` and FAQ only.
- **Use language students understand.** Avoid SaaS-marketing
  abstractions ("canonical machine-readable shape"). Lead with
  concrete moments and verbs ("when someone asks what you shipped,
  send one link").
- **Vouches stay, but don't headline.** Vouching is a real action
  in the product; it isn't the differentiator. De-emphasize on
  profile and landing.

## Open source posture

**Protocols only.** Open source `@buffalo/schema`,
`@buffalo/projectmd`, `apps/cli`, `apps/mcp`. Keep `apps/web`
(the product itself, the discovery search, the Firebase data layer)
closed. Standard open-core pattern.

Why: technical trust + community contribution + spec-level
portability. The moat is the data, the network, and Buffalo
identity — not the rendering code or the search service.

Timing: post-launch. Extract the four packages into a public
repository, write public READMEs and a `project.md` spec page,
publish when there's bandwidth. Not a launch-week priority.

## What we won't do

- **No peer browsing or social product.** Pure outbound. Builders
  publish + send. `/discover`, `/in/buffalo`, `/at/[school]` are
  org-facing browsers — not peer surfaces. No follow / feed /
  comments / reactions / notifications-on-other-builders'-work.
- **No templatable-city build-out** until Buffalo is dominant. New
  cities are refused.
- **No Programs UI** while Programs is deferred. Backend stays warm
  (see `/api/programs/*` paused responses).
- **No cohort / pod / week semantics.** Legacy field names survive
  per `DOMAIN.md` naming-debt table; new cohort scope is refused.
- **No Coach / Operator / Verifier / Matcher AI agent product
  chrome.** Backend `agent.coach.draft` queue topic survives;
  user-facing agent chrome does not.
- **No new integrations** beyond GitHub / LinkedIn / Resend /
  Anthropic / Upstash / Firebase.

## Post-launch direction — Indie Hackers public building

After launch lands and the profile + Discover loop is real, we add
public-building energy in this order. Each step adds a community
signal without introducing moderation / abuse / notification-fatigue
surface area.

1. **Public "what shipped in Buffalo this week"** — a public page
   rendering the same content that the `digest-weekly-builder` cron
   sends as email. First social signal without a feed UI.
2. **Schedule `digest-weekly-builder`** — currently **deferred
   indefinitely**. Revisit when the public surface above ships, not
   before. The cron is the email seed of the public-building loop.
3. **Builder status / "now" updates** — "what I'm working on this
   week," visible on the profile.
4. **Follow other Buffalo builders** — only if usage suggests
   demand. Smallest viable form. We are not building a social
   network; community visibility carries the social loop.
5. **Profile-page vouch reshuffle.** `/b/[handle]` currently
   surfaces vouches as a top-level block. Move below the work
   surface so projects + outcomes lead. Schema unchanged.
6. **Open source the protocols.** Extract `@buffalo/schema`,
   `@buffalo/projectmd`, `apps/cli`, `apps/mcp` into a public
   repository (see "Open source posture" above).
7. **Buffalo entrepreneurship ecosystem partnerships.** 43North,
   Beta Boom, BNMC, Z80 Labs, UB Blackstone Launchpad, Canisius
   business school. Buffalo Projects becomes the proof-feeder for
   accelerator applications.

If a future surface doesn't help one of those seven steps land,
push back before code.

## Day-one session (unchanged, see `CLAUDE.md`)

The six-step session in `CLAUDE.md` is the load-bearing user flow.
Any product or copy change should make those steps better, not worse.

## What this file is NOT

- Not a roadmap with dates.
- Not a sitemap. `CLAUDE.md` has the route contract.
- Not a schema. `@buffalo/schema` + `DOMAIN.md` describe entity
  shape and rules.
- Not a pitch deck. Decks bend to audience; this file does not.
