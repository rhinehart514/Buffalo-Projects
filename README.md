# Buffalo Projects

Local builders should not have to build invisibly or alone.

Buffalo Projects Open Cohorts is currently collecting interest for a planned
free, in-person group of 12 people learning and building with AI. The intended
format is twice monthly, 5–8 PM, at 469 Franklin Makerspace. Beginners are
welcome. The room is for shared trial and error, with no pitches and no paid
funnel.

No dates have been announced and no cohort is active. The current public
action is interest intake only.

This repository also contains software from earlier Buffalo Projects
directions: entrepreneurial project context, a community showcase, proof
profiles and work records, opportunity routing, and matched cohort operations.
Those capabilities are lineage and implementation experiments, not the current
public promise. Software for the community will earn its scope from repeated
needs in real rooms. The code is already MIT-licensed and open source; useful
community infrastructure and shared governance have not been established yet.

Hosted at [buffaloprojects.com](https://buffaloprojects.com).

## Current web application

The routes below describe the software present in this repository. They do not
describe an active cohort or a required path for Open Cohorts participants.

The landing page owns Open Cohorts interest intake. `/join` is retained for an
existing account or invite handoff, not public cohort applications. Authenticated
project, record, cohort-admin, MCP, and CLI routes remain inherited software
surfaces and are not required for Open Cohorts participation.

## Sitemap

```
Public
  /                            landing
  /                            Open Cohorts interest intake
  /events                      independent Buffalo builder calendar
  /b/[handle]                  inherited public builder record
  /b/[handle]/[project]        inherited project detail
  /b/[handle]/json             inherited machine-readable export
  /agents                      inherited agent-facing overview
  /developers                  inherited developer overview
  /mentors                     inherited mentor/recruiter overview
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
Auth               /signin /signup /linkedin-complete
Account handoff    /join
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

- `MISSION.md` and `POSITIONING.md` - durable promise and current public claim.
- `STRATEGY.md` and `FORWARD.md` - current choices and execution order.
- `structure.md`, `DOMAIN.md`, and `WORK-SPEC.md` - implementation and
  historical product context; they do not override the current community
  strategy.
- `GTM-ENGINE.md` and `gtm-context.md` - current outreach doctrine and facts.
- `PROJECT_DOCS.md` - full documentation ownership map.

## License

[MIT](./LICENSE)
