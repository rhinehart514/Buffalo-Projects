# Product

Buffalo Projects is the live, verified record of every startup, builder and opportunity in Buffalo and Western New York, open to people and to any agent. Convictions and safeguards live in [AGENTS.md](../AGENTS.md). Code ownership is in [architecture.md](architecture.md), running things in [operations.md](operations.md), endpoints in [mcp.md](mcp.md).

## The frame (decided November 17, 2026)

Buffalo Projects is **startup ecosystem infrastructure**: the foundation that makes Buffalo a better place to start, operate and grow a company. It is not a startup studio, a founder copilot or a set of services for individual builders. Where an earlier decision conflicts, this one wins.

- **A programmable ecosystem.** Common identity, permissions, verified information and shared context. Builders bring their own agents; organizations bring their own systems; everyone stays independent.
- **Our agents operate the foundation.** They discover, connect, verify and keep current what used to take large organizations and staff. The agents are not the product.
- **Builders own their ambition.** They decide what to make, who to serve and how to grow. We do no opportunity hunting, idea generation, lead generation or consulting for anyone.
- **Profiles, jobs, events and Tuesday nights** are ways to experience the infrastructure, not the whole product.
- **The test for any feature:** shared foundation for every builder, or work done for one? Build the first.

## Decisions

Newest first. Strategy notes in the untracked `founder/` folder are not commitments until recorded here.

