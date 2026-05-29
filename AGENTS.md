# AGENTS.md

Read this first when working in Buffalo Projects.

Global agent rules are installed from `rhinehart514/agent-global-rules`.
This file is only the Buffalo Projects repo contract: product invariants,
architecture, routes, commands, and known local drift.

## Source Order

Use local evidence first: files, tests, browser behavior, route trees,
schemas, service code, and current diffs. When docs disagree:

1. Code and tests describe current behavior.
2. `WORK-SPEC.md` owns the work velocity IA and vocabulary contract.
3. `STRATEGY.md` owns the product bet and copy posture.
4. `DOMAIN.md` owns entity rules and naming debt.
5. `DESIGN.md` owns visual and interaction rules.

The primary product noun is **work**, not "proof page." The core promise
is **work velocity**: Buffalo Projects shows what a builder keeps
shipping over time. The public page is an output of that record, not the
product focus. Builders log work, connect sources, and show work. Only
mention "proof page" when referring to retired wording or legacy code
names.

## Product Contract

Buffalo Projects shows work velocity for college builders in Buffalo:
what they built, what changed, where it came from, and who can validate
it.

The readable output is `/b/[handle]`. It is fed by projects, work
entries, milestones, GitHub, MCP, CLI, links, resumes/docs, and vouches.
Project pages at `/b/[handle]/[project]` are drill-downs. The JSON twin
at `/b/[handle]/json` is for agents and machines.

Use the full product name **Buffalo Projects** in user-facing product
copy. Do not shorten the product to "Buffalo"; Buffalo is the place and
ecosystem identity.

Launch wedge:

- Buffalo, NY is the identity.
- College builders are the first audience.
- CS/code builders are the sharpest wedge, but links, docs, resumes,
  screenshots, and plain descriptions must still work.
- The product is pure outbound: build a velocity record, send the link,
  request a vouch. No peer feed.

## Day-One Flow

Keep this flow fast and intact:

1. Land on `/` and understand Buffalo Projects through a real work
   velocity signal above the fold.
2. Start at `/join`. It must not be GitHub-gated. A builder can paste a
   repo, live URL, document, resume, screenshot context, or plain
   description of something shipped.
3. Create the account from that project-first flow.
4. Land in `/app` with the first project/work object ready to finish.
5. Optionally connect GitHub or LinkedIn from `/app/settings`.
6. Publish the project from `/app/[projectId]`, then send the Buffalo
   Projects link at `/b/[handle]` or `/b/[handle]/[project]`.
7. Request a vouch through `/vouch/[token]`.

If a change makes this flow slower, less intelligible, or more gated,
push back before coding.

## Product Rules

- Polish the work velocity story first. `/b/[handle]` is the canonical
  readable output, not the product's only value.
- Landing push timers are choice surfaces. If the landing shows a
  countdown to the next push, it should let people pick from next-push
  options rather than tease one fixed artifact.
- Landing and marketing narrative should be future-tense and
  shipping-forward: Buffalo Projects will keep shipping public GTM
  pushes, and visitors can help choose what ships next.
- Free is table stakes. Do not lead user-facing copy with "free" or
  "free forever"; keep that in legal/FAQ-level surfaces.
- Builder-controlled visibility beats org reach.
- Public browse, generic directory, and org discovery UI are not part
  of the current launch surface.
- GitHub is optional. The join flow must understand non-GitHub work.
- Idempotency is required for webhook writes. Key on stable provider
  references such as `(projectId, source, sourceRef)`.
- Owner writes live under `/api/builder/*`.
- Public reads live under `/api/builders/*`.
- Do not add a third current-user namespace such as `/api/me/*`.

## Refuse Without Asking

- Social product chrome: feed, follow, reactions, comments, peer
  browsing, or notifications about other builders' work.
- Templatable city expansion. Do not add new `/in/[city]` or
  `/at/[school]` UI surfaces.
- Restoring deleted UI routes: `/discover`, `/discover/*`, `/programs`,
  `/programs/[id]`, `/app/discover`, `/app/programs/new`, `/example`,
  `/example/*`, `/in/*`, or `/at/*`.
