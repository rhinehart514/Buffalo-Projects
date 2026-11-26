# Buffalo Projects

Okay. Here's what we're actually building.

**The live, verified record of every startup, builder and opportunity in Buffalo and WNY. Open to people. Open to any agent.**

Companies, builders, projects, organizations, resources, opportunities. One record. Always current. Every single fact has a source.

## What this is (and what it is NOT)

This is startup infrastructure for a whole region.

It is not a job board. It is not an events calendar. It is not "a community." I need you to get this one. Jobs, events, profiles, the board and Tuesday nights are ways in. They are not the product. If you catch yourself polishing one of them for its own sake, stop. You're working on the wrong thing.

The product is the ground everyone builds on.

## Why now

Knowing who's building what, who's hiring, what's real and what's quietly dead used to take a big org, a budget and a full staff. Small regions just didn't get that.

Agents changed that. They find, connect, verify and keep it fresh. Agents run the infrastructure. They're not the product.

So Buffalo gets infrastructure that used to be a big-city luxury. That's the whole bet.

## What I actually believe

- Builders bring their own ambition, their own agents, their own systems. Our job is to make the ground better for all of them. That's it.
- There's no network yet. So every feature has to be worth it to ONE person on day one. "It'll be great once we have users" is not a feature. It's a cope.
- Agents are real users. If a person can read it on the site, an agent can reach it through MCP. No exceptions.
- Trust is the entire asset. One made-up fact and we've spent it.
- Builders means makers of every kind: a song, a chair or a mural counts as much as a repo. Lead with what's being made now and its next step, in words a potter and a coder both read.

## Where this goes

This is the direction in the [operating model](docs/product/operating-model.md). It is NOT live. Build toward it. Never claim it.

1. **A living economic graph** of every company, project, organization, capability, resource and opportunity in WNY.
2. **Agents run the infrastructure.** Stuff that took an institution runs on its own.
3. **Region-wide intelligence.** What's emerging, missing, failing and growing, seen early, from evidence.
4. **Coordination that actually closes.** Demand, talent, capital, assets and supply find each other and end in a real hire, deal or sale. Not "connections." Transactions.
5. **Agent-native access to all of it.** No forms. Ever.
6. **It compounds.** Every participant and every transaction makes it better for the next one.

Still open: the first transaction we enable end to end, which institutions pay for derived intelligence, how complete the company register has to be, and the legal entity (nonprofit or fiscal sponsor is unconfirmed, so confirm it before relying on any nonprofit-only license).

## The one test

**Does this make Buffalo better for every builder, or does it do work for one?**

Build for every builder. Every time.

## Non-negotiables

I will die on these hills.

1. **Only what a source said.** Pay shows up only when the employer posted it. Nothing we infer about an organization goes public without its say. No made-up activity or adoption numbers. None. State figures (5 counties) and our posting counts (8 counties) are never combined, and growth is reported as coverage or like-for-like sources, never as a raw count read as hiring.
2. **Owners stay in control.** Projects stay owner-controlled. WorkEntries stay private. Every fact keeps its source. Spaces stay independently run. A public read never gets private authority.
3. **Builders decide.** What to make, who to serve, what to go after. We never pick for them. Our agents don't generate ideas, hunt leads or consult. We're the ground, not the coach.
4. **Discovery is free.** No account. No paywall. Jobs, events, MCP. Free. If money comes, it's institutions paying for derived data. Job descriptions are never resold or republished in bulk.

## From Jacob

We're infrastructure. We don't help one person build. We make the ground better for everyone who does.

Please, no Buffalo-only tricks. Don't orbit Tuesday nights. Don't invent nouns to make things feel coherent. I can tell, and so can everyone else.

Be ambitious about what a builder gets. Be ruthlessly, almost boringly simple about how it works.

Everything below is how to move through this repo without blowing something up. Read these first. Seriously.

- [Operating model](docs/product/operating-model.md): what's decided.
- [Codebase map](docs/architecture/codebase.md): where behavior lives.
- [Release runbook](docs/runbooks/release.md): before you merge, deploy or touch the refresh.

## Modality is friction

