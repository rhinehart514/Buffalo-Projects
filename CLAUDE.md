# CLAUDE.md

Guidance for Claude Code (claude.ai/code) and other AI agents working in
this repository.

## Wedge — one sentence

Buffalo Projects helps builders turn shipped work into a single sendable
proof page that recruiters, mentors, and orgs can inspect and contact from.

## What's in vs. out

**In:**
- Builder loop: sign up → connect GitHub → publish at `/b/[handle]`
- Public proof pages: `/b/[handle]`, `/b/[handle]/[project]`, owner edit
- Discover: org accounts, AI-parsed search, contact builders
- Vouches, milestones, work entries, density scoring
- Admin (thin): builder moderation, vouches, logs, cron control
- CLI + MCP server for builders who want to drive Buffalo from the terminal
  or expose project metadata to AI agents

**Out — do not add code for these without explicit go-ahead:**
- Cohorts, pods, chapters, sponsors, partner agreements, demo days
- 5-week curriculum, week-based milestones, BMC canvas onboarding
- Multi-source ingestion (Instagram, Substack, GBP, Square)
- SMS / Twilio / phone verification
- Coach / Operator / Verifier / Matcher AI agents
- Employer-matching success-fee billing

These were all deleted in commits `044e3cb0` and after. The deletion was
deliberate. Restoring any of them needs a real reason.

## Commands

```bash
pnpm dev                # localhost:3000 (apps/web)
pnpm build              # verify env, then build
pnpm typecheck          # TS across the app + all @buffalo/* packages
pnpm lint               # ESLint for apps/web
pnpm test               # Vitest unit + integration with coverage
pnpm test:e2e           # Playwright
pnpm check:deep         # Full quality gate
pnpm emulators          # Firestore / Auth / Storage emulators
```

### Run a single test

```bash
pnpm --filter @buffalo/web exec vitest run path/to/file.test.ts
pnpm --filter @buffalo/web exec vitest run -t "test name pattern"
pnpm --filter @buffalo/web exec playwright test tests/auth.next.spec.ts
```

## Monorepo layout

This is a pnpm + turbo workspace with three apps and a small set of
shared packages.

### Apps

- **`apps/web`** — the Next.js 15 product. Everything user-facing.
- **`apps/cli`** — the `buffalo` CLI. Lints local `project.md` files,
  renders a preview. Distributed as a workspace binary. Pairs with the
  `/cli/login` browser route which exchanges a device code for an API
  key.
- **`apps/mcp`** — the Buffalo MCP server (`@buffalo/mcp-server`). Exposes
  builder/project metadata to AI agents via the Model Context Protocol.
  Pairs with the `/api/mcp` Next.js route.

### Workspace packages

| Package | Purpose | Consumed by |
| --- | --- | --- |
| `@buffalo/schema` | Zod schemas + types for `Project`, `Builder`, `Milestone`. The source of truth for shared types. | core, density, projectmd, ui, cli, mcp |
| `@buffalo/core` | Repository interfaces (e.g. `ProjectRepository`) and pure domain helpers. No I/O. | cli, mcp, firebase (re-export) |
| `@buffalo/density` | Density scoring algorithm shared between web and CLI. | web, cli, mcp |
| `@buffalo/projectmd` | `project.md` parse / serialize. Shared between web and CLI. | web, cli, mcp |
| `@buffalo/ui` | Plain HTML renderer for project preview (used by CLI). Not a React UI library. | cli |

`@buffalo/web` (apps/web) consumes only `density` and `projectmd`. Web's
React components live in `apps/web/src/components/`, not in packages —
the workspace packages exist to share logic between web/cli/mcp.

## Architecture (apps/web)

Next.js 15 App Router. Firebase backend. Deployed on Vercel.

### Route groups

- `apps/web/app/(public)/` — landing (`/`), proof pages (`/b/[handle]`,
  `/b/[handle]/[project]`, `/b/[handle]/edit`), Discover
  (`/discover`, `/discover/results`, `/discover/workspace`,
  `/discover/signup`, `/discover/b/[handle]`), invite landing
  (`/invite/[token]`), vouch landing (`/vouch/[token]`), legal, and
  static marketing (`/example`, `/example/community`, `/how-it-works`).
