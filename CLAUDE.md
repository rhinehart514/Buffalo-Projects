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
pnpm dev                # localhost:3000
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

## Architecture

Next.js 15 App Router. Firebase backend. Deployed on Vercel.

### Route groups

- `apps/web/app/(public)/` — landing, public proof pages, vouch, invite, legal, Discover
- `apps/web/app/(authenticated)/` — `/app` builder hub + `/admin`
- `apps/web/app/(auth)/` — signin, signup, join, LinkedIn callback
- `apps/web/app/api/` — server endpoints (admin, analytics, auth, builder, discover, github, mcp, og, vouch, webhook)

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
- `Surface` (use `variant="glass"` for glass-style cards), `Card`, `Section`, `PageShell`, `PageHeader`, `MetricTile`
- `Button`, `ActionButton`, `Input`, `Textarea`, `Switch`, `VoiceInput`
- `Badge`, `Chip`, `StatusDot`, `StatusPill`, `InlineBadge`, `StatBadge`
- `Drawer`, `ConfirmDialog`, `DropdownMenu` (+ subcomponents)
- `Filter`, `FilterGroup`
- `OpportunityRow`, `ActivityRow`, `ActionItemRow`, `MilestoneRow`, `ProjectRow`, `EvidenceRow`, `SourceHealthRow`, `SignalNextAction`
- `EmptyState`, `Skeleton`, `DiscoverCard`, `Toaster`
- `SendKit`, `ReadinessGate`, `TrustGapCard`, `DefaultSendKitActions`
- `FeaturedProjectProof`, `PublicProjectHero`, `PublicProofTimeline`, `VouchBlock`

There is **no `GlassCard`** anymore (use `Surface variant="glass"`).
There is no `Composer`, `ProjectComposer`, `Gravity`, `IconGrid`,
`SpotlightCard`, `HexagonPattern`, `OperatorSurfaces`, or
`WorkspaceShell` — all retired.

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

## When in doubt

The repo went through ~38k LOC of deliberate deletion across 9 commits
between `677c1c6b` and `c6f987cc`. The intent was to narrow the product to
"builder publishes proof page + org searches builders." If a change feels
like it's restoring something deleted, surface that to the human before
adding it.
