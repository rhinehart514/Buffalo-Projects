# Buffalo Projects

## Ambition

The live, verified record of every startup, builder and opportunity in Buffalo and WNY. Open to people, open to any agent, every fact sourced. Infrastructure that used to take an institution, run by agents, so a small region gets what big cities buy. Decisions: [product](docs/product.md).

## Convictions (Jacob's)

- **One test:** does this make Buffalo better for every builder, or does it do work for one? Build for every builder.
- **Worth it to one person on day one.** There is no network yet.
- **Agents are real users.** If a person can read it, an agent can reach it through MCP.
- **Trust is the entire asset.** Only what a source said. Owners stay in control. Builders decide what to make; our agents never generate ideas, hunt leads or consult. Discovery is free.
- **Modality is friction.** One object in many places, edited where you see it. Consent and publishing stay explicit. Run `/modality`.
- **Simple.** Ambitious about what a builder gets, boringly simple about how it works. People see five nouns: Builder, Organization, Project, Job, Event (plus Stage, computed). Every other noun is code's and never reaches copy, navigation or public docs: [nouns](docs/product.md#nouns).
- **New noun gate.** A noun enters the UI or the noun table only if a non-technical Buffalo builder gets it in two seconds without a tooltip, and a real workflow is already blocked because no existing noun can hold it. A code-only noun also needs a real trust or authority boundary behind it.

## Safeguards

Every one of these happened.

