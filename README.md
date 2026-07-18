# Buffalo Projects

Buffalo Projects helps Buffalo / WNY builders learn and ship together.
The matched working room is the product center; the record is the proof
left behind, and work entries are the record's atomic unit.

The current application includes cohort intake and operations, project
workspaces, permissioned builder records, GitHub-optional ingestion,
vouches, MCP, and CLI surfaces. The next product direction is a
low-friction Project Drop that makes a builder's live edge legible and
routes the project toward a useful next move. `STRATEGY.md` distinguishes
what is live from what is still a product bet.

Hosted at [buffaloprojects.com](https://buffaloprojects.com).

## Current day-one session

1. Land on `/` and enter the cohort application through `/join`.
2. Describe what you are building, where you are stuck, and what you can
   help with. GitHub is optional.
3. Create the account and land in `/app` with the first project ready to
   continue.
4. Optional: `/app/settings` → connect GitHub. Commits and releases feed
   the work log automatically.
5. Choose whether to publish from `/app/[projectId]`.
   `/b/[handle]/[project]` can go live; public visibility is never
   implied by creating the project.
6. Send the Buffalo Projects link. A past collaborator vouches via
   `/vouch/[token]`.

This describes current routes, not proof that the cohort or Project Drop
loop has worked with real builders.

## Sitemap

```
Public
  /                            landing
  /b/[handle]                  builder work velocity record
  /b/[handle]/[project]        single-project drill-down
  /b/[handle]/json             machine-readable export
  /agents                      agent-facing overview
  /developers                  developer-facing overview
  /mentors                     mentor/recruiter-facing overview
  /events                      temporary GTM event map with claim capture
  /invite/[token]              project collaboration invite
  /vouch/[token]               vouch redemption
  /legal/privacy               privacy policy
  /legal/terms                 terms
  /unlock                      retired noindexed unlock route; redirects to join
  /offline                     PWA offline fallback

Builder (authenticated)
  /app                         home
  /app/[projectId]             project workspace
  /app/projects/new            add project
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

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind v4 (@theme + Style Dictionary tokens) · Firebase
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

- `MISSION.md` and `POSITIONING.md` — product head and market claim.
- `STRATEGY.md` and `structure.md` — current choices and operating model.
- `GTM-ENGINE.md` and `gtm-context.md` — durable doctrine and live GTM.
- `FORWARD.md` — current decisions and next-choice queue.
- `PROJECT_DOCS.md` — full documentation ownership map.
- `DOMAIN.md` and `WORK-SPEC.md` — data/privacy rules and record
  vocabulary.

## License

[MIT](./LICENSE)
