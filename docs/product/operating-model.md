# Operating model

What Jacob has decided, what is still a choice, and the boundaries every change keeps. Last reviewed November 2, 2026. The original decision record is September 21, 2026 ([roadmap reset #43](https://github.com/rhinehart514/Buffalo-Projects/issues/43)). Later decisions are dated below. Strategy notes, research and pricing work stay in the untracked `founder/` folder. They aren't commitments until they're recorded here.

## What Buffalo Projects is for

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
- **The WNY Startup Slack isn't an active community** (9/21; confirmed 10/14 with about 27 posts in 90 days). As of 11/2 Jacob is a workspace admin, and the workspace steward is open to a weekly digest and a question bot. Nothing is built. Slack's API terms bar exporting history and running LLMs over it.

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
