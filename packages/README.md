# Buffalo Packages

The packages directory is the portable part of Buffalo. Code here should stay
plain TypeScript and avoid importing from `apps/web`.

## Package Map

| Package | Purpose | Status |
| --- | --- | --- |
| `@buffalo/schema` | Zod schemas and exported TypeScript types for project, profile, and vouch data. | Public foundation |
| `@buffalo/projectmd` | Serializes Buffalo projects into the durable `project.md` artifact. | Public foundation |
| `@buffalo/density` | Scores project-page completeness as a pure function. | Public foundation |
| `@buffalo/core` | Repository and service ports shared by app adapters. | Internal |
| `@buffalo/firebase` | Firebase adapter boundary for the core ports. | Internal stub |
| `@buffalo/ui` | Future shared UI package. Current UI still lives in `apps/web/src/components`. | Reserved |
| `@buffalo/config` | Future shared config package. | Reserved |

## Proven App Callers

- `apps/web/src/lib/proofExport.ts` uses `@buffalo/projectmd` for `project.md`
  filename and Markdown generation.
- `apps/web/app/(authenticated)/app/projects/projects-proof-triage.ts` uses
  `@buffalo/density` to attach the shared density report to project triage.

## Rules

- Packages can import other packages through `@buffalo/*`.
- Packages must not import from `apps/web`, `@/`, Next.js route handlers, or React app code.
- Firebase, Next.js, and browser-specific code belongs in adapters or the web app unless a package explicitly owns that runtime.
- Prefer small pure functions here before creating a broader abstraction.

## Commands

```bash
pnpm -r --filter './packages/*' typecheck
pnpm -r --filter './packages/*' build
```

The root `pnpm check` command typechecks all packages after checking the web
app.

## Build Output Policy

Package `dist/` directories are generated artifacts. They should stay ignored
and uncommitted in this repo. Public packages can publish from generated `dist/`
output during a release, but the source of truth remains `src/`, `package.json`,
and `tsconfig.json`.

Use `pnpm -r --filter './packages/*' build` when you need local package output,
then remove generated artifacts before finishing cleanup work.
