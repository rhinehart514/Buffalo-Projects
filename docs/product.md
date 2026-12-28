# Product

What Buffalo Projects is, what we are trying, and what we won't do. One page: if a line is only history, it goes. Safeguards for anyone changing the repo are in [AGENTS.md](../AGENTS.md), rules each part of the code keeps in [architecture](architecture.md).

## Mission and vision

**Build it in Buffalo.**

- **Mission:** help more people in Buffalo build things, and help them get further.
- **Vision:** anyone in Buffalo with something to build can get what an incubator gives the few it picks: a next step, people, money and a place to show the work.

These last. Everything under [Bets](#bets) can fail without changing them.

## Direction

**Tell Buffalo Projects what you want to happen in Western New York. It works toward making it happen.**

Not another search engine. Not another directory. Not another chatbot. An environment where people, organizations and their agents can discover each other, communicate and transact.

Both sides of the transaction are supported from the beginning. Buffalo Projects does not just help people find opportunities. It helps people create, fill and complete them.

| Domain | Person seeking | Organization offering |
| --- | --- | --- |
| Jobs | Find me a job that pays $30/hour. | Find me five qualified machinists. |
| Events | Find events worth attending this week. | Get 100 relevant people to my event. |
| Funding | Help me secure funding for my business. | Find eligible businesses for our grant. |
| Commerce | Help me sell 500 bottles of hot sauce. | Find local suppliers for 500 gift boxes. |
| Space | Find me an affordable commercial kitchen. | Find businesses to fill my unused kitchen. |
| Projects | Find people who can help build my product. | Find projects where my skills are valuable. |

- **Demand:** what someone needs.
- **Supply:** what someone offers.
- **Buffalo Projects:** regional knowledge, permissions, matching and agent execution.
- **Real-world outcomes:** hires, attendance, sales, funding, bookings. Every verified outcome improves future execution.

Buffalo Projects makes economic activity happen. It does not simply facilitate discovery between two registered parties. A marketplace waits for both sides to join; this does not. Any one example, such as a hot sauce maker, is a test case, not a product direction.

- **Eliminate the cold-start dependency.** Agents discover opportunities outside Buffalo Projects. Neither party needs an account for the first interaction.
- **Build persistent execution.** An agent pursues a desired outcome, identifies alternatives, follows up and adapts until it succeeds or exhausts the available options.
- **Support both sides of every transaction.** Employers find workers. Workers find employers. Businesses find customers. Customers find businesses.
- **Make verified outcomes reusable.** Learn which organizations respond, what requirements exist, how long processes take and what leads to successful outcomes, subject to consent and privacy.
- **Make the engine programmable.** External agents and developers can build entirely new experiences on top of these capabilities.

The immediate priority is persistent execution, followed by outcome learning. Without them, we are building a better Craigslist. With them, we are building infrastructure that makes Buffalo increasingly easier to operate in.

What compounds, repeated across every economic domain:

1. More people express what they want.
2. Agents discover and pursue opportunities.
3. Real-world outcomes are verified.
4. Knowledge of the local economy improves.
5. Future agents become more effective.
6. More economic activity occurs.

Do not build six independent agent products. Build shared capabilities that all domains inherit:

- Understand what someone wants.
- Discover relevant people, organizations and opportunities.
- Identify mutual interests.
- Prepare communications, applications and proposals.
- Act with authorization.
- Coordinate between parties.
- Receive responses.
- Follow up and pursue alternatives.
- Verify outcomes.
- Learn from what actually worked.
- Expose every capability to external agents.

Adding a new domain should primarily require new domain knowledge, rules, integrations and evaluations, not an entirely new execution engine.

**The long-term advantage is becoming the infrastructure through which economic activity happens in Western New York, rather than the website where people learn about it.**

Public pages for jobs, events and funding are how people find us. Keep them free, fast and accurate; their layout can change. Build the core actions cleanly so a person's own AI can use them directly, while making everything important work on the web today without an AI.

What lasts is knowing what really happened: who said yes, how long it took, what got in the way. Never collect it with a "share your experience" form or a tracker people have to maintain. When someone is waiting on an application, permit or request, reach them by email, text or their own AI with the next move ready: a drafted nudge, or who to try next. Ask "Did they reply?" because the answer decides that move. It stays private unless they say yes to passing it on. Show who could recognize them before they decide, and date every answer.

## What it is today

- **The open record of Buffalo and Western New York.** Jobs, events, organizations and startup funding, read from public sources every day, and places to sell what you make, each fact linked to where it came from. Free on the site, the API, feeds and data files.
- **A private place for a builder's projects.** What someone is making, kept current from evidence (commits, sites, shops, channels) and shared by link, with the jobs, events and funding they added to it. Makers of every kind count.
- **Both, from a person's own agent.** One [MCP server](mcp.md) reads the record for anyone, and works on a person's projects, teams and handoffs once they sign in.
- **Tuesday nights at 469 Franklin.** Tuesday nights are a check-in, not co-working: what got done, what's next, then feedback.

## Bets

A bet names what we expect, how we will know and the day we decide. An idea nobody is building isn't listed here.

None right now.

## Hard limits

Changing one takes Jacob's explicit yes.

- **Say only what a source said.** Pay appears only when the employer posted it. Nothing inferred about an organization is published. A failed read is not a closure. Funding rules are quoted, and we never say who qualifies.
- **Never invent activity.** No made-up counts, adoption, partners or users.
- **People decide what is shared.** Nothing of theirs is published, sent or joined without their own yes, and they can withdraw or delete it. Showing up, using an agent or being photographed is not a yes. Private sources stay private.
- **Organizations control what they submit.** Employers can opt out, everywhere. No page compares employers' pay. Interest in a partnership is not an agreement.
- **Job applications go to the employer.** We don't receive, rank or forward them. A job seeker can choose to be found by employers, controls who sees them, and can end it any time. A person can keep their own private note of where they applied.
- **Finding things is free.** Jobs, events, funding and places to sell need no account or payment on the site, API, data files or MCP. Jobs data is CC BY 4.0. Nonprofit status is unconfirmed, so never claim it.
- **469 Franklin is independently operated.** We never say we own or run it. Public copy never names or positions against other Buffalo programs.

## Open

These were rules. Now they are questions, open to argue, research and mock up. The code still works the old way, and nothing ships until Jacob picks the actual change.

| Question | How it works today |
| --- | --- |
| Can a builder choose to show their work in public? | Nothing about a builder is public. Sharing is by private link. |
| Do we introduce people who could help each other? | No matching. People find each other on Tuesdays or by invite. |
| Which words do people see? | The [nouns](#nouns) below. |

Also undecided: who pays and for what, and who the first ten builders are.

## Nouns

What the screens say today. Any new word must make sense in two seconds to a Buffalo builder who doesn't code.

- **Builder:** a person with an account who keeps projects.
- **Project:** one thing a person is making. Its **Stage** (Idea, Building, Live, Used, Paid) is computed from evidence, never typed.
- **Team:** a few people running projects together, or speaking for an organization.
- **Organization:** a named body we know through evidence. Its own people can claim and correct its page. A local organization's work email takes its page at once; everyone else is reviewed.
- **Job, Event:** an open role, something happening, each as its source states it.
- **Western New York (WNY):** Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties. Not "Greater Buffalo" or "Buffalo-Niagara", which are smaller places.

Words only code uses are in [architecture](architecture.md#words-in-code).

## Past decisions

They explain why something was built. They don't bind what comes next. A date in a code comment ("docs/product.md, 12/14") points to the log as it stood on December 21, 2026: `git show 37c901e5f:docs/product.md`.
