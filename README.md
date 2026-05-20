# Buffalo Projects

**Turn what you ship into proof people can inspect.**

Buffalo Projects helps builders turn repos, demos, screenshots, and shipped
work into a single proof page that travels — in DMs, on X, on application
forms, in cold emails. Recruiters, mentors, grant orgs, and collaborators
can find builders by their actual work, not their résumé.

The product is open-source. The hosted instance lives at
[buffaloprojects.com](https://buffaloprojects.com).

## Two surfaces, one artifact

**Builders** sign in, connect GitHub, publish a project page at `/b/[handle]`.
The page is the artifact — share the link anywhere.

**Discovery orgs** (recruiters, accelerators, investors, grant programs, mentors)
sign up at `/discover`, search builders by shipped work, and contact them
directly. Builders control what shows up in search.

## Stack

| Layer | Tech |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS + Radix UI |
| Backend | Firebase Auth / Firestore / Storage |
| AI | Anthropic (Discover search query parsing) |
| Email | Resend |
| Cache / Rate limit | Upstash Redis |
| Deploy | Vercel |
| Tests | Vitest + Playwright |

## Getting started

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # fill in Firebase + Resend + Anthropic + Upstash
pnpm dev                                       # http://localhost:3000
```

Required env (see `apps/web/.env.example`): `NEXT_PUBLIC_FIREBASE_*`,
`FIREBASE_SERVICE_ACCOUNT_*`, `GITHUB_CLIENT_*`, `UPSTASH_REDIS_*`,
`RESEND_API_KEY`, `ANTHROPIC_API_KEY`.

## Commands

```bash
pnpm dev              # Dev server
pnpm build            # Production build
pnpm typecheck        # TypeScript across all @buffalo/* packages
pnpm lint             # ESLint (apps/web only)
pnpm test             # Vitest unit + integration tests
pnpm test:e2e         # Playwright
pnpm check:deep       # Full quality gate
pnpm emulators        # Firestore + Auth + Storage emulators
```

## Repo shape

```
apps/
  web/       Next.js App Router product (the whole UI + API)
  cli/       Local project.md linting + AI agent tooling
  mcp/       MCP server surface for AI agents

packages/
  core/      Domain ports and service interfaces
  density/   Pure project-density scoring
  firebase/  Firebase adapter boundary
  projectmd/ project.md serializer
  schema/    Public Zod schemas for project/profile/vouch data
  ui/        Shared UI placeholder
```

**Architectural rules:**
- Domain packages do not import from `apps/web`.
- Next.js route handlers are thin adapters around plain TypeScript services in `apps/web/src/services/`.
- UI primitives live in `apps/web/src/components/ui-next/` — import from there, not from primitives directly.
- Design tokens live in `apps/web/src/tokens/` — import from `@/tokens`, not raw values.

## What's in scope

- Builder profile + project pages
- Project density scoring + readiness checks
- GitHub sync (real-time webhook + polling)
- Vouches (token-based endorsements)
- Discover (org-side search + contact)

## What's out of scope

- Cohorts, chapters, sponsors, demo days, partner agreements
- BMC canvas onboarding
- Multi-source ingestion (Instagram, Substack, GBP, Square)
- SMS / Twilio
- Coach / Operator / Verifier AI agents

If you want to build those, fork — they're not coming back to this branch.

## License

[MIT](./LICENSE)