- `apps/web/app/(authenticated)/` — `/app` builder hub (with
  `/app/[projectId]`, `/app/discover`, `/app/projects/new`,
  `/app/settings`) and `/admin`.
- `apps/web/app/(auth)/` — `/signin`, `/signup`, `/join`,
  `/linkedin-complete`.
- `apps/web/app/cli/login` — out-of-group CLI device auth page.
- `apps/web/app/offline` — PWA offline fallback.
- `apps/web/app/api/` — server endpoints.

If you find yourself adding a new top-level route group, ask first. The
groups above are deliberate.

### API namespaces

| Namespace | Auth | Purpose |
| --- | --- | --- |
| `/api/admin/*` | admin role | Builder moderation, vouches, logs, cron control |
| `/api/analytics/*` | public/auth | View + click tracking |
| `/api/artifacts/parse` | auth | Server-side URL artifact parsing |
| `/api/auth/*` | mixed | Sign in, change email/password, LinkedIn OAuth, session cookies |
| `/api/buffalo/projects/[projectId]/project-md` | auth | Renders a project's `project.md`. Self-namespaced for the CLI / external consumers. |
| `/api/builder/*` | auth (owner) | The current builder writes / reads their own resources. |
| `/api/builders/*` | public-read | Any builder by handle. Public-safe fields only. |
| `/api/cron/*` | Vercel cron header | Scheduled jobs (digest, queue, scoring, URL health) |
| `/api/discover/*` | mixed | Discover search, org accounts, contacts, impressions |
| `/api/github/*` | auth (owner) + webhook | GitHub OAuth + repo sync + webhook delivery |
| `/api/invites/[token]` | public | Public landing for a project invite token |
| `/api/mcp` | api-key | Backing endpoint for the MCP server |
| `/api/notifications/*` | public token | Email unsubscribe + view pixel tracking |
| `/api/og/*` | public | Open Graph image generation |
| `/api/vouch/*` | public token | Vouch creation flow |
| `/api/webhook/resend/events` | webhook | Resend email events |

**Naming conventions, enforce:**

- **Singular `/api/builder/*`** = owner-facing (the current authenticated
  user). Includes the `/api/builder/me/*` cluster
  (`handle`, `invites`, `metrics`, `milestones`, `notifications`,
  `page-strength`, `privacy`, `profile-views`, `vouch-tokens`).
- **Plural `/api/builders/*`** = public-read for any builder by handle.

Do not introduce a third "current user" namespace. There was a brief
`/api/me/*` deviation that has been folded back under
`/api/builder/me/*`.

Cron endpoints currently live: `digest-weekly-builder`, `process-queue`,
`process-scheduled-notifications`, `score-decay`, `score-snapshot`,
`url-health`. Adding a new cron requires a corresponding entry in
`vercel.json`.

### Layers (do not violate)

```
User action
  → client component
  → Zustand store (apps/web/src/stores/, thin)
  → service module (apps/web/src/services/)
  → Firebase / external API
  → store update
  → UI re-render
```

- **Business logic lives in `apps/web/src/services/`**, not in components or stores.
- **API routes** in `apps/web/app/api/` import services. They are adapters, not logic.
- **Client components** use `firebase.ts` (web SDK).
- **Server-side** uses `firebaseAdmin.ts`.
- **Types** for domain entities live in `apps/web/src/types/accelerator.ts`. Do not add new types alongside their consumers — put them in `types/`.

### UI primitives

Import from `@/components/ui-next`. Do not import primitive files directly.