Every screen, modal, form and handoff between what someone wants and actually getting it is a tax. We chose to charge it. That's on us.

Treat every one as a bug until it proves it isn't.

- **One object, many places.** A project on a profile IS the project. Not a copy someone has to keep in sync. Sync is a bug factory.
- **Edit where you see it.** Owners change things in place, as a private draft, and publish on purpose. Visitors never see the controls.
- **Agents skip the UI.** If an agent can do it through MCP, the builder never has to open the site. The site is one view of the infrastructure. It's not a toll booth.
- **Keep the boundaries that protect people.** Consent, publishing, permissions, anything irreversible: those stay explicit. Less friction never means less say.

Flow needs a second screen and you can't explain why? Run `/modality`.

## Words

- **Builder**: a person with a profile at `/b/[handle]`. **Organization**: a named body we know through evidence.
- **Project**: one thing a person is making. **Stage** (Idea, Building, Live, Used, Paid) is read, never written.
- **Grid**: the projects a builder brings in, the checks run on them, and what the owner chose to let out.
- **Record**: a public page about one person or one organization. **Statement**: evidence kept true, with who stands behind it and when it was last checked.
- **Team**: up to twenty people who see each other's shared projects.
- **Call**: something in Buffalo a project or person could go to: an open role, an event, or a Door.
- **WNY**: Erie, Niagara, Chautauqua, Cattaraugus, Allegany, Wyoming, Genesee and Orleans counties.

Jobs terms: [GLOSSARY.md](GLOSSARY.md). Each domain's words: its `CONTEXT.md`, indexed by [CONTEXT-MAP.md](CONTEXT-MAP.md).

Use these words. Do not coin new ones. A new noun is a tax on every reader, forever.

## The ways to hurt yourself

Every single one of these already happened. Don't be the sequel.

1. **Publishing something a source didn't say.** 10/14: estimated salaries had been showing as employer pay. For two months. (#179, #180). An employer on `apps/web/src/jobs/employerOptOuts.ts` stays there until it consents to come back.
2. **Typing into the maintainer's logged-in apps.** 10/14: a keystroke crawl posted a search string to Slack under his name. Yeah. No keystrokes or clicks into his browser tabs. Never press Enter in a messaging app.
3. **Trusting the data in git.** The `src/data/*.json` snapshots are not live. Production builds from Cloud Storage (`SNAPSHOT_SOURCE=storage`). Check `/api/jobs?limit=1` and its `coverage` field. Reproduce build problems with live data in a clean `git archive` copy. Tests never assert counts from the live corpus: data-dependent tests stopped the daily refresh from 8/22 and again on 10/24.
4. **Copying env values from Vercel.** `vercel env pull` hands you the literal string `[SENSITIVE]` for sensitive variables. Not the value. The word. That silently broke every refresh email for five days. The daily refresh runs on the maintainer's Mac, with secrets in `~/.config/buffalo-projects/refresh.env`.
5. **Assuming a merge deployed.** Production kept serving an old build while new ones failed silently (10/20). It returned 500s from code that passed locally (11/18). Merged is not shipped. Confirm the deployment reaches READY and smoke-test the live site. The other build traps are under Gotchas in the [release runbook](docs/runbooks/release.md).
6. **Sharing a checkout carelessly.** Other sessions work here at the same time. Commit with a pathspec (`git commit -- <paths>`) and check `git show --stat HEAD`; `git add -A` has swept in another session's files. Give your local server its own build folder (`NEXT_DIST_DIR=node_modules/.cache/next-<name> pnpm dev:emulator -p <port>`), because a second `next build` wipes a shared `.next`. That server rewrites `tsconfig.json` and `next-env.d.ts`, and a local build rewrites `apps/web/src/data/job-redirects.json`: restore them before you commit. Don't run `pnpm verify` and `git push` in the same checkout at once.
7. **Running on the wrong Node.** Anything but the pinned version fails tests for no real reason. Use `mise exec -- pnpm …`. And never, ever edit the anti-slop baseline to get green. That's not fixing it. That's hiding it.
8. **Opening what's closed.** Public profiles are gated on `PUBLIC_PROFILES_OPEN`. `/app` and org claims are behind the beta gate (`PROFILES_BETA_EMAILS` admits one person, `PROFILES_BETA_OPEN` opens it). They open when Jacob says so, by setting the variable. Not by reverting the gate.
9. **Rebuilding what exists.** Old branch tips and stashes are under `refs/archive/`. Look there first. Work in the checkout you were started in. No extra worktrees.
10. **Treating notes as decisions.** Strategy, research and the product ledger live in the untracked `founder/` folder (`founder/product-model/PRODUCT_MODEL.md`). They inform the work. They are not decisions until they're in the operating model.
11. **Saying who runs 469 Franklin.** 9/23: public copy said we own and operate it. We don't. It's independently operated, and the relationship behind it stays out of copy, commits and repo files.
12. **Making this repo public.** Its history holds private material that can't be scrubbed (GitHub keeps `refs/pull/*`). Publishing means a fresh single-commit history in a new repo. Never flip visibility or mirror-push.
13. **Naming the neighbors.** Public copy never names or positions against 43North, TechBuffalo or BootSector. We compete on the product.

