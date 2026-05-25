# Buffalo Projects

A free-forever, sendable proof page for what you shipped — plus a
Discover side so recruiters, mentors, accelerators, and grant orgs can
find a builder by their actual work. Anchored to Buffalo, NY (with
national reach).

Hosted at [buffaloprojects.com](https://buffaloprojects.com). Open source.

## The day-one session

1. Land on `/`. See a real proof page above the fold.
2. Start at `/join`. No GitHub required.
3. Paste one project, create the account, then land in `/app` with the
   first proof object ready to finish.
4. Optional: `/app/settings` → connect GitHub. Commits and releases feed
   the work log automatically.
5. Hit **Publish** on `/app/[projectId]`. `/b/[handle]/[project]` goes
   live.
6. Send the link. Discover surfaces the same page to orgs. A past
   collaborator vouches via `/vouch/[token]`.

If those six steps don't work, nothing else matters.

## Sitemap

```
Public
  /                            landing
  /b/[handle]                  builder proof page
  /b/[handle]/[project]        single-project proof page
  /b/[handle]/json             machine-readable export
  /b/[handle]/edit             owner-only inline editor
  /discover                    org-side landing
  /discover/results            search
  /discover/workspace          org account
  /discover/b/[handle]         org-side view of a builder
  /in/buffalo                  builders anchored in Buffalo, NY
  /at/[school]                 builders at UB, Canisius, Buff State, …
  /programs                    deferred/noindexed programs placeholder
  /programs/[id]               deferred/noindexed program detail
  /invite/[token]              project collaboration invite
  /vouch/[token]               vouch redemption

Builder (authenticated)
  /app                         home
  /app/[projectId]             project workspace
  /app/projects/new            add project
  /app/programs/new            redirects to Discover while Programs is deferred
  /app/discover                org reach-out inbox
  /app/network                 connections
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

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · Firebase
(Auth / Firestore / Storage) · Anthropic (Discover query parsing) ·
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
  firebase/    Firebase adapter boundary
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
