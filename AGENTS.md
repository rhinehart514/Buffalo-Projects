# Project contract

## Authority

Code, tests, and rendered behavior own implementation truth. `PROJECT_DOCS.md` maps product, strategy, domain,
design, and GTM authority. Read only the owners relevant to the task; do not preload the full doctrine set.

## Commands

| Command | Use |
| --- | --- |
| `pnpm dev:emulator` | Run the web app against local Firebase. |
| `pnpm check:deep` | Run the local quality gate; excludes Playwright. |
| `pnpm test:e2e` | Run Playwright. |
| `pnpm build` | Verify the environment, build, and generate the sitemap. |

Use `package.json` for narrower commands.

## Danger zones

- Never make builder work public without the builder choosing it. Public serialization is explicit; adding a
  field to `Builder` does not make it public.
- Owner operations live under `/api/builder/*`; public-safe reads live under `/api/builders/*`.
  `/api/opportunities` is canonical and `/api/targets` is legacy. Do not add another namespace.
- Ask before changing onboarding or privacy defaults, adding an integration or top-level route family, or
  extracting Firebase I/O from the web app into a shared adapter.
- External and webhook writes must be idempotent on stable provider references.

## Known drift

- `createBuilder` defaults to public while `/api/auth/join` writes private.
- Project schema and service defaults are private while the owner API historically defaulted omitted privacy to
  link visibility.
- Discovery UI is deferred, but settings, APIs, indexing, and MCP substrate remain.
- Dynamic pages return HTTP 200 under Next.js streaming. Verify whether `/b/[handle]` is published through its
  `/b/[handle]/json` twin.

For UI changes, read `DESIGN.md` and `PRIMITIVES.md`, run the emulator with seeded login, and inspect the actual
route before calling the work complete. Never bypass a real lint, type, or test failure.