## Hit every surface

Works on the page you tested? Cool. It's probably broken somewhere else. Half-shipped is just a bug with extra steps.

Before you call it done, say which of these applied:

- **People and agents.** Anything a person can read on the site, an agent should reach through MCP: `/api/jobs/mcp`, `/api/events/mcp`, the org-key `/api/mcp`, `apps/mcp` and `apps/cli`. A public MCP change needs a protocol test and a production tool-list check. "Is anyone using the MCP" is answered by `pnpm --filter @buffalo/web mcp:usage`, never raw request counts (mostly our own Codex handshakes).
- **Public data.** `/data/jobs`, `/api/jobs`, the citation kit, the sitemap and JSON-LD (`lib/publicPages.ts`, `app/sitemap.ts`, `lib/jsonLd.ts`).
- **The refresh.** `scripts/refresh-data.sh`, search notifications, alert digests and the freshness cron all run the same data paths.
- **Builders and organizations.** `profile/`, `record/`, `/b/[handle]`, `organizations/` and its claim flow, all behind the public gate.
- **Opt-outs and gates.** A new public surface respects `employerOptOuts.ts` and the profile gates.
- **Shared contracts.** Coordinate edits to `packages/schema`, public MCP composition, navigation, Firebase rules and indexes, and the refresh or build scripts.
- **Screens.** 390, 1440, 1920 and 2560 wide. Yes, all four.

## Running it

- `corepack enable`, `pnpm install --frozen-lockfile`, `pnpm dev`. Copy `apps/web/.env.example` to `.env.local`.
- Real flows need the emulators (Java 21): `pnpm emulators`, `pnpm seed:emulator`, `pnpm dev:emulator`.

## Verifying

`scripts/check` is the fast gate. About ten seconds: lint ratchets, architecture boundaries, script tests. Run it before you call anything done. It's ten seconds. You have ten seconds.

`scripts/check --full` adds `pnpm verify:quick`. `pnpm verify` is the gate for `main`. It needs Java 21 and Playwright Chromium and reports SKIP without them. Report the gate summary, SKIPs included. A SKIP is not a pass.

- Ship complete, tested changes inside the module that owns them.
- Lint debt only goes down. `pnpm lint:workspace` fails when an anti-slop total or the suppression count rises above main. Remove the finding, or explain it in a commit trailer like `Anti-slop-growth: no-module-mocking +1 -- <why>`.
- Docs and tests live with the behavior they describe. Write down checks that didn't run and failures you saw. Never claim a pass you didn't see. I will find out.

Got corrected by the maintainer? Fix it, then make it impossible to happen again. Structure first, then types, then a lint or check whose error names the fix, then a test.

A rule gets a row here only once something actually fails when it's broken. Rules nobody enforces are vibes.

