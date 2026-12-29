# Buffalo Projects

Build it in Buffalo: a builder's projects, private to them, next to the jobs, events, organizations and funding open in Buffalo and WNY. Open to people and to any agent, every fact sourced. What it is, what we are trying and the hard limits are in [product](docs/product.md); who owns which code in [architecture](docs/architecture.md); running things in [operations](docs/operations.md).

## What we are building

Build Buffalo Projects as active regional infrastructure for both sides of economic activity.

Jobs, events, funding, commerce, space and projects are not separate products. They are different manifestations of people and organizations attempting to accomplish something.

Assume capable AI agents are abundant in 2027. Buffalo Projects must give those agents the regional knowledge, relationships, permissions and execution capabilities they cannot obtain independently.

Support both people seeking opportunities and organizations seeking people. Agents should actively work toward outcomes rather than merely presenting information.

Make economic activity happen; do not build a marketplace that waits for two registered parties. Discover opportunities outside Buffalo Projects. Pursue an outcome persistently: identify alternatives, follow up and adapt until it succeeds or the options run out. Then learn from verified outcomes, subject to consent and privacy.

Preserve external agent interoperability. Build shared primitives that make every subsequent capability disproportionately easier to implement.

Do not require both parties to join Buffalo Projects before delivering value. Work with existing websites, email, applications and organizational workflows.

Measure success through verified real-world outcomes, not searches, listings, conversations or agent activity.

## Pick the work path

Start with the user's requested result. Use only the relevant row. Keep routine fixes local.