1. **Merging to `main` deploys.** When Jacob says ship, merge or push, run `mise exec -- pnpm ship -m "<conventional message>" -- <the paths you changed>` and end the turn. Infer the message and paths from your own edits; never ask for them. It commits only those paths, pushes, opens the PR and turns on auto-merge; CI (`.github/workflows/ci.yml`) gates the merge, and `deploy.yml` rolls out `main` at most once an hour and smoke-tests the live site (`gh workflow run deploy.yml` ships now). Don't run `pnpm verify` locally or wait on the rollout inside the turn. Stop and ask only when CI fails outside your diff, or the change touches secrets, `apphosting.yaml` env, Firebase rules, a gate variable, or anything that emails people outside the team. Production data, outside messages and partner commitments still need his explicit say. Merged is not shipped: a red `deploy.yml` run means it isn't live ([release](docs/operations.md#release)).
2. **This repo is public.** No secrets, env values, personal emails, home paths, private logs or customer data in commits, fixtures, issues or PR text. Run `pnpm test:pr-privacy` on PR text; nothing runs it for you.
3. **Publish only what a source said.** Estimated salaries once showed as employer pay for two months. Employers in `apps/web/src/jobs/employerOptOuts.ts` stay out until they consent.
4. **`src/data/*.json` isn't live.** Production reads Cloud Storage (`SNAPSHOT_SOURCE=storage`). Check `/api/jobs?limit=1` and its `coverage`. Tests never assert counts from the live corpus: that stopped the daily refresh twice.
5. **Secret Manager is the source of env values.** Read them with `gcloud secrets versions access`, never from a host's env download: those return placeholders like `[SENSITIVE]`, which silently broke refresh email for five days.
6. **Never type into Jacob's logged-in apps.** No keystrokes or clicks in his browser tabs. Never press Enter in a messaging app.
7. **The checkout is shared.** Commit with a pathspec (`git commit -- <paths>`) and check `git show --stat HEAD`; `git add -A` has swept in another session's work. Give a local server its own build folder (`NEXT_DIST_DIR=node_modules/.cache/next-<name> pnpm dev:emulator -p <port>`). Restore `tsconfig.json`, `next-env.d.ts` and `apps/web/src/data/job-redirects.json` before committing. Don't run `pnpm verify` and `git push` at once. No extra worktrees.
8. **Pinned Node only.** Use `mise exec -- pnpm …`. Never edit a lint baseline to get green.
9. **Gates open when Jacob sets them.** Org claims (`PROFILES_BETA_EMAILS`, `PROFILES_BETA_OPEN`) stay closed until he sets the variable. Nothing about a builder is public, and there is no gate to open it. Never revert a gate to open it.
10. **Look before rebuilding.** Old branch tips and stashes are under `refs/archive/`.
11. **469 Franklin is independently operated.** Never say we own or run it.
12. **Never name the neighbors.** Public copy never names or positions against other Buffalo programs or organizations. We compete on the product.
13. **Notes aren't decisions.** `founder/` (untracked) is research. A decision exists only once it's in [product](docs/product.md).

## Done means

- `scripts/check` passes. Report the gate summary, SKIPs included. A SKIP is not a pass. CI gates `main`.
- You said which surfaces applied:
  - **People and agents:** anything readable on the site is reachable through [MCP](docs/mcp.md). A public MCP change needs a protocol test and a production `tools/list` check.
  - **Public data:** `/data/jobs`, `/api/jobs`, the citation kit, sitemap and JSON-LD (`lib/publicPages.ts`, `app/sitemap.ts`, `lib/jsonLd.ts`).
  - **The refresh:** `scripts/refresh-data.sh`, search notifications, digests and the freshness cron share data paths.
  - **Builders and organizations:** `profile/`, `record/`, `/b/[handle]`, `organizations/` and claims. Projects stay owner-only; claims check the beta variables.
  - **Opt-outs and gates:** a new public surface respects `employerOptOuts.ts` and the org-claim beta, and shows nothing about a builder.
  - **Shared contracts:** coordinate edits to `packages/schema`, public MCP composition, navigation, Firebase rules and indexes, and the refresh or build scripts.
  - **Screens:** 390, 1440, 1920 and 2560 wide.
- Owner-data changes include authorization, withdrawal and deletion cases. Public protocol changes run a real protocol journey.
- Checks that didn't run and failures you saw are written down. Test counts from another commit aren't evidence.

## Enforced rules

Corrected once? Make it impossible next time: structure, then types, then a check whose error names the fix, then a test. A rule gets a row only once something fails when it's broken.

| Rule                                                                                                         | Enforced by                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pinned Node                                                                                                  | `scripts/check` stops and names the `mise exec` command                                                                                                                                        |
| Lint debt only goes down                                                                                     | `pnpm lint:anti-slop`, `pnpm lint:workspace`. Explain growth in a trailer: `Anti-slop-growth: <rule> +1 -- <why>`                                                                              |
| Modules import only what their layer allows                                                                  | `scripts/check-architecture-boundaries.mjs`                                                                                                                                                    |
| Tailwind classes stay on the design system                                                                   | [outtrue](https://github.com/jakubkrehel/outtrue) via `pnpm --filter @buffalo/web lint:design-system`; debt in `apps/web/scripts/design-system-baseline.json`                                  |
| Every `components/ui` and `components/patterns` file is in `components/INDEX.md`                             | outtrue `index-in-sync`                                                                                                                                                                        |
| Pattern CSS takes lengths from page-frame tokens and no CSS module keeps a `var()` fallback                  | `apps/web/scripts/audit-ui-drift.mjs --check` (`literal frame length`, `var fallback`) in `pnpm --filter @buffalo/web verify:design-system`; debt in `apps/web/scripts/ui-drift-baseline.json` |
| Colors come from tokens                                                                                      | ESLint `no-restricted-syntax`, `pnpm --filter @buffalo/web verify:design-system`                                                                                                               |
| Every schema.org Dataset names its license                                                                   | `anti-slop/require-dataset-license`                                                                                                                                                            |
| Cards rise on `shadow-card`, never a white plane on a 1px line; `:hover` sits inside `@media (hover: hover)` | `apps/web/scripts/audit-ui-drift.mjs --check` (`card on a line`, `hover outside hover media`) in `pnpm --filter @buffalo/web verify:design-system`                                             |
| No emoji in commit messages                                                                                  | lefthook `commit-msg`                                                                                                                                                                          |

## Where things live

- Find the owner in [architecture](docs/architecture.md) before creating a file. Nothing fits? Add the row, and any storage rule in `scripts/check-architecture-boundaries.mjs`, in the same change.
- `apps/web/src` is split by domain. `lib/`, `services/` and `utils/` are infrastructure, not junk drawers.
- Moving a file under `apps/web/src` means renaming its keys in `.anti-slop-baseline.json` and `apps/web/scripts/ui-drift-baseline.json` in the same change.
- AI is the fallback behind a zod contract per record, never the backbone. No OpenAI dependency.
- UI rules are in the `design-system` skill. `apps/web/AGENTS.md` is written by `next dev`: read `node_modules/next/dist/docs/` before framework code.
- Docs describe what exists. A decision goes in [product](docs/product.md) with its date. Plans, status reports and research stay out of the repo.

This product's go-to-market lives in `buffalo-projects.tract`. Leave it alone while coding; change it through the tract MCP.
