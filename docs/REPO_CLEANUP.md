# Repo Cleanup Plan

This cleanup is staged so the monorepo can keep shipping while the repo gets
easier to read.

## Done In This Pass

- Removed generated build/test output from the working tree.
- Moved loose root screenshots into `design/screenshots/local-archive/`.
- Added a screenshot convention in `design/screenshots/README.md`.
- Removed unreferenced generated root images and local Firebase hosting cache
  output.
- Removed stray editor swap output from `docs/`.
- Removed ignored local tool-state folders (`.superpowers/`, `.productos/`,
  `.shape/`, `agents/`) from the workspace.
- Removed ignored local eval config (`config/`) that still carried stale
  pre-monorepo path references.
- Removed ignored local Vercel project state and machine-specific VS Code
  workspace files, while preserving the tracked extension recommendation.
- Updated core contributor docs toward pnpm and the `apps/web` layout.
- Normalized active specs under `docs/specs/` to the monorepo path layout.
- Moved historical goal-state artifacts into `docs/archived/goals/`.
- Added package-level READMEs and a package map so ownership boundaries are
  discoverable without reading source files.
- Added reserved `apps/cli`, `apps/mcp`, and packaged `apps/docs` workspace
  lanes so the monorepo shape matches the OSS strategy before those surfaces
  are implemented.
- Wired the first credential-free CLI command, `@buffalo/cli lint`, through
  `@buffalo/projectmd`, `@buffalo/schema`, and `@buffalo/density` so local
  project linting proves the package boundary.
- Updated root workspace checks so `pnpm typecheck`, `pnpm check`, and
  `pnpm check:deep` include every `@buffalo/*` workspace package, not just the
  web app and `packages/`.
- Cleaned package TypeScript config so shared package checks do not emit
  persistent build metadata.
- Moved root product docs into `docs/product/`, research into `docs/research/`,
  and old tactical plans into `docs/archived/planning/`.
- Removed safe ignored root junk (`.DS_Store`, local design pen artifact) while
  preserving `.env.local`.
- Fixed moved-doc references and verified Markdown relative links across the
  repo.
- Normalized stale npm commands in active contributor, launch, PR, platform,
  and UI planning docs to pnpm workspace commands.
- Removed ignored local eval configuration instead of preserving stale,
  non-repo path checks.
- Removed lingering `ppnpm` command typos from active testing and
  infrastructure specs.
- Added `docs/specs/README.md` and status labels to spec-family READMEs so
  contributors can distinguish current runbooks from reference or deferred
  planning material.
- Moved deferred mobile/PWA specs from `docs/specs/mobile/` to
  `docs/archived/specs/mobile/` and linked them from the active specs index.
- Moved deferred backend platform specs (`06-partner-domain`,
  `09-verifier-agent`, `10-matcher-agent`, `11-federation`) from
  `docs/specs/backend/` to `docs/archived/specs/backend/`, while keeping
  `08-operator-agent` active because current code still cites it.
- Moved the broad testing spec pack from `docs/specs/testing/` to
  `docs/archived/specs/testing/` and replaced it with the current
  contributor-facing `docs/TESTING.md`.
- Moved the local ignored `.env.local` from the repo root to
  `apps/web/.env.local`, matching the current app scripts and setup docs.
- Documented package build output policy: package `dist/` directories are
  generated, ignored, and not committed.
- Removed the stale Firebase static hosting block that still pointed at
  pre-monorepo `dist`; Vercel remains the app host while Firebase config covers
  rules, indexes, storage, and emulators.
- Updated the hardcoded-color audit config to import the app ESLint config from
  `apps/web` and ignore monorepo-scoped token/style paths.
- Normalized active infrastructure/backend specs that still referenced root
  `.env.local`, `.env.example`, or `scripts/` paths.
- Wired real app callers into `@buffalo/projectmd` and `@buffalo/density` so
  those packages are proven by production code paths, not just type checks.
- Replaced stale emulator demo data with a current-shape seed catalog and
  script for 20 cross-discipline builders, projects, work entries, and vouches.
