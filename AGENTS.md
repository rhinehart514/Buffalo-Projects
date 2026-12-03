# Buffalo Projects

What we build and every decision, dated: [product](docs/product.md). `founder/` (untracked) is research, not decisions.

## Convictions (Jacob's)

- **One test:** does this make Buffalo better for every builder, or does it do work for one? Build for every builder.
- **Trust is the asset.** Publish only what a source said. Owners stay in control. Our agents never generate ideas, hunt leads or consult. Discovery is free.
- **One object, edited where you see it.** Consent and publishing stay explicit steps.
- **Eight nouns.** People see Builder, Organization, Project, Job, Event, Team, Ask, Credit (plus computed Stage). Every other noun stays in code, out of copy, navigation and public docs ([nouns](docs/product.md#nouns)).
- **New noun gate.** A noun enters the UI or the noun table only if a non-technical Buffalo builder gets it in two seconds without a tooltip, and a real workflow is blocked because no existing noun can hold it. A code-only noun also needs a real trust or authority boundary behind it.
- AI is the fallback behind a zod contract per record, never the backbone. No OpenAI dependency.

## Safeguards

Every one of these happened.

1. **Merging to `main` deploys.** Merges, deploys, secrets, production data, outside messages and partner commitments need Jacob's explicit say. Merged is not shipped: confirm the App Hosting rollout and smoke-test the live site ([release](docs/operations.md#release)).
2. **This repo is public.** No secrets, env values, personal emails, home paths, private logs or customer data in commits, fixtures, issues or PR text. Run `pnpm test:pr-privacy` on PR text; nothing runs it for you.
3. **Only what a source said.** Estimated salaries once showed as employer pay for two months. Employers in `apps/web/src/jobs/employerOptOuts.ts` stay out until they consent.
4. **`src/data/*.json` isn't live.** Production reads Cloud Storage (`SNAPSHOT_SOURCE=storage`); check `/api/jobs?limit=1` and its `coverage`. Tests never assert counts from the live corpus: that stopped the daily refresh twice.
5. **Env values come from Secret Manager** (`gcloud secrets versions access`), never a host's env download, which returns placeholders like `[SENSITIVE]`.
6. **Never type or click into Jacob's logged-in apps.** Never press Enter in a messaging app.
7. **The checkout is shared.** Commit with a pathspec (`git commit -- <paths>`) and check `git show --stat HEAD`. Give a local server its own build folder (`NEXT_DIST_DIR=node_modules/.cache/next-<name> pnpm dev:emulator -p <port>`). Restore `tsconfig.json`, `next-env.d.ts` and `apps/web/src/data/job-redirects.json` before committing. Don't run `pnpm verify` and `git push` at once.
8. **Pinned Node only:** `mise exec -- pnpm …`. Never edit a lint baseline to get green; explain unavoidable growth in a commit trailer: `Anti-slop-growth: <rule> +1 -- <why>`.
9. **Gates open when Jacob sets them.** Public profiles (`PUBLIC_PROFILES_OPEN`), `/app` and org claims (`PROFILES_BETA_EMAILS`, `PROFILES_BETA_OPEN`) stay closed until he sets the variable. Never revert a gate to open it.
10. **Look before rebuilding.** Old branch tips and stashes are under `refs/archive/`.
11. **469 Franklin is independently operated.** Never say we own or run it.
12. **Never name the neighbors.** Public copy never names or positions against other Buffalo programs or organizations.

## Done means

- `scripts/check` passes; report its summary. A SKIP is not a pass. `pnpm verify` gates `main`.
- Say which surfaces applied:
  - **[MCP](docs/mcp.md):** a public MCP change needs a protocol test and a production `tools/list` check.
  - **Public data:** `/data/jobs`, `/api/jobs`, the citation kit, sitemap and JSON-LD.
  - **The refresh:** `scripts/refresh-data.sh`, search notifications, digests and the freshness cron share data paths.
  - **Builders and organizations:** `profile/`, `record/`, `/b/[handle]`, `organizations/` and claims, all behind the gates. A new public surface respects `employerOptOuts.ts` and the gates.
  - **Shared contracts:** coordinate edits to `packages/schema`, public MCP composition, navigation, Firebase rules and indexes, and the refresh or build scripts.
  - **Screens:** 390, 1440, 1920 and 2560 wide.
- Owner-data changes cover authorization, withdrawal and deletion.

## Where things live

- Find the owner in [architecture](docs/architecture.md) before creating a file. Nothing fits? Add the row, and any storage rule in `scripts/check-architecture-boundaries.mjs`, in the same change.
- Moving a file under `apps/web/src` means renaming its keys in `.anti-slop-baseline.json` and `apps/web/scripts/ui-drift-baseline.json` in the same change.
- UI rules are in the `design-system` skill. `apps/web/AGENTS.md` is written by `next dev`: read `node_modules/next/dist/docs/` before framework code.