- New cohort, pod, week, coach, operator, verifier, or matcher product
  surfaces. Existing legacy field names are documented in `DOMAIN.md`.
- New integrations beyond GitHub, LinkedIn, Resend, Anthropic, Upstash,
  and Firebase.
- New top-level route groups without a conversation.
- Singular/plural API duplicates of an existing route.

## Monorepo

pnpm + turbo. Three apps, five packages.

| App | Purpose |
| --- | --- |
| `apps/web` | Next.js 15 App Router. UI, API, Firebase integration. |
| `apps/cli` | `buffalo` CLI. Local project inspection and device-code auth. |
| `apps/mcp` | MCP server for builder/project metadata and agent workflows. |

| Package | Purpose |
| --- | --- |
| `@buffalo/schema` | Zod schemas and shared entity shape. |
| `@buffalo/core` | Repository interfaces and pure helpers. No I/O. |
| `@buffalo/density` | Density/readiness scoring. |
| `@buffalo/projectmd` | `project.md` parse and serialize. |
| `@buffalo/ui` | Plain HTML renderer for CLI preview. Not a React UI library. |

Firebase access is inline in `apps/web/src/services/firebase.ts` and
`apps/web/src/services/firebaseAdmin.ts`. Do not invent a Firebase
adapter package unless web, CLI, and MCP genuinely need shared I/O.

## Current Web Surface

Next.js App Router, Firebase Auth/Firestore/Storage, Vercel.

Current route groups:

```text
app/(public)/                 landing, marketing, work pages, invite, vouch, legal
app/(auth)/                   join, signin, signup, linkedin-complete
app/(authenticated)/app       hub, project detail, project create, settings
app/(authenticated)/admin     admin dashboard
app/cli/login                 CLI device-code login
app/offline                   PWA offline fallback
```

Current public UI:

- `/`
- `/agents`
- `/developers`
- `/mentors`
- `/b/[handle]`
- `/b/[handle]/[project]`
- `/b/[handle]/json`
- `/b/[handle]/edit` owner-only
- `/invite/[token]`
- `/vouch/[token]`
- `/legal/privacy`
- `/legal/terms`

Current authenticated UI:

- `/app`
- `/app/[projectId]`
- `/app/projects/new`
- `/app/settings`
- `/admin`

Deleted/deferred UI routes must stay deleted unless strategy changes:
`/discover`, `/programs`, `/app/discover`, `/app/programs/new`,
`/example`, `/in/*`, and `/at/*`.

## API Namespaces

| Namespace | Status | Purpose |
| --- | --- | --- |
| `/api/admin/*` | active | Admin moderation, counts, cron controls, logs. |
| `/api/analytics/*` | active | Views and clicks. |
| `/api/artifacts/parse` | active | Server-side artifact URL parsing. |
| `/api/auth/*` | active | Auth, session cookies, LinkedIn, join. |
| `/api/buffalo/projects/[projectId]/project-md` | active | Render `project.md`. |
| `/api/builder/*` | active | Owner-facing current-builder writes and reads. |
| `/api/builders/*` | active | Public-safe builder reads by handle. |
| `/api/cron/*` | active/mixed | Scheduled jobs. See `vercel.json`. |
| `/api/discover/*` | substrate/deferred | Search, parse, org signup are paused; contact/settings/MCP substrate remains. |
| `/api/github/*` | active | OAuth, repo sync, webhook delivery. |
| `/api/invites/[token]` | active | Public invite landing. |
| `/api/mcp` | active | MCP endpoint; includes discovery tools for authorized clients. |
| `/api/notifications/*` | active | Unsubscribe and view notifications. |
| `/api/og/*` | active | OG images. |
| `/api/programs/*` | paused | Returns paused responses. No Programs UI. |
| `/api/vouch/*` | active | Vouch token flow. |
| `/api/webhook/resend/events` | active | Resend events. |

Naming rule: singular `/api/builder/*` is owner/current-user. Plural
`/api/builders/*` is public-read. No `/api/me/*`.