- Added an archive inventory and policy so historical docs are explicitly kept
  as context rather than mistaken for current setup or product requirements.
- Reviewed archived operational docs for credential-like and sensitive setup
  details; added `docs/archived/SECURITY_REVIEW.md` with findings and current
  source-of-truth pointers.
- Confirmed old screenshot references in planning docs are conceptual or
  archived examples, not broken links to root PNG files.
- Removed the ignored local screenshot archive after confirming no docs link to
  those files; kept only `design/screenshots/README.md` as the screenshot
  convention.
- Added `docs/CLEANUP_REVIEW_GUIDE.md` so the large app move, docs moves,
  package extraction, and local-clutter cleanup can be reviewed in a sane order.
- Added a current changeset snapshot to the cleanup review guide so the final
  diff shape is auditable before staging.
- Updated `docs/WEDGE_IMPLEMENTATION_MAP.md` to use monorepo paths for route
  and service ownership.
- Added this cleanup plan so future passes have a single place to continue.

## Current Repo Shape

```text
apps/web/       Next.js product app
apps/docs/      reserved docs app package
apps/cli/       reserved local tooling package
apps/mcp/       reserved AI tool package
packages/       portable schema, project.md, density, core ports, adapters
docs/           source documentation
examples/       copyable project.md examples
seed/           Firebase emulator seed notes
design/         local design references and screenshot archive
```

## Verification

- `pnpm check` passes for the web app and shared packages.
- Generated artifact scan is clean for `.next`, `dist`, `coverage`,
  `test-results`, `playwright-report`, `*.tsbuildinfo`, `*.log`, editor swap
  files, and backup files outside ignored dependency and Git folders.
- Ignored local tool-state folder scan is clean for `.superpowers/`,
  `.productos/`, `.shape/`, and `agents/`.
- Ignored local eval config scan is clean for `config/`.
- Ignored local IDE/deploy state scan is clean for `.vercel/` and ignored
  `.vscode` files.
- Markdown relative-link scan passes across project docs: 127 Markdown files,
  0 broken links.
- Reference scan confirms no stale links still point at `docs/specs/mobile/`;
  only the new archived links remain.
- Backend spec scan confirms only active code-cited backend specs remain in
  `docs/specs/backend/`; deferred backend specs are linked from the active
  backend and archived indexes.
- Testing spec scan confirms active docs now point to `docs/TESTING.md`; the
  broader testing strategy pack is only linked as archived reference material.
- Local env scan confirms ignored local secrets now live under
  `apps/web/.env.local`; the repo root no longer has a loose `.env.local`.
- Config scan confirms no active root configuration points at the old static
  Firebase `dist` hosting target.
- Active setup/spec scan confirms env examples and local secret paths point to
  `apps/web/.env.*`, not root env files. The only remaining root env-template
  mention is inside archived historical CONTRIBUTING, covered by the archive
  policy.
- Package artifact scan confirms no `dist/` or TypeScript build-info files are
  present under `packages/`.
- Package proof checks cover `project.md` export and project triage density:
  focused Vitest tests pass, and web/project package typechecks pass.
- Seed-data checks confirm `seed/projects.json` has 20 projects across the
  intended non-CS-first categories, and `apps/web/scripts/seed-emulator.mjs`
  parses successfully.
- Screenshot reference scan confirms no active docs link to removed root PNG
  files; remaining screenshot mentions are guidance, conceptual evidence, or
  archived examples.
- Screenshot archive scan confirms `design/screenshots/` contains only the
  convention README.
- Archived security scan found no live credential values in reviewed docs; the
  remaining credential-like strings are placeholders, examples, or environment
  variable names.
- Active docs/config scan has no remaining `ppnpm` typos.
- Root loose files are now project docs/config only; local app secrets live in
  `apps/web/.env.local`.

## Next Cleanup Passes

1. Add an exported Firebase emulator snapshot if startup speed becomes a
   contributor onboarding bottleneck.
2. Stage the cleanup in review-friendly sections if this branch is ready to
   commit.
