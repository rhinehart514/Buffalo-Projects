# Product

Buffalo Projects is the live, verified record of every startup, builder and opportunity in Buffalo and Western New York, open to people and to any agent. Convictions and safeguards live in [AGENTS.md](../AGENTS.md). Code ownership is in [architecture.md](architecture.md), running things in [operations.md](operations.md), endpoints in [mcp.md](mcp.md).

## The frame (decided November 17, 2026)

Buffalo Projects is **startup ecosystem infrastructure**: the foundation that makes Buffalo a better place to start, operate and grow a company. It is not a startup studio, a founder copilot or a set of services for individual builders. Where an earlier decision conflicts, this one wins.

- **A programmable ecosystem.** Common identity, permissions, verified information and shared context. Builders bring their own agents; organizations bring their own systems; everyone stays independent.
- **Our agents operate the foundation.** They discover, connect, verify and keep current what used to take large organizations and staff. The agents are not the product.
- **Builders own their ambition.** They decide what to make, who to serve and how to grow. We never invent ideas, find leads, rank or match people, consult, or act for anyone. Connecting a verified project to the jobs, events and funding around it is the foundation's job, not opportunity hunting (12/12).
- **Profiles, jobs, events and Tuesday nights** are ways to experience the infrastructure, not the whole product.
- **The test for any feature:** shared foundation for every builder, or work done for one? Build the first.

## Decisions

Newest first. Strategy notes in the untracked `founder/` folder are not commitments until recorded here. Decisions a later one fully undid are removed; git history keeps them.