| Rule                                                                                                                                  | Enforced by                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Checks run on the pinned Node version                                                                                                 | `scripts/check` stops and names the `mise exec` command                                                                                                                                                           |
| Lint debt only goes down                                                                                                              | `pnpm lint:anti-slop` and `pnpm lint:workspace` (pre-commit, pre-push)                                                                                                                                            |
| Modules import only what their layer allows                                                                                           | `scripts/check-architecture-boundaries.mjs` through `pnpm lint:workspace`                                                                                                                                         |
| Tailwind classes stay on the design system: no raw values, no rebuilt primitives, no restyled primitives, no template-literal classes | [outtrue](https://github.com/jakubkrehel/outtrue) through `pnpm --filter @buffalo/web lint:design-system` (`scripts/check`, pre-commit); existing debt per file in `apps/web/scripts/design-system-baseline.json` |
| Every file in `components/ui` and `components/patterns` has a line in `apps/web/src/components/INDEX.md` | outtrue `index-in-sync` through `pnpm --filter @buffalo/web lint:design-system` |
| Colors come from tokens, not literals                                                                                                 | ESLint `no-restricted-syntax` in `apps/web/eslint.config.mjs` and `pnpm --filter @buffalo/web verify:design-system`                                                                                               |
| Every schema.org Dataset node names its license                                                                                       | `anti-slop/require-dataset-license` in `pnpm lint:anti-slop`                                                                                                                                                      |
| No emoji in commit messages                                                                                                           | lefthook `commit-msg`                                                                                                                                                                                             |
| PR text free of names, emails and home paths                                                                                          | Nothing runs `scripts/check-pr-privacy.mjs` automatically                                                                                                                                                         |

## Releasing

No hosted CI. Lefthook runs checks on commit and push.

**Merging to `main` deploys to production.** Read that again. Act like it.

Merging, deploying, changing secrets, touching production data, sending outside messages and making partner commitments all need explicit authorization. Nothing gets announced, and no patch note mentions unreleased work, until Jacob says so. Patch notes are dated sections of 3 to 8 word bullets from user-visible commits, then "By the numbers" pulled live from the Jobs API.

## Where things live

Before you create a file or folder, find its owner in the Domain ownership table of the [codebase map](docs/architecture/codebase.md). Nothing fits? Add the row (and any storage-owner rule in `scripts/check-architecture-boundaries.mjs`) in the same change.

`lib/`, `services/` and `utils/` are infrastructure. Domain code goes in its domain. They are not junk drawers.

`apps/web/src` is split by domain. `apps/mcp` and `apps/cli` are the builder tools. `packages/schema` is the shared contract. Moving a file under `apps/web/src` means renaming its path keys in `.anti-slop-baseline.json` and `apps/web/scripts/ui-drift-baseline.json` in the same change. A move is not new debt.

AI reads are the fallback behind a zod contract per record, never the backbone, and there is no OpenAI dependency. The evidence is in `docs/typed-ingestion/`.

## Design

Read the `design-system` skill (`.claude/skills/design-system/SKILL.md`) before building any UI. Read the [component index](apps/web/src/components/INDEX.md) before deciding a component doesn't exist.

Primitives live in `apps/web/src/components/ui`, patterns in `apps/web/src/components/patterns`, composites in their domain. Values live in the token sources (`apps/web/src/tokens/source`), mirrored in [DESIGN.md](DESIGN.md); the [design system guide](apps/web/DESIGN.md) holds token tiers and the parity tools.

- `ui` and `patterns` never import a domain. A composite moves down once a second domain needs it.
- `className` on a primitive places it. A new look is a variant in the component's file.
- No colour literals and no arbitrary lengths. Use a role from `roles.tokens.json`.
- A new primitive or pattern gets its index line in the same change; `pnpm lint:design-system` fails without it.

**A redesign is underway in [pen.dev](https://pen.dev).** The design system lives in `output/design-system/buffalo-design-system.pen` (Foundations, Controls, Overlays and feedback; reusable Button, Field, SegmentedControl, ChoiceCard, Badge, Tag). It is the reference for new and reworked screens. Ship it through the tokens and primitives above, never around them. `.pen` files are encrypted: read and edit them only through the pencil MCP, never `Read` or `grep`. Everything else under `output/` is exploration or archive, not a decision.
