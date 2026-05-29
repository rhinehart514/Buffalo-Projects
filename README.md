# Buffalo Projects

Buffalo Projects shows work velocity for college builders in Buffalo:
what they built, what changed, where it came from, and who can validate
it. Builders can start with one project, then connect GitHub, links,
resumes/docs, MCP/CLI, and vouches over time.

Hosted at [buffaloprojects.com](https://buffaloprojects.com). Open source.

## The day-one session

1. Land on `/`. Understand the work velocity promise above the fold.
2. Start at `/join`. No GitHub required.
3. Paste one project, create the account, then land in `/app` with the
   first work object ready to finish.
4. Optional: `/app/settings` → connect GitHub. Commits and releases feed
   the work log automatically.
5. Hit **Publish** on `/app/[projectId]`. `/b/[handle]/[project]` can go
   live.
6. Send the Buffalo Projects link. A past collaborator vouches via
   `/vouch/[token]`.

If those six steps don't work, nothing else matters.

## Sitemap

```
Public
  /                            landing
  /b/[handle]                  builder work velocity record
  /b/[handle]/[project]        single-project drill-down
  /b/[handle]/json             machine-readable export
  /b/[handle]/edit             owner-only inline editor
  /agents                      agent-facing overview
  /developers                  developer-facing overview
  /programs                    deferred/noindexed programs placeholder
  /programs/[id]               deferred/noindexed program detail
  /invite/[token]              project collaboration invite
  /vouch/[token]               vouch redemption

Builder (authenticated)
  /app                         home
  /app/[projectId]             project workspace
  /app/projects/new            add project
  /app/programs/new            deferred/redirected
  /app/discover                deferred/redirected
  /app/settings                identity, GitHub, privacy, discovery

Admin              /admin
Auth               /signin /signup /join /linkedin-complete
CLI device auth    /cli/login
```

## Local dev

```
pnpm install
cp apps/web/.env.example apps/web/.env.local
pnpm dev
```

Required env: `NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_*`,
`GITHUB_CLIENT_*`, `GITHUB_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_*`,
`RESEND_API_KEY`, `ANTHROPIC_API_KEY`.

Emulators: `pnpm emulators` (Firestore / Auth / Storage).
`pnpm seed:emulator` is local test-fixture data only; do not seed the
public launch.

## Commands

```
pnpm dev          dev server
pnpm build        verify env, then build
pnpm typecheck    @buffalo/* across the monorepo
pnpm lint         apps/web, --max-warnings=0
pnpm test         Vitest unit + integration
pnpm test:e2e     Playwright, all configured browsers
pnpm test:e2e:chromium
                  Playwright, Chromium only
pnpm check:deep   full gate (typecheck + lint + knip + cycles + depcheck + test)
```

Fresh machine E2E setup:

```
pnpm --filter @buffalo/web exec playwright install --with-deps
```

## Stack

Next.js 15 (App Router) · React 18 · TypeScript · Tailwind · Firebase
(Auth / Firestore / Storage) · Anthropic ·
Resend · Upstash Redis · Vercel · Vitest + Playwright.

## Repo

```
apps/
  web/    Next.js 15 — the entire UI + API
  cli/    `buffalo` CLI: lints local project.md, device-code auth via /cli/login
  mcp/    @buffalo/mcp-server: builder + project metadata for AI agents

packages/
  schema/      Zod schemas + types
  core/        Repository interfaces, pure helpers (no I/O)
  density/     Project density scoring
  projectmd/   project.md parse + serialize
  ui/          Plain HTML renderer for CLI project preview (not React)
```

`apps/web` consumes only `density` and `projectmd` from the workspace.
React components live in `apps/web/src/components/`.

## Working in this repo

- `CLAUDE.md` — agent + contributor working note: what to ship, what
  to refuse, conventions.
- `DOMAIN.md` — entity ERD, invariants with `file:line` citations,
  lifecycles, named constants.

## License

[MIT](./LICENSE)