- **12/14: Your week, for everyone who signs in.** Jacob decided (12/14, "focus on doing 2-3-4 and fitting it into the product fully"): a signed-in person who follows jobs and events, not only a builder, gets one place, `/week`, first under Yours. It says in one sentence what is new for their saved searches since they last looked, over a strip of new matches a day; new rows swipe right to save and left for "not for me" (or two buttons on the row), and "not for me" also keeps a row out of their email; it lists what changed on what they saved; and the jobs whose apply link they opened ask once "did you apply?", then show what the employer's own listing says now: still listed, came down, reposted, pay posted or changed. All of it is read from the published listings and the jobs record, private to the person, never shared, and deleted with the account. Their agent reads the same week (`buffalo.week`) and never applies, answers or hides for them. A person with an account who keeps no Project is still a person, not a Builder; they become one by adding a Project. No new noun.
- **12/14: after the reading, the builder says where the project is going, and sees the route there.** One flow: read your work, choose where it's going, see the route, keep it. Where it's going is the owner's own note on a Project (a `heading` brief line: money, programs, hires or hired), not a noun; it never moves Stage, nobody else reads it, and the owner can take it back. We never suggest one. Money and Programs are live and read the same catalog as `/funding`; Hires and Get hired are offered honestly as "opens next", and choosing one keeps that note so the route can appear when it opens, with nothing counted before then. Customers is not offered. The route says "up to $X across N programs whose stated rules this project meets today": each amount is the most the organizer's own page states, parsed from its quote and tested to appear in it, split into grants, investment and loans; programs with no stated amount count and add nothing. It never says "eligible" or "qualify". Then the next dated deadline, and the one company fact that decides the most programs, answered with a tap; answers stay in the browser until keep, when those with an exact form (place, sector, raised none, MWBE) are saved as company facts. Over MCP, `check_funding_fit` with a `heading` returns the same route. Jacob's ask, relayed 12/14: "route to it and really focus on making most compelling flow to be able to be part of this, should feel like more is coming soon and 2026 principles of agentic world".
- **12/14: a builder arrives by being read, not by typing.** The door's first way in is one line to give your own agent; it reads `/bring.md` and hands back a link naming the person's public repositories. The link opens their last twelve weeks, measured exactly as a kept project is and stored nowhere, beside the next Tuesday night and the soonest funding deadlines. Keeping is the person's own act (sign-in, then each repository becomes a private project). A repository typed on the door opens the same reading; a sentence is still an idea. No auth change: nothing is written without a signed-in person. Chosen because the strongest things we have (twelve weeks read in seconds, charts with nothing typed, the region with its sources) only appeared after a person had already done the work (Jacob, 12/14: "yes lets do this fully and make it beautiful").
- **12/14: Teams are back, every number is read from a source, and an agent connects once.** Jacob decided (12/14), and approved the auth, MCP, Firebase rules and source-key changes this needs: cutting Teams and coordination on 12/12 was a mistake, since only cold-start features were meant to go.
  - **Team is the sixth noun.** Teams are bottom-up venture studios: a few people running several Projects. Buffalo Projects runs on the same Teams and Projects as everyone, and so can an Organization. This amends the frame's "not a startup studio" line for Teams; the foundation itself still does no work for one builder.
  - **The team table.** It has computed columns nobody edits, columns the team defines (agents can write them, and a small expression language computes them), and groupings the team saves. A row goes grey after 14 days without evidence. An ended Project moves to a back burner and can be forked.
  - **Handoffs** use the A2A task shape inside the record: submitted, working, needs a person, done, failed, canceled. A2A between builders, and between builders and Organizations, comes first; the open A2A protocol follows.
  - **Focus states facts, never advice.** The first true line wins: stale, broken, not connected, next slot empty, slowing, below the bar, moving. Skeleton slots fill only from evidence.
  - **Our own measures, as charts.** They measure Projects and Teams, never people. Days worked; pace (active days this week ÷ the 4-week weekly average, shown from 5 active days); quiet stretches; what happened (made, went live, and talked to people and sold once those are connected); work sessions; when work happens; agent help; and how many projects a team is really working on (1 ÷ Σ share² of active days). Growth is three readings (level, consistency, slope); the health score below is the one composite, and it shows its parts.
  - **Health (12/14, Jacob: "these scores are going to be important", "100 should be near impossible", "always give urgent things to think about").** One score per Project, 0 to 100, private to its people and their agents, built from the readings above (level, consistency, slope, freshness). Parts: Shipping, Production, Usage, Revenue, each a few checks read only from connected sources. Each check earns up to full marks on a sliding scale against a bar few projects reach (progress on 24 of 28 days, every week for twelve weeks, going live twice a week, ten thousand people and ten thousand dollars a month, each growing half again), so 100 is near impossible. A part its Stage expects with no source scores 0: unproven is not healthy. Stage decides which parts count (Shipping from Building, Production and Usage from Live, Revenue from Paid); only a project with code (a repo or deploys) is scored as software; anything else, even with a site, a visitor counter and Stripe, skips Production and counts Revenue from Used, and any source that records work (commits, orders, a store, a device) counts as Shipping, so no one loses points for not using GitHub. People and agents see the urgent first: at most three things costing the score most, in focus's order (quiet, broken, not connected, slowing, below the bar), each a fact with the points it costs, never advice; every check folds away behind them. On a project's own page its people see everything holding the score back instead, most points first, each a fact with the points full marks there would add; a missing source carries the move that adds it (a repo or site right there, a visitor counter or payments on Sources), work has no button, and checks already at their bar fold into one line. Agents read the same list. Our formula, one for everyone, versioned (`health-2`); owners don't set weights. Funding is counted beside it, never in it, since those facts are typed. No ranking or percentile against other projects, and nothing public; showcasing a score is the owner's later choice through a share link.
  - **No number is typed.** Every chart reads a source the builder connected. With no source, the cell asks to connect one. A number an owner states sits on the record as theirs and never enters a chart. An agent can connect a source for its person (a read-only key it holds, or a consent link the person opens); Buffalo Projects then reads the source itself, and a number an agent only reports is never charted.
  - **One MCP server.** A caller with a key or a sign-in gets every public tool and its own Projects' tools, at `/mcp` and `/api/agent/mcp` alike; without a key, `/mcp` stays public. Signing in grants read, record and sources. Builder MCP calls are logged like public ones. Supersedes the 12/11 line that the builder MCP is served only at `/api/agent/mcp`.
  - **A signed-in home.** Navigation gains Projects (the team table, "waiting on you" pinned), Sources, Agents and Saved. Team is a switcher on Projects, not a separate place. Profiles are seen by teammates only; nothing about a builder is public.
  - **Opt-in project cards** are built but stay off until Jacob turns them on.
  - **The format is open and versioned:** evidence, readings and handoffs. Its document enters the repo when it ships.
  - **Build order:** one server; readings on our own team; the team table; handoffs; skeleton; back burner and fork; cards (off); formula columns; outside A2A.