| Task | Start here | Finish with |
| --- | --- | --- |
| Explore a product question | [Vision](docs/agents/VISION.md) and [possibilities](docs/agents/POSSIBILITIES.md) | Distinct workflows, the unknown that separates them and a way to test it. Leave the choice open during exploration. |
| Build or redesign a workflow | [Principles](docs/agents/PRINCIPLES.md) and the relevant [capabilities](docs/agents/CAPABILITIES.md) | A working path for one person and proof of what another workflow can reuse. |
| Fix a defect | Reproduce it, then find the owner in [architecture](docs/architecture.md). Check [prior failures](docs/agents/LEARNINGS.md) if relevant. | A regression test at the narrowest boundary that owns the rule. |
| Review a change | The diff, the rules of the domain it touches in [architecture](docs/architecture.md#domain-rules) and [prior failures](docs/agents/LEARNINGS.md) | Each finding with the input that breaks it. |
| Change these instructions, a guide or a skill | [Evaluations](docs/agents/EVALS.md) | Evidence that agents behave better with the change. |

Trace one real example through the current code before proposing a replacement. If you find a larger opportunity outside the task, explain what it enables in one sentence and continue the requested work. When a finding changes the decision, show the evidence. Skip the process recap.

## Convictions (Jacob's)

- **The mission isn't a bet.** Help more people in Buffalo build things, and help them get further. What we are trying now is a bet and can fail; never write one into the [mission or vision](docs/product.md#mission-and-vision).
- **Build for every builder,** not work done for one. Worth it to one person on day one; there is no network yet.
- **Agents are real users.** Anything a person can read on the site, a signed-in agent can reach through [MCP](docs/mcp.md).
- **Trust is the whole asset.** Publish only what a source said. Owners stay in control. Our agents find what's open to a person, do the legwork, and act only after their yes. They never invent facts. Discovery is free.
- **Modality is friction.** One object in many places, edited where you see it. Consent and publishing stay explicit.
- **Simple.** Few words, plain ones. A new noun reaches the UI only if a Buffalo builder who doesn't code gets it in two seconds: [today's nouns](docs/product.md#nouns).
- **Old decisions are background.** They say why something exists, not what comes next. Don't shrink an idea to fit one. What Jacob asks for now wins over any bet written down: answer it on its own terms, and don't rank, limit or argue against it by that bet. Only the [hard limits](docs/product.md#hard-limits) and the safeguards below hold.

## Safeguards

Every one of these happened.

1. **Merging to `main` deploys right away** (`deploy.yml`, about ten minutes). To ship, run `mise exec -- pnpm ship -m "<type(scope): the one change people notice, 72 characters at most>" -m "<what was wrong, what changed, what you tested>" -- <the paths you changed>` (without `mise`, plain `pnpm ship`) and end the turn; it commits only those paths, stops if an open PR or a newer commit on `main` changes the same files, scans the PR text, opens the PR and turns on auto-merge. Ask first only when CI fails outside your diff, or the change touches secrets, `apphosting.yaml` env, Firebase rules, a gate variable, production data, partner commitments or email to people outside the team. "Can we merge this?" asks you to get it merged: when conflicts are what's in the way, merge `main` into its branch keeping both changes, push, and say what you kept. A red `deploy.yml` run means it isn't live.
2. **This repo is public.** No secrets, env values, personal emails, home paths, private logs or customer data in commits, fixtures, issues or PR text.
3. **Only what a source said.** Estimated salaries once showed as employer pay for two months. Employers in `apps/web/src/jobs/employerOptOuts.ts` stay out until they consent.
4. **`src/data/*.json` isn't live.** Production reads Cloud Storage; check `/api/jobs?limit=1` and its `coverage`. Unit tests read the fixed sample in `apps/web/src/test/snapshots`, never the live corpus: counting it failed the daily refresh five times. `pnpm lint:workspace` fails a test that reads `src/data`.
5. **Secret Manager is the source of env values** (`gcloud secrets versions access`). A host's env download returns placeholders like `[SENSITIVE]`, which broke refresh email for five days.
6. **Never type into Jacob's logged-in apps.** No keystrokes or clicks in his browser tabs; never press Enter in a messaging app.
7. **The checkout is shared.** Stage and commit by path, never `git add -A`. Give a local server its own build folder (`NEXT_DIST_DIR=node_modules/.cache/next-<name> pnpm dev:emulator -p <port>`). Don't make full clones: a throwaway copy is `git worktree add`, and you stop its servers and remove it when done (about 50 forgotten clones filled the disk on 12/13). Old branch tips and stashes are under `refs/archive/`.
8. **Never edit a lint baseline to get green.**
9. **Gates open when Jacob sets them.** Never flip or revert a gate variable. What [product](docs/product.md#open) lists as open can be argued and mocked up, but the code stays as it is until Jacob picks the change: today nothing about a builder is public.
10. **469 Franklin is independently operated.** Never say we own or run it. Public copy never names or positions against other Buffalo programs.
11. **Notes aren't decisions.** `founder/` (untracked) is research; a direction exists once it's in [product](docs/product.md).

## Done means

- `mise exec -- pnpm check` passes (CI gates `main` on it). It runs lint, typecheck and script tests but no unit tests: also run the tests beside what you changed (`mise exec -- pnpm --filter @buffalo/web exec vitest run <paths>`), or `pnpm verify:quick` for all of them. Say what didn't run. For types alone, run `pnpm --filter @buffalo/web typecheck`, not `tsc`: a bare `tsc` is the older compiler Next and ESLint still need, and takes about ten times as long.
- You named which of these your change touched and checked it: MCP parity for anything readable (a public MCP change needs a protocol test and a production `tools/list` check); public data (`/data/jobs`, `/api/jobs`, sitemap, JSON-LD); the daily refresh; builders, organizations and claims; opt-outs; shared contracts (`packages/schema`, MCP composition, navigation, Firebase rules, refresh and build scripts); screens at 390, 1440, 1920 and 2560 wide.
- Owner-data changes cover authorization, withdrawal and deletion.

## Where things live

- Find the owner in [architecture](docs/architecture.md) before creating a file; nothing fits, add the row in the same change.
- Agents do the work. Code checks every fact, permission and send.
- UI rules: the `design-system` skill and [DESIGN.md](DESIGN.md). Framework code: read `node_modules/next/dist/docs/` first.
- Corrected twice? Make it a check whose error names the fix, not another line here.
- Docs describe what exists. Plans, status reports and research stay out of the repo.
- Go-to-market lives in `buffalo-projects.tract`; change it only through the tract MCP.
