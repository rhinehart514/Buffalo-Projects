# Working in this repository

Buffalo Projects helps people in Buffalo and WNY find opportunities (jobs, events, organizations) and make things (profiles, Projects, a weekly Tuesday night). Read in this order:

1. [Operating model](docs/product/operating-model.md): what's decided, what isn't, and the boundaries.
2. [Roadmap](docs/roadmap/README.md): what's live, unmerged, local-only, and next, plus dated performance indicators.
3. [Codebase map](docs/architecture/codebase.md): where behavior lives and how data reaches production.
4. [Release runbook](docs/runbooks/release.md) before merging, deploying or touching the refresh.

## Rules

- Preserve owner-controlled Projects, private WorkEntries, source provenance and independently operated Spaces. Public reads never gain private authority.
- Show only what a source says. Pay appears only when the employer posted it. Nothing inferred about an organization goes public without its say.
- Build complete, tested changes inside the owning module. Coordinate edits to shared schemas, public MCP composition, navigation, Firebase rules and the refresh or build scripts.
- No hosted CI. Lefthook checks on commit and push, and `pnpm verify` is the gate for `main`. **Merging to `main` deploys to production.** Report the gate summary, including any SKIP.
- Don't merge, deploy, change secrets, touch production data, send outside messages or make partner commitments without explicit authorization.
- Keep docs and tests with the behavior they describe. Record checks that didn't run and failures you observed. Never invent successful verification.

## Things that will mislead you

- **The `src/data/*.json` snapshots in git are not the live data.** Production builds from Cloud Storage (`SNAPSHOT_SOURCE=storage`). Check the live API instead.
- **The daily refresh runs on the maintainer's Mac,** with secrets in `~/.config/buffalo-projects/refresh.env`. `vercel env pull` returns `[SENSITIVE]` placeholders for Vercel's sensitive variables, so never copy env values that way.
- **Strategy notes, research and the product ledger live in the untracked `founder/` folder** (`founder/product-model/PRODUCT_MODEL.md`). They inform work but aren't decisions until they're recorded in the operating model.
- **Old branch tips and stashes are under `refs/archive/`.** Check there before rebuilding something that seems missing.
