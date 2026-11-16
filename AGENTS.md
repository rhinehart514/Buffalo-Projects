# Working in this repository

Buffalo Projects helps people in Buffalo and WNY find opportunities (jobs, events, organizations) and make things (profiles, Projects, a weekly Tuesday night). Read in this order:

1. [Operating model](docs/product/operating-model.md): what's decided, what isn't, and the boundaries.
2. [Roadmap](docs/roadmap/README.md): what's live, unmerged, local-only, and next, plus dated performance indicators.
3. [Codebase map](docs/architecture/codebase.md): where behavior lives and how data reaches production.
4. [Release runbook](docs/runbooks/release.md) before merging, deploying or touching the refresh.

## Rules

- Before changing web UI, tokens or primitives, read the [design system guide](apps/web/DESIGN.md).
- Preserve owner-controlled Projects, private WorkEntries, source provenance and independently operated Spaces. Public reads never gain private authority.
- Show only what a source says. Pay appears only when the employer posted it. Nothing inferred about an organization goes public without its say.
- Build complete, tested changes inside the owning module. Coordinate edits to shared schemas, public MCP composition, navigation, Firebase rules and the refresh or build scripts.
- Before creating a file or folder, find its owner in the Domain ownership table of the [codebase map](docs/architecture/codebase.md). If nothing fits, add the row (and any storage-owner rule in `scripts/check-architecture-boundaries.mjs`) in the same change. `lib/`, `services/` and `utils/` hold infrastructure; don't park domain code there.
- Lint debt only goes down. `pnpm lint:workspace` fails when an anti-slop total or the suppression count rises above main. Remove the finding, or explain it with a commit trailer such as `Anti-slop-growth: no-module-mocking +1 -- <why>`.
- No hosted CI. Lefthook checks on commit and push, and `pnpm verify` is the gate for `main`. **Merging to `main` deploys to production.** Report the gate summary, including any SKIP.
- Don't merge, deploy, change secrets, touch production data, send outside messages or make partner commitments without explicit authorization.
- Keep docs and tests with the behavior they describe. Record checks that didn't run and failures you observed. Never invent successful verification.

## What enforces each rule

When the maintainer corrects you, fix the mistake and then make it impossible: change the structure first, then types, then a lint or check whose error names the fix, then a test. Add a row here only once something fails when the rule is broken. A rule that needs judgment stays in Rules above.

`scripts/check` is the fast gate (about ten seconds): the lint ratchets, the architecture boundaries and the script tests. Run it before calling work done. `scripts/check --full` adds `pnpm verify:quick`.

| Rule | Enforced by |
| --- | --- |
| Checks run on the pinned Node version | `scripts/check` stops and names the `mise exec` command |
| Lint debt only goes down | `pnpm lint:anti-slop` and `pnpm lint:workspace` (pre-commit, pre-push) |
| Modules import only what their layer allows | `scripts/check-architecture-boundaries.mjs` through `pnpm lint:workspace` |
| Colors come from tokens, not literals | ESLint `no-restricted-syntax` in `apps/web/eslint.config.mjs` and `pnpm --filter @buffalo/web verify:design-system` |
| No blue gradients | `pnpm --filter @buffalo/web style:lint` |
| Every schema.org Dataset node names its license | `anti-slop/require-dataset-license` in `pnpm lint:anti-slop` |
| No emoji in commit messages | lefthook `commit-msg` |
| PR text free of names, emails and home paths | Nothing runs `scripts/check-pr-privacy.mjs` automatically |

## Things that will mislead you

- **The `src/data/*.json` snapshots in git are not the live data.** Production builds from Cloud Storage (`SNAPSHOT_SOURCE=storage`). Check the live API instead.
- **The daily refresh runs on the maintainer's Mac,** with secrets in `~/.config/buffalo-projects/refresh.env`. `vercel env pull` returns `[SENSITIVE]` placeholders for Vercel's sensitive variables, so never copy env values that way.
- **Strategy notes, research and the product ledger live in the untracked `founder/` folder** (`founder/product-model/PRODUCT_MODEL.md`). They inform work but aren't decisions until they're recorded in the operating model.
- **Old branch tips and stashes are under `refs/archive/`.** Check there before rebuilding something that seems missing.
