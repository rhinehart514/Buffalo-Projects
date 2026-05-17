# Cleanup Review Guide

This guide explains how to review the OSS-first monorepo cleanup without getting
lost in the large path move.

## Review Order

1. **Workspace shape**
   - Root workspace files: `package.json`, `pnpm-workspace.yaml`, `turbo.json`,
     `tsconfig.base.json`, `.gitignore`, `.firebaserc`, `firebase.json`,
     `lefthook.yml`, `vercel.json`
   - App move: old root `app/`, `src/`, `tests/`, `public/`, and config files
     now live under `apps/web/`
   - Shared packages: `packages/`

2. **Contributor docs**
   - `README.md`
   - `CONTRIBUTING.md`
   - `docs/DEVELOPMENT_GUIDE.md`
   - `docs/TESTING.md`
   - `docs/README.md`
   - `packages/README.md`
   - `seed/README.md`

3. **Documentation organization**
   - Product docs moved to `docs/product/`
   - Research moved to `docs/research/`
   - Historical plans moved to `docs/archived/`
   - Deferred spec families moved under `docs/archived/specs/`

4. **Portable package proof**
   - `packages/schema`
   - `packages/projectmd`
   - `packages/density`
   - App callers in `apps/web/src/lib/proofExport.ts` and
     `apps/web/app/(authenticated)/app/projects/projects-proof-triage.ts`

5. **Local-only clutter cleanup**
   - Generated build/test output removed
   - Root screenshots and generated images removed
   - Local secrets moved from root to `apps/web/.env.local`
   - Screenshot convention kept at `design/screenshots/README.md`

## Suggested Review Commands

```bash
git status --short --untracked-files=all
git diff --stat
pnpm check
```

For path-move review, compare old and new locations directly:

```bash
git diff -- app apps/web/app
git diff -- src apps/web/src
git diff -- tests apps/web/tests
```

## Verification Already Used

- `pnpm check`
- Markdown relative-link scan
- Generated artifact scan for `.next`, `dist`, `coverage`, `test-results`,
  `playwright-report`, `*.tsbuildinfo`, and `*.log`
- Seed data validation for exactly 20 cross-discipline projects
- Seed script syntax check
- Archived-doc credential-pattern scan
- Screenshot reference scan

## Known Intentional Noise

The large number of root deletions is expected. They represent the app moving
from root-level Next.js layout into `apps/web/`, not product surface removal.

The old `package-lock.json` deletion is intentional because the workspace now
uses pnpm.

## Current Changeset Snapshot

Latest review snapshot:

- Total changed/untracked entries: 1504
- Old root app paths removed: 662 deletions
- New `apps/web` paths: 678 untracked entries
- Shared package additions: 27 untracked entries
- Docs organization and cleanup notes: active docs edits plus archived/doc moves
- Root workspace/config: pnpm, Turborepo, Firebase, Vercel, GitHub workflow,
  and ignore-file updates
- Local clutter cleanup: screenshot archives, generated images, editor swap
  output, Firebase hosting cache, ignored eval config, local tool state, and
  local deploy/IDE state removed
