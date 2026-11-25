# Operating model

What Jacob has decided, what is still a choice, and the boundaries every change keeps. Last reviewed November 17, 2026. The original decision record is September 21, 2026 ([roadmap reset #43](https://github.com/rhinehart514/Buffalo-Projects/issues/43)). Later decisions are dated below. Strategy notes, research and pricing work stay in the untracked `founder/` folder. They aren't commitments until they're recorded here.

## What Buffalo Projects is for

### Startup ecosystem infrastructure (November 17, 2026)

Jacob decided that Buffalo Projects is **startup ecosystem infrastructure**: the foundation that makes Buffalo a better place to start, operate and grow a company. It is not a startup studio, a founder copilot, or a collection of services for individual builders.

- **A programmable ecosystem.** Buffalo Projects provides common identity, permissions, verified information, shared context and the ways systems interact. Builders bring their own agents; organizations bring their own systems. People keep their independence; the ecosystem works together.
- **Our agents operate the foundation.** They discover, connect, verify and keep current what previously needed large organizations, budgets and staff. The agents are not the product; they make running the infrastructure economically possible.
- **Builders own their ambition.** They decide what to create, who to serve and how to grow. The product does no opportunity hunting, startup-idea generation, lead generation or consulting on anyone's behalf, and does not insert itself into anyone's workflow.
- **What it unlocks:** a living economic graph of every company, project, organization, capability, resource and opportunity; shared infrastructure manufactured and run by agents; region-wide intelligence on what is emerging, missing, failing and growing; coordination of demand, talent, capital, assets and supply that enables transactions; agent-accessible access to all of it; and advantages that compound with every participant and transaction.
- **The board, profiles, jobs, events and Tuesday nights are ways to experience the infrastructure,** not the whole product.
- **The test for any feature:** shared foundation for every builder, or work done for one? Build the first.

Where this conflicts with earlier entries, this one wins. In particular, the build-invitation part of [Opportunity to action](#opportunity-to-action-november-4-2026) proposes work to builders; whether to retire that drop is open. The [Discovery direction](#discovery-direction-november-4-2026) is the acquisition side of the economic graph and continues.

Open: the first transaction the infrastructure enables end to end; which institutions pay for derived intelligence; completeness targets for the company register.

### The parts, before November 17

Buffalo Projects helps people in Buffalo and Western New York find opportunities and make things. There are three parts:

- **Discovery:** jobs, events, organizations and programs, each tied to its source and checked often.
- **Builder side:** profiles, Projects and WorkEntries. The main goal (10/7) is to make a Buffalo Projects profile genuinely valuable to have. Projects exist to push people to build, not to be a showcase or tracker. Judge a feature by whether it gets its holder opportunities, people, customers or momentum.
- **The room:** weekly Tuesday nights at 469 Franklin, plus cohorts.

## Confirmed decisions

- **Discovery is free.** Jobs, events and public agent (MCP) access need no account and no payment. There's no paywall on the jobs API. Be generous early and charge institutions later for derived data (9/29, 10/22). Free discovery doesn't promise free admission to someone else's event, unlimited compute or unrestricted redistribution of licensed data.
- **Not profit-driven** (9/29). The jobs and labor data are framed as open, attributed civic data. The jobs dataset is published under CC BY 4.0. Legal nonprofit status is **unconfirmed**. Check it before relying on any nonprofit-only license.
- **Show only what the source says** (10/14, after published estimated salaries reached an employer). Pay appears only when the employer posted it. Nothing inferred about an organization goes public without its say. An employer can opt out (`apps/web/src/jobs/employerOptOuts.ts`).
- **The weekly obligation belongs to the team:** ship a project each week, or open-source a useful one. It is not a condition imposed on participants, customers or partners (9/21).
- **Tuesday nights are a check-in, not co-working** (10/14). Everyone shares what got done and what's next, then there's open time for feedback and help. They've run weekly since October 13. The schedule lives in `apps/web/src/incubator/weeklyNight.ts`, including holiday and one-off cancellations such as Election Day, Nov 3.
- **469 Franklin is independently operated.** Its operator approves equipment, access, safety and participation. Public copy keeps the "independently operated" framing and never says Buffalo Projects owns or runs the space.
- **Participation is rolling,** with a 12-week arc instead of synchronized batches. A public day should feel like a science fair: inspect real work and talk to its makers (9/21).
- **The WNY Startup Slack isn't an active community** (9/21; confirmed 10/14 with about 27 posts in 90 days). As of 11/2 Jacob is a workspace admin, and the workspace steward is open to a weekly digest and a question bot. On November 9 Jacob authorized a two-person private pilot; on November 10 he approved Claude Haiku 5.5 reading messages addressed to the bot (never channel history), the Anthropic SDK, and an `employer` filter on public job search. Community-wide rollout, posting outside the private channel, and reading channel history are not authorized; Slack's API terms bar exporting history and running LLMs over it.

## Discovery direction (November 4, 2026)

Jacob selected a regional discovery engine as the direction for acquisition: discover information-producing systems, connect evidence to real-world entities, observe changes, and use verified discoveries to find further sources. Jobs and events become outputs of shared discovery infrastructure alongside potential future outputs such as programs, procurement, funding and development. The ambition is an operating picture of the WNY economy, with geography established from entity or activity evidence.

This is a direction, not a claim of implemented coverage or approval of a paid offer. Explore broadly rather than preselecting every output category. Keep acquisition methods reusable while domain owners retain validation and publication rules. Source-backed facts, detected differences and hypotheses remain distinct; a grant does not establish hiring, and a failed fetch does not establish closure. Existing free discovery, attribution, opt-outs, privacy and organization-publication boundaries continue to apply.

The proposed first proof is bounded recursive exploration: measure verified source multiplication, reusable access mechanisms, cross-domain discoveries, repeat-run reliability and cost per new actionable opportunity. The suggested 100→500 source/entity and ten-system thresholds are experimental proposals, not promises. Buyer selection, pricing, production changes and execution scope remain separate decisions. The experiment and implementation gaps are recorded in `founder/regional-discovery-direction-2026-11-04.md` (local strategy notes).

## Opportunity to action (November 4, 2026)

Jacob authorized the Opportunity-to-Action drop and its deployment: use regional evidence to help someone create, solve, launch or pursue something, with an actual path into owner-controlled Project work. Opportunities are not limited to existing discovery categories. Public offers must be current and source-backed; a build invitation can propose useful work from verified inputs while demand remains explicitly unproved. Existing organizational-publicity and owner-authority boundaries remain in force.

Count verified opportunities, builders taking meaningful action, created outputs and evidenced real outcomes separately. Generated ideas, starts, downloads, synthetic journeys and unaccepted agent drafts are not adoption or real-world outcomes. Preserve self-reports and operator verification as distinct evidence. This does not authorize new spending, dependencies, outside messages, automatic submissions, new prices or partnerships. See [operations](../runbooks/opportunity-to-action.md).

## Taking part in projects (November 24, 2026)

Jacob decided how people take part in each other's projects. Buffalo Projects is the ground here, not a studio: it never picks projects, places people, sets terms, takes a stake or matches anyone. It takes part the same way an Organization does, through ordinary roles. The analysis behind this is in `founder/product-model/participation-decisions/` (local notes).

- **One project identity.** Everything an outsider does attaches to the Work Project. An Idea or a mural is the same kind of thing as a repo. A Grid entry points to its Work Project by a stored id, not by the repository name. Adding an Idea quietly creates a private Work Project.
- **Opening is an ask.** Most projects stay closed. A project is open to others only through a published ask, the owner's own words about what it needs or offers, approved by its exact content. A project carries a short list of asks: three at a time, counting drafts and open ones together. An ask is open only where the project's own page is public (its owner's profile public, the project public and on that page); when the project stops being public its published asks are withdrawn and need approving again. An ask that expires or resolves stays visible as that, with how it ended. The Project's `currentAsk` and `openRoles` fields are gone, so nothing raw is shown publicly. An agent key can save drafts, resolve and withdraw, but publishing is the owner's approval, given in person.
- **Confirmed roles for people and Organizations.** Project engagements take a person or an Organization as the other party. Either side may propose, and the other confirms. The roles are requester, host, user, attester and contributor (helped make the work). A person becomes a requester by answering their own published need ask. Credit shows on both pages only while both sides keep it.
- **Edit rights are not credit.** Co-ownership and collaboration are grants. Public credit for helping is a confirmed engagement.
- **One place for what comes in.** Responses to a project's asks are Exchanges every co-owner sees; the responder is a signed-in account, and a response credits nobody. The Exchange kind for a question is called a question. Invites keep their own single-use flow until Exchange links can be single-use, revocable and accepted by a signed-in person. The grant always stays its own explicit step.
- **Vouches are labeled.** A vouch stays a named, one-sided statement, shown as not confirmed. The witness can take it back, and the owner can hide it. Confirmed testimony is an attester engagement.
- **No ranking by testimony.** Vouch counts don't order, filter or decorate people or projects.
- **Agents.** Public MCP reads everything public about projects, asks and confirmed roles. Agents act on someone's behalf only after `/network-mcp` has OAuth, with approval at the moment of action. Until then, agent keys can't send invites or email.

On November 24, a read-only production count found 21 Work Projects, all private, across 4 builders. It also found 10 Exchanges, 5 unredeemed vouches, and no asks, exhibits, weekly outputs, invites, engagements or ask responses. No migration has to keep earlier approvals compatible. The public gates stay closed until Jacob opens them.

## Boundaries that hold for every change

- People control their project direction, publication and relationships. Joining a cohort, using MCP, visiting a room or being photographed doesn't grant permission to publish. A public project doesn't make all its work entries or contributors public.
- Organizations control their own submissions, and sources stay authoritative for jobs, events and applications. Partnership interest is not permission to ingest private messages, contact members, use logos or announce an agreement.
- No automatically assigned relationships and no public ranking of people.
- Don't create activity, contributor counts, adoption or partner participation to make a page feel complete.

## Direction being worked, not yet decided

- **Profile and organization pages are being rebuilt** around "who stands behind this, and is it still current." A local, uncommitted rebuild exists (see the roadmap). The 10/30 founder board judged a signed handoff, with an agent re-checking the delivered work for 30 days, to be the core of both pages. That's a direction under test, not a commitment.
- **Institutions as the first payers** (9/29): monthly report sponsorship, custom analysis, derived-metrics feeds. Prices are untested guesses. Nothing is for sale yet.
- **How weekly outputs are recorded.** Proposed: a weekly output references an existing Project and its WorkEntries. Shipping and open-sourcing can both happen for the same project. A missed week stays visible. Publication approval, qualifying date, evidence, artifact and maintenance owner are each recorded.
- **How enrollment works.** Proposed: each participant gets an individual start date, while Cohorts keep handling shared sessions. Define pause, restart and completion before changing storage. Exhibiting work is a separately approved step, not automatic publicity.

## Evidence

A plan, a commit, a tested capability, a deployed change and an observed outcome are different things. Say which one you have.