Live primitives:
- `Surface` (use `variant="glass"` for glass-style cards), `Card` (+ `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `CardMeta`), `Section`, `PageShell`, `PageHeader`, `MetricTile`
- `Button`, `ActionButton`, `Input`, `Textarea`, `Switch`, `VoiceInput`
- `Badge`, `BadgeButton`, `BadgeDot`, `Dot`, `Chip`, `SkillChip`, `TagChip`, `AvatarChip`, `StatusDot`, `StatusPill`, `InlineBadge`, `StatBadge`
- `Drawer`, `ConfirmDialog`, `DropdownMenu` (+ subcomponents)
- `Filter`, `FilterGroup`
- `Rail`, `RailItem`, `RailSection`
- `OpportunityRow`, `ActivityRow`, `ActionItemRow`, `MilestoneRow`, `ProjectRow`, `EvidenceRow`, `SourceHealthRow`, `SignalNextAction`
- `EmptyState`, `Skeleton`, `DiscoverCard`, `Toaster`
- `SendKit`, `ReadinessGate`, `TrustGapCard`, `DefaultSendKitActions`
- `FeaturedProjectProof`, `PublicProjectHero`, `PublicProofTimeline`, `VouchBlock`

There is **no `GlassCard`** anymore (use `Surface variant="glass"`).
There is no `Composer`, `ProjectComposer`, `Gravity`, `IconGrid`,
`SpotlightCard`, `HexagonPattern`, `OperatorSurfaces`, or
`WorkspaceShell` — all retired.

`ui-next/index.ts` is the canonical re-export. If you add a primitive,
add it there. If a primitive isn't exported there, it isn't a primitive.

### Design tokens

Import from `@/tokens` (semantic) or `@/tokens/brand` (Buffalo brand
colors). Never hardcode `rgba(...)` or hex values in route files.
Token discipline currently sits at 2 of 127 route files holding any
hardcoded colors — keep it that way.

## Git hooks (lefthook)

- **pre-commit:** ESLint (max 150 warnings on staged files) + Prettier on staged files
- **pre-push:** typecheck + full test suite
- **commit-msg:** no emoji in commit message (script enforced)

If `pnpm` is not on PATH in your shell, hooks fail with exit 127.
Run `pnpm lint && pnpm format` manually and commit with `--no-verify`,
but only when the failure is environmental, not a code issue.

## Testing layers

- **Unit / integration:** Vitest + Testing Library — `__tests__/` colocated.
- **E2E:** Playwright — `apps/web/tests/*.next.spec.ts`.
- **Firebase rules:** `apps/web/src/test/integration/`.

## Environment variables

Copy `apps/web/.env.example` to `apps/web/.env.local`. Required:

- `NEXT_PUBLIC_FIREBASE_*` — client Firebase config
- `FIREBASE_SERVICE_ACCOUNT_*` — server Firebase admin
- `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_WEBHOOK_SECRET`
- `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` — rate limiting + queue
- `RESEND_API_KEY` — transactional email
- `ANTHROPIC_API_KEY` — Discover natural-language search

## Deployment

Vercel. Build runs `node scripts/verify-env.mjs && next build`. Crons
defined in `vercel.json` hit the `/api/cron/*` endpoints. Use `vercel
env pull` for local env sync (the Vercel CLI is not installed by
default — `npm i -g vercel` if you need it).

## What to avoid

- **Adding new GlassCard consumers.** Use `Surface variant="glass"` instead.
- **Reintroducing cohort/week semantics.** `Builder.cohort`, `Builder.podId`,
  `Builder.currentWeek`, `Milestone.week`, the `Week` type — all deleted.
  If you find yourself wanting them back, talk to the human first.
- **Adding new integrations.** GitHub + LinkedIn + Resend + Anthropic +
  Upstash + Firebase is the integration list. Don't add Twilio, Square,
  Instagram, Substack, GBP, Stripe, Shopify back without an explicit ask.
- **Resurrecting deleted route groups** — `(operator)`, `/api/organize/*`,
  `/api/partners/*`, `/api/opportunities/*`, `/api/cohort/*`, etc.
- **Creating a `/api/me/*` namespace.** All "current user" endpoints live
  under `/api/builder/me/*`. Do not start a parallel namespace.
- **Singular/plural duplicates.** If a `/api/foo` exists, do not add
  `/api/foos` (or vice versa) without checking whether the existing one
  already does what you need.

## When in doubt

The repo went through ~38k LOC of deliberate deletion across 9 commits
between `677c1c6b` and `c6f987cc`. The intent was to narrow the product to
"builder publishes proof page + org searches builders." If a change feels
like it's restoring something deleted, surface that to the human before
adding it.