- **12/9: one field, Your projects, and every builder's agents on one record.** `/projects` asks "What are you building?" and takes either an idea in a sentence or the address of something made. An idea becomes a Project in its owner's words, at Idea, and Stage still moves only on evidence that was read: a typed sentence never moves it. An address is read as `/check` reads it. Before there is an account the project lives on the page, standing on the same floor as every other (money open now from `/funding`, rooms coming up from `/events`, who is on it); keeping it, by email or GitHub, makes the account and starts the nightly reads, so GitHub is no longer the way in. Signed in, typing keeps it. Each project shows the people on it and every agent of every person on it, by the name its app gave it and when it last worked: the multiplayer part is many people's agents working one record, never an agent of ours. `/projects` is the builder door and the owner's home: `/app`, `/builders` and an owner's own `/b/[handle]` land there, `/check`'s keep step goes there, and each project opens as its room at `/b/[handle]/[project]`. The sidebar's place is Projects (Your projects, signed in), not Builders: there is no builder directory, so a builder appears inline as one of the people on a project, and every old builder door (`/builders`, `/beta`, `/join`, `/signup`, `/grid`, `/asks`, the retired Build area) lands on `/projects` in one hop. A project still leaves only by its owner's share link; there is no Public switch or badge. Our agents still give no advice, ideas or leads. The page is a canvas (Jacob, 12/9, from three from-scratch directions): each project is a frame on one dotted ground, an agent appears as a named cursor only on a project it wrote an event to, labelled with that event and when, what is open in Buffalo sits beside the frames as notes, the selected project opens in an inspector, and the question is a bar along the bottom; narrow screens stack the frames with the inspector folded under each. A bar alone asks people to already know what to type, so every way in is also a button (Jacob, 12/9): import from GitHub (the builder's own repositories not yet on a project, busiest first), add a site or repo link (read right away), bring your agent (the builder MCP address, OAuth sign-in), or start from an idea. The empty canvas shows them in the first frame, the inspector opens on them, and once there are projects they sit on the bar. Only sources the record can read are offered. Opening a project opens its frame on the same ground (Jacob, 12/9): what happened runs beneath it, and the inspector keeps the canvas's panes. A frame's Next ("Paste its repo") adds a source to that project, never a second project. Its Stage moves only on what that source's read shows. Chosen because the 12/8 audit's first visitor with an idea and no repo hit "That doesn't read as a web address" and stopped, and because the incubator's value (a next step, money, rooms, people) is already on the floor for anyone.
- **12/9: anything with no value gets cut.** Built-but-dark code is deleted, not kept waiting: public builder and project pages, the directory, share images, README badges, JSON exports, the public MCP builder reads (`get_builder`, `list_projects`, `get_project`), `verify_project` and the proof store (it only served public projects), `buffalo.proof`, `/network-mcp`, the org-keyed builder search at `/api/mcp`, job and skill matching on organization pages, the old project store (`projects/`) and Grid import model (`projectImport/`, its address check now lives in `projectRecord/check/`), and the retired Cohort, Space, Build area, Opportunity to Action, waitlist and Ask code. A Project has one model, the record. A builder hands work over only by an owner's share link (`/s/[token]`); `/b/[handle]` is the owner's own page and answers 404 to anyone else. Stored data stays, and account deletion still reaches it. Gated features with a recorded plan stay: `/chat` and intelligence, builder email (`RECORD_NOTICES`), the shared outcomes pool. Weekly adoption is now measured (admin Overview, `pnpm --filter @buffalo/web adoption`): non-admin builders whose record updated from evidence, shared-link opens, and builders four straight weeks for the 2/28 test. Chosen because the 12/9 audit found 20 builders, 0 agent connections, 0 share links and 0 outside readers back a second day, and code with no path to a user cost every change that touched it.
- **12/8: the floor, not the incubator.** Buffalo Projects gives every builder and every Project the same floor: the Project's record checked nightly from evidence, handoffs between the people on it, the jobs, events, organizations and funding graph, the anonymous "what moved" pool, and proof any agent can verify. The Project is the unit: every teammate's agent, any MCP client and none favored, reads and writes the same record and turns it into work (applications, launches, outreach) the team sends itself. No agent of ours gets access a builder's agent doesn't, and our servers do no work for one Project that every Project can't get. A person still approves, publishes and submits; making a proof link public is the owners' act, never an agent's. Comparisons with the pool show numbers, never a verdict like "stalled". Tuesday nights are the first place this is tested, not its limit. The test: two teammates' agents turn one Project's record plus `/funding` into a submission the team actually sends, with nobody retyping what the record already holds.
- **12/8: people on a Project hand work to each other, and adding a person costs nothing.** Collaboration means handoffs and getting the work done, not a social layer. Adding people usually adds friction, so we remove it before anything goes public. Who works on a project is read from its sources (commits, deploys, site edits) and offered as "working on this?"; a person joins only when the owner and that person both say yes, or by a join link the owner can turn off. Owners stay equal, and a person who joins is an owner. Nobody configures collaboration: who has an item, where it goes and when it comes back are inferred from evidence, and a person is asked only to consent (joining) or to decide (approving work). A handoff carries everything the record knows, so the next person or their agent starts without being caught up. Open items show who has them and go back when they go quiet. What needs a person goes to whoever's evidence touches it, and they answer where they already work (email, MCP). Every member's agent reads the same brief and boundaries and sees the others' work. The week is written from evidence, not typed. No new noun: the screen says "people on this project". No finding collaborators, matching or assigning, and no public surface until Jacob opens one. Chosen because a project that is easy to work on together brings its second builder in by itself.
- **12/8: a Builder is a private account, and Buffalo Projects is the connector. Nothing about a builder is public.** One account connects a person's sources (GitHub, a site, deploys) and their own agents (CLI, builder MCP) to their Projects. Paste a repo or site on `/builders` or `/check`, see it checked, then Continue with GitHub: the account is made, and the pasted project and the three most active public repos arrive already read (commits, releases, deploys, site checks, language, license, each line with its source and when it was read). `/b/[handle]` is the owner's own page and workspace, seen only by them; every other `/app` page is gone except Settings, and old URLs redirect. A Project leaves only by a link its owner turns on and sends, and turning the link off takes it back; nothing is listed, indexed or searchable. Stage moves only on evidence that was read, never on a typed address, and a nightly read keeps sources current. `PUBLIC_PROFILES_OPEN` stays closed, so public pages, the directory, share images, README badges and public MCP builder reads stay built but dark. Ask, Credit and Team leave the product as nouns and as code, along with Vouch, Grid, invites, `/start`, `/early-access`, the old project store's screens and APIs, and the beta and waitlist; Jobs keeps "Ask about this job" as a Question. Email stays off (`RECORD_NOTICES` unset). Stored data is left in place. Chosen because Jacob decided builders want a private connector for their own work and agents, not a profile, and because the 12/8 audit found the reader that checks a project worked while the place builders kept projects didn't use it.
- **12/8: sign in to the builder MCP from any agent.** `/api/agent/mcp` speaks MCP authorization (OAuth 2.1, PKCE, dynamic registration), so a builder adds one URL to Claude.ai, ChatGPT, Claude Code, Cursor or VS Code and says yes in the browser. Saying yes mints an ordinary agent key under the app's name (read, record, loops), listed and switched off like any other; only a signed-in person approves. `/network-mcp` stays closed: it needs approval at the moment of action, which this doesn't give. Chosen because pasting a key was the last step between a builder and their record in the tools they already use, and claude.ai and ChatGPT couldn't connect at all.
- **12/7: Space, Cohort and canonical identity leave every public surface, and the MCP gets listed.** None passed the noun gate. The weekly night is "Tuesday nights" at `/tuesdays`, with the same interest form and stored sign-ups. `/open-cohort`, `/cohorts/*` and `/spaces/*` answer 301 (calendar feeds follow to `/tuesdays/*.ics`), and 469 Franklin is still only "independently operated". The public MCP drops the `network_` prefix and the four Space, Cohort and identity tools (30 to 26). Organization output carries Jobs and Events only (contract 2.0.0), and `/.well-known/buffalo.json` moves to version 5. The public MCP is published to the official MCP Registry from `server.json`, so directories pick it up. Usage counts readers and returning readers, not callers or requests, kept ten years and credited to the listing that sent them. A team uses the builder MCP at `/api/agent/mcp` with each person's own key, no install. Chosen because three outside reads in a week showed the MCP worked but nobody could find it, and a teammate couldn't connect without a stale npm package.
- **12/7: the project record is open to every builder.** Jacob set `PROJECT_RECORD_OPEN`: anyone signed in gets the board at `/app/portfolio`, one page per project, agent keys and the record's MCP tools, and `/app` opens on the board (`?classic` keeps the earlier screen). Existing builder projects were moved in by the migration first, private and unpublished. Public proof stays behind `PUBLIC_PROFILES_OPEN` and the shared outcomes pool behind `PROJECT_RECORD_SHARED_OUTCOMES`; both stay closed.
- **12/7: agent work compounds.** A fix kept as a recipe is offered on every project with the same problem; a check can be watched nightly, and when it fails again it goes back to whoever fixed it; agents wake on what changes for them instead of polling; work passes along chains of people's agents across founders; one skill or question goes to every project as one comparison table; the record shows what moved after each ship; the board lives inside the chat as an MCP App. Approving and answering stay a person's act everywhere. Chosen because one founder's agents should make every project better, not just the one they're on.
- **12/7: what moved, shared without names.** The record shows what each measure, check and serious count read a week before and after every ship, as before and after, never why. Owners may opt a project into an anonymous pool other builders read (stage, kind of ship, kind of number, median change; at least three ships from two projects per line; no names, titles, dates or values). The opt-in is per project, off by default, set only by a person, and the pool stays closed until `PROJECT_RECORD_SHARED_OUTCOMES` is set. Chosen because what worked compounds across builders only if no one's project can be picked out of it.
- **12/7: proof any agent can verify, and asks from the record.** A public project's evidence is served as a hashed statement any agent can recheck at its sources without an account (`verify_project`); simulated checks and private sources never count. Owners see what it shows and what it leaves out. An open item only someone outside can unblock becomes a draft in the existing Ask system; agents only draft, a person publishes in person, and a reply comes back as work for the ask's owner. Everything public stays behind `PUBLIC_PROFILES_OPEN` and the project's own visibility.
- **12/7: a project is its brief, and agents work inside its boundaries.** A project page leads with what needs a person (requests to cross a line, questions), what stands between it and its next Stage, and its brief: short lines owners write, with sections that follow the Stage (an idea's problem and proof; a live project's promise to users and what must not break). Agents never write the brief; they propose lines a person accepts or dismisses. Boundaries replace the agent levels (watch, report, work, act): for the repo, the site, users and their data, money, messages to people and the public page, each is Free, Free with undo, Ask first or Never, defaulting by Stage, and nothing on a paused project. The record enforces what passes through it and agents read the same versioned brief through MCP and `.buffalo/context.md`; an agent working from an older version is turned away. Buffalo Projects stays execution-agnostic: it holds the context and the rules, people bring their own agents. Chosen because the hardest problem running many projects with agents was knowing what may be touched, and the levels only governed writes to the record, not the world.
- **12/7: money and programs for founders are discovery.** Grants, loans, investment, pitch competitions, accelerators and incubators open to WNY founders get one free list at `/funding` and the MCP tools `search_funding` and `get_funding_program`. The value programs give a few people who know where to look, given to everyone. Rules: only what the organizer's own page says, each fact with its verbatim quote; `pnpm funding:check` re-reads every page and fails on a missing quote or a passed deadline; a page that refuses automated reads stays off the list; a program leaves the day its deadline passes. We never apply for anyone, rank applicants or take a stake. Fit (12/7): a founder may answer a few questions about their company to see which programs' stated rules they meet; answers stay in their browser, and a rule never says more than its quote. Applying with AI means the founder's own assistant drafts from what they confirm and the founder submits. Not a new noun: copy says "program" in plain words, and nothing is inferred about a program its page doesn't say. Not the retired Opportunity to Action: no generated actions, no hypotheses.
- **12/7: the builders beta is open to everyone.** Jacob set `PROFILES_BETA_OPEN`: anyone who signs in gets Projects at `/app`, Teams and organization claims, with no waitlist or code. `/beta` asks only for an email, and a waitlist link sent before the switch just signs the person in. Public profiles stay behind `PUBLIC_PROFILES_OPEN`. Chosen over letting people in by hand because the Projects workspace now stands on its own, and a closed door was the reason no one could see it.
- **12/6: the record's first read needs no account.** Anyone, or any agent, checks a project by its address at `/check` (MCP `check_project_address`): a site, a shop page or a public GitHub repository. It shows the Stage the same evidence supports on the record, and what the address shows, each line with its source. Nothing is stored and it reaches Live at most; Used, Paid and every-night checking are what the record adds, so the way in stays `/beta`. It checks addresses, not people: no lookup by name or GitHub account. Chosen because the 11/29 test is value to one person on day one, and with the beta closed no one could see that value before Jacob let them in.
- **12/3: the design moves into code through four layouts.** Every route already names its layout in `apps/web/scripts/route-layouts-intended.json`; a route joins the new design by rendering that layout, and the baseline of routes on none only shrinks. Order: Detail (now `DetailPage`, registered), then Index (32 routes: Jobs, Events, Organizations, Builders, Spaces, Asks), Form (25), Read (18), Workspace (11). One sidebar for every layout: Jobs, Events, Builders, Organizations, Projects. Lists are the existing `Grid`; there is no second row component. `/` stays the map (Home); `/jobs` and `/events` become Index lists. `/app` opens on each Project's next step (Home P2); the week-first home on the review board is archived. Teams, follows, Rules and Groups stay frozen and are not built. `/grid` is gone from the plan (folded into `/builders` on 12/2).
- **12/3: the rocket in dots.** The brand mark is the rocket traced into dots on its blue tile (`BuffaloMark`), generated from `public/brand/buffalo-projects-rocket.svg` by `pnpm brand:dots`, so the SVG stays the one source. The same mark is the face of every agent: idle, working (its three flames fire in turn), waiting (amber: it needs a person) and done. The `>_` agent glyph is retired. Chosen over an LED panel, an ink-on-white mark, an assembling mark and an afterimage because it reads as our app icon at 20 px and only the flames move, so a working agent never reads as a spinner. The app icon, social card and 404 art follow in the next change.
- **12/2: one door for builders.** `/beta` is the only way a new builder gets in; a code from one of our events lets them in there on the spot. `/join` and `/signup` send people to it keeping where they were going, the GitHub import page `/grid` folds into `/builders`, and `/signin` is for people coming back. A signed-in account with no Builder gets one made in place, and an empty `/app` starts with the first project, not with what someone is after.
- **12/2: one place to edit a Project.** Its page in Projects (`/app/project/...`) holds every owner control: stage, who can see it beside its page, asks, what came in, who took part, sending and removing. The public page `/b/[handle]/[project]` edits nothing and shows its owner an Edit link there. Chosen over editing on the public page because that page is closed to everyone, owners included, while public profiles are, and many Projects have no public page at all. `/app/[id]` opens the editor in one step, for co-owners too.
- **12/1: pictures on the record.** The logos we already hold from employers' own public pages, and the image a host published for its event, may be shown on our pages; an event image carries a visible credit linking where it came from. A place photo needs a reuse license (CC BY, CC BY-SA or public domain) and its credit always in view.
- **11/29: builders get the record before the network.** Two months of participation features (asks, credits, responses, vouches, teams, the waitlist) produced 1 recent non-admin account, 0 recent non-admin work entries and 0 outside MCP callers in 7 days. `/builders` and `/asks` are empty, and every builder button ends at the closed beta. The ten drafts built by hand from public evidence (11/26) were too thin and too old to be worth having. So the builder side stops building for a network and builds what one person gets alone. The full rules are under [Builders](#builders).
- **11/29: Opportunity to Action retired** in favor of the 11/17 frame. The `/shipped` Build area, exhibit and production pages left the public site; their code was deleted 12/9, and account deletion still reaches their stored records.
- **11/24: how people take part in projects.** Buffalo Projects is the ground, not a studio: it never picks projects, places people, sets terms, takes a stake or matches anyone.
  - **One project identity.** Everything an outsider does attaches to the Work Project. A Grid entry points to it by stored id, not repository name.
  - **Opening is an ask.** Most projects stay closed. A project opens only through a published ask: the owner's words, approved by exact content, at most three at a time (drafts count). It is open only while the project's own page is public; otherwise it is withdrawn and needs approving again. Ended asks stay visible, with how they ended.
  - **Publishing is the owner's approval, in person.** An agent key can save drafts, resolve and withdraw, never publish.
  - **Roles are confirmed by both sides.** Requester, host, user, attester, contributor, for people or Organizations. Credit shows on both pages only while both keep it.
  - **Edit rights are not credit.** Co-ownership and collaboration are grants; public credit is a confirmed engagement.
  - **Responses are Exchanges** every co-owner sees. A response credits nobody. Granting access stays its own explicit step.
  - **Vouches are labeled** as one-sided and not confirmed. The witness can take one back; the owner can hide it. Counts never order, filter or decorate people or projects.
  - **Agents** read everything public. They act for someone only after `/network-mcp` has OAuth, with approval at the moment of action. Until then `/network-mcp` returns 503 and agent keys cannot send invites or email.
  - Public gates stay closed until Jacob opens them.
- **11/17: startup ecosystem infrastructure** (the frame above).
- **11/10: Slack pilot scope.** The WNY Startup Slack is not an active community (about 27 posts in 90 days). Authorized: a two-person private pilot, Claude Haiku 5.5 reading only messages addressed to the bot, the Anthropic SDK, and an `employer` filter on public job search. Not authorized: community-wide rollout, posting outside the private channel, reading channel history (Slack's API terms bar exporting it and running LLMs over it). Ops: [operations.md](operations.md).
- **11/4: discovery direction.** A regional discovery engine is the acquisition direction: find information-producing systems, tie evidence to real entities, observe change, and use verified finds to reach more sources. Jobs and events are outputs of it. This is a direction, not a claim of coverage or a paid offer. Source facts, detected differences and hypotheses stay distinct. Pricing, buyers and new outputs are separate decisions.
- **10/14: show only what the source says.** Pay appears only when the employer posted it. Nothing inferred about an organization goes public without its say. Employers can opt out (`apps/web/src/jobs/employerOptOuts.ts`).
- **10/14: Tuesday nights are a check-in, not co-working.** Everyone shares what got done and what's next, then open time for feedback. Weekly since October 13. Schedule and cancellations: `apps/web/src/incubator/weeklyNight.ts`.
- **469 Franklin is independently operated.** Its operator approves equipment, access, safety and participation. Public copy says "independently operated" and never that Buffalo Projects owns or runs the space.
- **9/29: not profit-driven.** Jobs and labor data are open, attributed civic data, published under CC BY 4.0. Legal nonprofit status is unconfirmed; check before relying on any nonprofit-only license.
- **9/29, 10/22: discovery is free.** Jobs, events and public MCP access need no account or payment, and there is no paywall on the jobs API. Free discovery does not promise free admission to someone else's event, unlimited compute or unrestricted redistribution of licensed data. Institutions may pay later for derived data; nothing is for sale and no price is set.
- **9/21: rolling participation.** A 12-week arc instead of synchronized batches. A public day should feel like a science fair: real work, talk to its makers. The weekly obligation (ship a project or open-source a useful one) belongs to the team, never to participants, customers or partners.

## Boundaries

Hold for every change.

- People control their project direction, publication and relationships. Joining a cohort, using MCP, visiting a room or being photographed grants no permission to publish. A public project doesn't make all its work entries or contributors public.
- Organizations control their own submissions. Sources stay authoritative for jobs, events and applications. Partnership interest is not permission to ingest private messages, contact members, use logos or announce an agreement.
- No automatically assigned relationships. No public ranking of people.
- Never create activity, contributor counts, adoption or partner participation to make a page feel complete.
- A plan, a commit, a tested capability, a deployed change and an observed outcome are different things. Say which one you have.
- Count verified opportunities, builders taking action and evidenced outcomes separately. Generated ideas, starts and synthetic journeys are not adoption.

## Products

### Discovery

Anyone, or any agent, finds what is open in WNY right now (a role, an event, an organization) without signing up, and trusts it enough to act. Every source read also grows the record.

- A fix for one source becomes a capability every source can use. Prefer reusable access mechanisms and validators over one-off scrapers.
- Coverage is the product. Report coverage or like-for-like sources, never a raw count read as hiring.
- A failed fetch is not a closure; a grant is not hiring.
- Every new public view reaches MCP, the API, the sitemap and JSON-LD in the same change, and respects employer opt-outs.
- The discovery engine runs locally and publishes nothing directly. Procedures: [operations.md](operations.md).

### Builders

One place for what a person is making, kept true from evidence (commits, sites, deploys, a shop, a page someone else wrote about them, confirmed roles) rather than self-description. Makers of every kind count: a mural is a Project as much as a repo.

**What one builder gets alone, on day one.** Their work, read from evidence they already have and checked every night, private to them. They use it three ways:

1. **Know where things stand.** What is live, what broke, what shipped this week, on the site and in their own agent (`buffalo check`, `buffalo context`, `buffalo recall`). This works with no one else on the platform.
2. **Hand it over instead of retyping it.** One link, or one agent read, that a program, employer, customer or collaborator can trust because every line shows its source and when it was last checked.
3. **Connect their own agents.** The CLI and builder MCP read and write the same Projects with the owner's key, so an agent starts from what is true instead of a pasted summary.

**Order of work.** Each step ships only after the one before it works for real people.

1. **One honest door.** `/projects` is the single place a builder starts: one field that takes an idea or a repo or site. Keeping it, by email or GitHub, makes the account.
2. **Coders first, through tools they already run.** GitHub, the CLI and the builder MCP, because that evidence is machine-readable and the tools already work every day.
3. **Other makers by confirming what's theirs.** We put together a private draft from public evidence, and the person accepts or rejects each line. Nothing is shown to anyone until they do. This needs Statements that can hold a third-party page, a URL, a partial date and an end date before any draft is shown.
4. **Nothing public is planned.** There are no public builder or Project pages and no public MCP builder reads (cut 12/9); work leaves only by an owner's share link.

**Opening, each step Jacob's switch.** The beta opened to everyone on 12/7, and the GitHub door on 12/8. Nothing public is planned; a builder hands work over by link.

**What we count.** Weekly, non-admin only:

- builders whose record updated from evidence in the last seven days
- shared links opened by someone other than the owner

Not signups, waitlist size or page views.

**What stops.** No participation features (asks, credits, teams, vouches) and no public pages. No page about a person who hasn't confirmed it. No matching, ranking, leaderboards or counts of people.

**When to re-decide.** If by February 28, 2027 fewer than ten non-admin builders keep a record current for four straight weeks, the builder side is re-decided: fold it into organizations and discovery, or keep it as the builder tools alone.

- Stage is computed from evidence that was read, never typed.
- One Project, one place. The owner edits it on their own page; a shared link shows the same object read-only, never a copy.
- No public pages exist; `/b/[handle]` is the owner's own and answers 404 to anyone else.

### Organizations

A page for each named body we know through evidence: employers, nonprofits, programs, groups. It shows who the organization is and what it has open, built from its own sources, and the organization can claim, correct and add to it.

- A page reads only what its sources and its Team said. Never add a description, size or category we inferred.
- An Organization speaks through a Team and takes part in projects through the same confirmed roles as a person ([rules](architecture.md)).
- Opt-outs hold on every surface, MCP included.
- Claim and employer-reply emails are off by default; send switches are in [operations.md](operations.md).

### Agent access

The record from whatever agent a builder or institution already runs, free and without an account. If a person can read it on the site, an agent can reach it. Endpoints and tools: [mcp.md](mcp.md).

- A new public read ships to MCP in the same change, with a protocol test and a production tool-list check after deploy.
- Answer usage questions with `pnpm --filter @buffalo/web mcp:usage`, never raw request counts.
- Return what an agent can act on (source, freshness, coverage gaps), not dumps. Never resell or bulk-republish job descriptions.
- A public read never gets private authority.
- Gate: `/chat` and private watches are built but off (`BUFFALO_INTELLIGENCE_ENABLED`).

## Nouns

Two tiers. People see the first; only code and docs use the second. If you'd have to explain a word to someone at 469 Franklin, it isn't on the screen. New nouns pass the gate in [AGENTS.md](../AGENTS.md).

### What people see

| Noun         | Meaning                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Builder      | A person with an account who keeps Projects. Private to them and whoever they send a link to. Every kind of maker counts. |
| Organization | A named body we know through evidence.                                                                                    |
| Project      | One thing a person is making, with optional connected sources (GitHub, an address, Stripe, Vercel).                       |
| Stage        | Idea, Building, Live, Used, Paid. Computed from evidence, never typed.                                                    |
| Job, Event   | An open role, something happening, each as its source states it.                                                          |
| WNY          | Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties.                                  |

Contact is a profile link in plain copy, not a noun. Proof of work is Stage plus the dated, sourced lines read from a project's sources.

### Code only

Each earns its name by a real boundary. None appears in UI copy, navigation or public docs.

| Code word                                      | Boundary it holds                                                    | What people see                                            |
| ---------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------- |
| Record, Statement, Pulse, Fact kind, Freshness | Computed from evidence, stores nothing; who stands behind each fact  | A page of dated facts, "checked 3 days ago"                |
| Grid, Imported project, Linked project, Idea   | Read-only evidence from a source vs. the owner's Project             | Project, and its connected sources                         |
| Exchange                                       | Dated two-party moves, each side under its own authority             | Question, Shared link, Application, Agreement              |
| Call                                           | One reading across Jobs, Events and Doors                            | Events on the week, roles on Jobs, "Selling to government" |
| Door, Paper                                    | A public buyer's published rule, and what it asks the person to hold | "Selling to government", Documents                         |
| Space, Cohort                                  | Stored places and groups kept for owners and admins                  | Organization; "Tuesday nights"                             |

### Frozen

Built, but no new work until a real builder pulls on them. Ask Jacob before extending or retiring any.

- **Exchanges beyond Jobs' questions.** Frozen 11/29.

## Jobs terms

| Term                | Meaning                                                                                                                                                                                   | Avoid                                                           |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Opening             | A role an employer is trying to fill.                                                                                                                                                     | vacancy, req                                                    |
| Posting             | A Job Source's record of one or more openings. One posting can stand for several; some openings are never posted.                                                                         | listing, job ad                                                 |
| Employer            | The organization a posting names as hiring. On a shared board it is the one named, not the board's owner.                                                                                 | company, hiring org                                             |
| Job Source          | A reviewed board of postings, run by an employer or public body, read on a schedule.                                                                                                      | feed, scraper, board (alone), adapter (the code that reads one) |
| Source Candidate    | A board found but not reviewed. Nothing from it is published.                                                                                                                             | lead, target, prospect                                          |
| Paused Source       | A Job Source we stopped reading because its owner's rules for automated readers disallow it. Returns only when the rules change or the owner says yes.                                    | blocked source, dead source                                     |
| Read                | An employer is read when a Job Source names it. One reached only through a many-employer board is not counted.                                                                            | covered, indexed, tracked                                       |
| Organization (jobs) | Known through a posting, an event or an Employer Filing. Gets a public page only with published postings or events, or when its own people maintain it.                                   | company, entity, account                                        |
| Employer Filing     | A public federal benefit-plan report showing an organization employs people, filed from a WNY address. Participant count covers the whole plan, so it ranks by size, not local headcount. | employer record, headcount                                      |
| Market coverage     | Open postings against the openings public labor data implies. How much of the market the index reaches.                                                                                   | market share, completeness                                      |
| Employer coverage   | Share of organizations with an Employer Filing that are read. Shows which employers are missing.                                                                                          | penetration, source coverage                                    |

Regional terms: use "Western New York (WNY)" for the eight counties. Avoid Greater Buffalo, Buffalo area, Buffalo-Niagara; each names a smaller place.

## Open

- The first transaction the infrastructure enables end to end.
- Which institutions pay for derived intelligence, and what they need first.
- Completeness targets for the company register.
- Whether `/start` stays public. It still lists the build invitations retired on 11/29, which propose work to builders. Removing a public URL is Jacob's call.
- Who the first ten builders are, and when the beta lets them in.