- **12/12: Buffalo Projects is the harness a builder's own agent plugs into, and the record runs on evidence, not typing.** A builder's agent gets ground truth (the project's record from its sources), the region around it (live jobs, events and funding) and what it can act on, from one connection. Shipping evidence is the foundation: linked repos, deploys, site checks and payments. Public filings (NYS Department of State, SAM.gov, MWBE) come in as enrichment once a project has a legal entity, never as a requirement, because most builders shipping weekly have none yet. Overturned: the 12/7 brief as a gate (what moves Stage lists only the evidence Stage counts, never a line someone writes; the brief stays as owners' notes) and its boundaries (Free, Free with undo, Ask first, Never: governance for an agent fleet that never came, which every agent's own app already does); typed company facts as the only way fit is known, which become the fallback behind facts read from sources; the 12/8 and 12/10 coordination layer (loops, the inbox, handing work, each person's week and Next, "who has what"), which competed with the tools builders already use; and the 12/9 cut of verifiable proof, which comes back as a proof link an owner issues and a program checks. Narrowed: 11/17 (see the frame). The builder MCP goes from 11 tools to 5 (`apps/mcp/src/recordTools.ts`). Production held 0 agent keys, 0 handed items, 0 joins and 0 share links ever, and in the week to 12/12 one non-admin builder's record moved on evidence. Kept as the moat: only what a source said, owners' consent before anything leaves, opt-outs, and nothing public about a person. Chosen after the 12/12 harness review (Jacob, 12/12: "collapse 11 MCP tools to 5", "kill prose-gated Stage", "strip the board", "narrow 11/17").
- **12/11: an event's lineup and its stage screen are removed; every event links to where people sign up.** A Team or a person hosting an event gives the page people sign up on, and the event's page sends them there. Production held 0 lineups ever, and no event relied on one.
- **12/11: the map searches from the bar at the foot, like every page.** In the 28 days to 12/10, 8 of 38 recorded searches were typed into the board and 30 were asked, so search demand now hears only asks.
- **12/11: agent orchestration is removed.** Production held 0 runs, recipes, watches, pipelines and outcomes ever, and 0 agent keys. Signals now reach people only, for the notices email. Supersedes 12/7 "agent work compounds", 12/7 "what moved" and the shared pool kept on 12/8 and 12/9.
- **12/11: intelligence and the Slack bot are removed.** Intelligence had no recorded plan, sat behind a gate that was never on, and production holds 0 workspaces ever. The Slack pilot bot goes with it (supersedes 11/10): its pilot drew 2 ratings and no comments. The `employer` filter on public job search stays.
- **12/11: the scanner, the old Project model and the local MCP server are removed.** The builder MCP is served only at `/api/agent/mcp`, the same record tools to agent and account keys, and `/developers` no longer offers an npx install: npm's `buffalo-projects-mcp` is an older build that calls endpoints that are gone. A Project already had one model, the record (12/9), and `/projects` with GitHub import replaced importing from a machine. The CLI stays, without `scan`; stored scan exclusions stay on builder docs.
- **12/10: the home is "Buffalo, this week", and every page is the same seven parts.** Photos are the town and venue photos in `src/places/photos.ts`, each with its license and credit in view; `pnpm --filter @buffalo/web photos:ink` prints the ink copies, so a band costs a PNG, not a shader, and the same picture works in an email or a share card. Not yet decided: using event hosts' own cover images beyond the ones already shown (12/1 rule unchanged), and the weekly email in this shape (it emails people outside the team). Chosen from the 12/10 journey board, after cold reads picked the week over the map 3 of 3 and the version with pictures over the one without 3 of 3 (Jacob, 12/10: "Buffalo this week makes a lot of sense", "there needs to be imagery", "lets focus on doing all of this and make sure its in place fully").
- **12/10: one public MCP, and the rest of what nobody used is gone.** Stored data stays and account deletion still reaches it. Chosen from the 12/10 cleanup audit, which found about 70,000 lines no person or agent reached (Jacob, 12/10: "go forward with all of this stuff fully").
- **12/10: one shell, and every page says what it holds.** `/jobs` is an Index list of jobs, title first, with search and filters in the address and the map one link away at `/map?layers=job`. Funding is a place in the sidebar. An organization and the programs it runs link both ways, but only when the program's organizer page is the organization's own website. Saved sits in the sidebar for everyone. Today and the weekend are views of `/events` (`?when=today`, `?when=weekend`): `/events/this-week`, `/events/this-weekend` and `/tonight` answer 301 there, and `/check` answers 301 to `/projects` with the address carried (the `check_project_address` MCP tool stays). Agents gain `get_jobs_report`, `get_pay_by_role`, a `venue` filter on `search_events` and a compact coverage option on `search_jobs`. Chosen from the 12/10 product experiences report, which found that a visitor changed apps between Jobs and Events and that `/jobs` listed employers instead of jobs (Jacob, 12/10: "make all of these updates fully please throughout").
- **12/9: `/events` is the week.** Supersedes the 12/3 line that `/events` becomes an Index list (Jacob, 12/9: "I like the week as a canvas ... this is the route to go").
- **12/9: one field, Your projects, and every builder's agents on one record.** `/projects` asks "What are you building?" and takes either an idea in a sentence or the address of something made. An idea becomes a Project in its owner's words, at Idea, and Stage still moves only on evidence that was read: a typed sentence never moves it. A project still leaves only by its owner's share link; there is no Public switch or badge. Our agents still give no advice, ideas or leads. A bar alone asks people to already know what to type, so every way in is also a button (Jacob, 12/9). Only sources the record can read are offered. Chosen because the 12/8 audit's first visitor with an idea and no repo hit "That doesn't read as a web address" and stopped, and because the incubator's value (a next step, money, rooms, people) is already on the floor for anyone.
- **12/9: anything with no value gets cut.** Built-but-dark code is deleted, not kept waiting. A Project has one model, the record. A builder hands work over only by an owner's share link (`/s/[token]`); `/b/[handle]` is the owner's own page and answers 404 to anyone else. Stored data stays, and account deletion still reaches it. Gated features with a recorded plan stay: builder email (`RECORD_NOTICES`). Weekly adoption is now measured (admin Overview, `pnpm --filter @buffalo/web adoption`): non-admin builders whose record updated from evidence, shared-link opens, and builders four straight weeks for the 2/28 test. Chosen because the 12/9 audit found 20 builders, 0 agent connections, 0 share links and 0 outside readers back a second day, and code with no path to a user cost every change that touched it.
- **12/8: the floor, not the incubator.** Buffalo Projects gives every builder and every Project the same floor: the Project's record checked nightly from evidence, and the jobs, events, organizations and funding graph. The Project is the unit: every teammate's agent, any MCP client and none favored, reads and writes the same record and turns it into work (applications, launches, outreach) the team sends itself. No agent of ours gets access a builder's agent doesn't, and our servers do no work for one Project that every Project can't get. A person still approves, publishes and submits; making a proof link public is the owners' act, never an agent's. Tuesday nights are the first place this is tested, not its limit. The test: two teammates' agents turn one Project's record plus `/funding` into a submission the team actually sends, with nobody retyping what the record already holds.
- **12/8: adding a person to a Project costs nothing.** A person joins only when the owner and that person both say yes, or by a join link the owner can turn off. No finding collaborators, matching or assigning, and no public surface until Jacob opens one.
- **12/8: a Builder is a private account. Nothing about a builder is public.** Chosen because Jacob decided builders want a private connector for their own work and agents, not a profile, and because the 12/8 audit found the reader that checks a project worked while the place builders kept projects didn't use it.
- **12/8: sign in to the builder MCP from any agent.** `/api/agent/mcp` speaks MCP authorization (OAuth 2.1, PKCE, dynamic registration), so a builder adds one URL to Claude.ai, ChatGPT, Claude Code, Cursor or VS Code and says yes in the browser. Saying yes mints an ordinary agent key under the app's name, listed and switched off like any other; only a signed-in person approves. Chosen because pasting a key was the last step between a builder and their record in the tools they already use, and claude.ai and ChatGPT couldn't connect at all.
- **12/7: Space, Cohort and canonical identity leave every public surface, and the MCP gets listed.** None passed the noun gate. The weekly night is "Tuesday nights" at `/tuesdays`, with the same interest form and stored sign-ups. `/open-cohort`, `/cohorts/*` and `/spaces/*` answer 301 (calendar feeds follow to `/tuesdays/*.ics`), and 469 Franklin is still only "independently operated". The public MCP drops the `network_` prefix and the four Space, Cohort and identity tools. Organization output carries Jobs and Events only (contract 2.0.0). The public MCP is published to the official MCP Registry from `server.json`, so directories pick it up. Usage counts readers and returning readers, not callers or requests, kept ten years and credited to the listing that sent them. A team uses the builder MCP at `/api/agent/mcp` with each person's own key, no install. Chosen because three outside reads in a week showed the MCP worked but nobody could find it, and a teammate couldn't connect without a stale npm package.
- **12/7: money and programs for founders are discovery.** Grants, loans, investment, pitch competitions, accelerators and incubators open to WNY founders get one free list at `/funding` and the MCP tools `search_funding` and `get_funding_program`. The value programs give a few people who know where to look, given to everyone. Rules: only what the organizer's own page says, each fact with its verbatim quote; `pnpm --filter @buffalo/web funding:check` re-reads every page and fails on a missing quote or a passed deadline; a page that refuses automated reads stays off the list; a program leaves the day its deadline passes. We never apply for anyone, rank applicants or take a stake. Fit (12/7): a founder may answer a few questions about their company to see which programs' stated rules they meet; answers stay in their browser, and a rule never says more than its quote. Applying with AI means the founder's own assistant drafts from what they confirm and the founder submits. Not a new noun: copy says "program" in plain words, and nothing is inferred about a program its page doesn't say. Not the retired Opportunity to Action: no generated actions, no hypotheses.
- **12/3: the rocket in dots.** The brand mark is the rocket traced into dots on its blue tile (`BuffaloMark`), generated from `public/brand/buffalo-projects-rocket.svg` by `pnpm --filter @buffalo/web brand:dots`, so the SVG stays the one source. Chosen over an LED panel, an ink-on-white mark, an assembling mark and an afterimage because it reads as our app icon at 20 px and only the flames move, so a working agent never reads as a spinner.
- **12/1: pictures on the record.** The logos we already hold from employers' own public pages, and the image a host published for its event, may be shown on our pages; an event image carries a visible credit linking where it came from. A place photo needs a reuse license (CC BY, CC BY-SA or public domain) and its credit always in view.
- **11/29: builders get the record before the network.** Two months of participation features (asks, credits, responses, vouches, teams, the waitlist) produced 1 recent non-admin account, 0 recent non-admin work entries and 0 outside MCP callers in 7 days. `/builders` and `/asks` are empty, and every builder button ends at the closed beta. The ten drafts built by hand from public evidence (11/26) were too thin and too old to be worth having. So the builder side stops building for a network and builds what one person gets alone. The full rules are under [Builders](#builders).
- **11/29: Opportunity to Action retired** in favor of the 11/17 frame. The `/shipped` Build area, exhibit and production pages left the public site; their code was deleted 12/9, and account deletion still reaches their stored records.
- **11/24: how people take part in projects.** Buffalo Projects is the ground, not a studio: it never picks projects, places people, sets terms, takes a stake or matches anyone.
- **11/17: startup ecosystem infrastructure** (the frame above).
- **10/14: show only what the source says.** Pay appears only when the employer posted it. Nothing inferred about an organization goes public without its say. Employers can opt out (`apps/web/src/jobs/employerOptOuts.ts`).
- **10/14: Tuesday nights are a check-in, not co-working.** Everyone shares what got done and what's next, then open time for feedback. Weekly since October 13. Schedule and cancellations: `apps/web/src/incubator/weeklyNight.ts`.
- **469 Franklin is independently operated.** Its operator approves equipment, access, safety and participation. Public copy says "independently operated" and never that Buffalo Projects owns or runs the space.
- **9/29: not profit-driven.** Jobs and labor data are open, attributed civic data, published under CC BY 4.0. Legal nonprofit status is unconfirmed; check before relying on any nonprofit-only license.
- **9/29, 10/22: discovery is free.** Jobs, events and public MCP access need no account or payment, and there is no paywall on the jobs API. Free discovery does not promise free admission to someone else's event, unlimited compute or unrestricted redistribution of licensed data. Institutions may pay later for derived data; nothing is for sale and no price is set.
- **9/21: rolling participation.** A 12-week arc instead of synchronized batches. A public day should feel like a science fair: real work, talk to its makers. The weekly obligation (ship a project or open-source a useful one) belongs to the team, never to participants, customers or partners.

## Boundaries

Hold for every change.

- People control their project direction, publication and relationships. Coming to a Tuesday night, using MCP, visiting a room or being photographed grants no permission to publish. A public project doesn't make all its work entries or contributors public.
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
- A person can withdraw their own pending request to keep a page, on the page or its claim screen; it is deleted, not kept as withdrawn, and the page opens to requests again.

### Agent access

The record from whatever agent a builder or institution already runs, free and without an account. If a person can read it on the site, an agent can reach it. Endpoints and tools: [mcp.md](mcp.md).

- A new public read ships to MCP in the same change, with a protocol test and a production tool-list check after deploy.
- Answer usage questions with `pnpm --filter @buffalo/web mcp:usage`, never raw request counts.
- Return what an agent can act on (source, freshness, coverage gaps), not dumps. Never resell or bulk-republish job descriptions.
- A public read never gets private authority.

## Nouns

Two tiers. People see the first; only code and docs use the second. If you'd have to explain a word to someone at 469 Franklin, it isn't on the screen. New nouns pass the gate in [AGENTS.md](../AGENTS.md).

### What people see

| Noun         | Meaning                                                                                                                   |
| ------------ | ------------------------------------------------------------------------------------------------------------------------- |
| Builder      | A person with an account who keeps Projects. Private to them and whoever they send a link to. Every kind of maker counts. |
| Organization | A named body we know through evidence.                                                                                    |
| Project      | One thing a person is making, with optional connected sources (GitHub, an address, Stripe, Vercel).                       |
| Team         | A few people running Projects together, from two cofounders to a venture studio or an Organization's program (12/14).     |
| Stage        | Idea, Building, Live, Used, Paid. Computed from evidence, never typed.                                                    |
| Job, Event   | An open role, something happening, each as its source states it.                                                          |
| WNY          | Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties.                                  |

Contact is a profile link in plain copy, not a noun. Proof of work is Stage plus the dated, sourced lines read from a project's sources.

### Code only

Each earns its name by a real boundary. None appears in UI copy, navigation or public docs.

| Code word                                      | Boundary it holds                                                   | What people see                             |
| ---------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------- |
| Record, Statement, Pulse, Fact kind, Freshness | Computed from evidence, stores nothing; who stands behind each fact | A page of dated facts, "checked 3 days ago" |
| Linked project, Idea                           | Read-only evidence from a source vs. the owner's Project            | Project, and its connected sources          |
| Exchange                                       | Dated two-party moves, each side under its own authority            | Question, Application, Agreement            |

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
- Who the first ten builders are.