## Architecture Boundaries

Keep this flow:

```text
user action
-> client component
-> Zustand store when needed
-> service module in apps/web/src/services
-> Firebase or external API
-> store/UI update
```

- Business logic lives in `apps/web/src/services/`.
- API routes are adapters around services.
- Client components use the Firebase web SDK wrapper.
- Server code uses `firebaseAdmin.ts`.
- Shared domain shape lives in `apps/web/src/types/domain.ts` and
  `@buffalo/schema`.
- Public serialization is explicit. Adding a field to `Builder` does
  not make it public.

## UI Rules

- Import primitives from `@/components/ui-next`. The `index.ts` export
  is the canonical primitive surface.
- Use tokens from `@/tokens` or `@/tokens/brand`.
- Do not hardcode hex or `rgba(...)` in route files.
- Use `Surface`; do not resurrect `GlassCard`.
- Cards are for inspectable repeated objects, not page-section wrappers.
- Do not put cards inside cards.
- Lucide icons are for controls, source identity, navigation, and clear
  actions. They are not filler art.
- No pulsing affordances. Avoid `animate-ping` and `animate-pulse` for
  status dots, source badges, or decorative UI.
- `/join` preview must respond intelligently as the builder types:
  GitHub links, resumes/PDFs, LinkedIn, documents, live URLs, and plain
  descriptions should each get appropriate source treatment.

Retired primitives and patterns: `GlassCard`, `Composer`,
`ProjectComposer`, `Gravity`, `IconGrid`, `SpotlightCard`,
`HexagonPattern`, `OperatorSurfaces`, and `WorkspaceShell`.

## Commands

```text
pnpm dev           localhost:3000
pnpm build         verify env, then build
pnpm typecheck     @buffalo/*
pnpm lint          apps/web, --max-warnings=0
pnpm test          Vitest + coverage
pnpm test:e2e      Playwright
pnpm check:deep    full quality gate
pnpm emulators     Firestore / Auth / Storage
pnpm seed:emulator local test fixtures only
```

Focused checks:

```text
pnpm --filter @buffalo/web exec vitest run path/to/file.test.ts
pnpm --filter @buffalo/web exec vitest run -t "test name pattern"
pnpm --filter @buffalo/web exec playwright test tests/auth.next.spec.ts
```

For UI work, run a browser check against the actual local route. The
current user often has `localhost:3000` open in the in-app browser.

## Environment

Copy `apps/web/.env.example` to `apps/web/.env.local`. Required groups:

- `NEXT_PUBLIC_FIREBASE_*`
- `FIREBASE_SERVICE_ACCOUNT_*`
- `GITHUB_CLIENT_*`
- `GITHUB_WEBHOOK_SECRET`
- `UPSTASH_REDIS_REST_*`
- `RESEND_API_KEY`
- `ANTHROPIC_API_KEY`

`pnpm build` runs `node scripts/verify-env.mjs && next build`.

## Known Drift To Check Before Editing

- Builder privacy defaults are split: `createBuilder` sets `privacy:
  "public"`, while `/api/auth/join` currently writes `privacy:
  "private"` directly. Do not change onboarding/privacy without
  reconciling this deliberately.
- Project privacy defaults are layered: schema/service default to
  `private`, while `/api/builder/projects` defaults omitted privacy to
  `link`.
- Discovery UI is deleted/deferred, but discovery settings, some org
  APIs, indexing services, and MCP discovery tools still exist.
- Legacy names still in active code: `CachedScores.cohort_readiness`,
  `NotificationPreference.email.coachDrafts`, notification `sms` /
  `quietHours`, and `Builder.evidenceTrack`. See `DOMAIN.md`.

## Git Hooks

lefthook:

- pre-commit: ESLint + Prettier for staged `.ts/.tsx`.
- pre-push: `pnpm typecheck` + `pnpm test`.
- commit-msg: no emoji.

If hooks fail because `pnpm` is not on PATH, run the relevant checks
manually. Do not bypass real failures.
