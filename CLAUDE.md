# CLAUDE.md

Working note. Read first when starting in this repo.

> **Noun update (2026-05-28).** The primary product noun is **work**, not
> "proof page." The public page is "[Name]'s work"; you *log* your work
> and *show* your work. "Proof page" is retired (nav, landing, marketing,
> the `/b/[handle]` page, and these docs). Full IA contract: `WORK-SPEC.md`.

> **Direction update (2026-05-29).** The landing (`/`) now leads with a
> **Buffalo-ecosystem movement** frame, not "make a page and send the link
> to a recruiter." Hero: *"the start of something big"* + **"Get on the
> map"** (→ `/join`); a rolling **countdown to the next push** (continuous
> cadence — `app/(public)/_components/PushCountdown.tsx`, floats
> bottom-right, **placeholder cadence: set the real anchor/interval before
> shipping public**); and `LandingWorkDemo.tsx`, a looped demo of the
> copilot logging work → the page building itself → shipping into the push.
> **Recruiter / hiring framing is deferred** ("down the road") — pulled from
> landing + demo copy; the capability and the agent-readable moat stay in
> the product. **The next push = a Buffalo *events* GTM asset** (all Buffalo
> events in one place; builders attach projects to the past events they
> shipped at; show progression since the event). It is **teased only** —
> do NOT build the events directory or add an `Event` entity to
> `@buffalo/schema` without an explicit go (it bumps the "no peer browsing /
> no directory" lines and the schema). Visual: **dark is the
> product-wide default** (`next-themes` `defaultTheme="dark"`, no toggle in
> UI; the landing's old force-dark workaround was removed) and the single
> chromatic accent is **brand blue `#2F73F0`** — the sage green is retired
> across the tokens (the `success` channel is now blue at both the CSS-var
> and TS layers). Movement/landing copy voice: lowercase, wry, insider,
> locally-rooted ("around here," the rhetorical "right?"). The six-step
> day-one session and the product mechanics below are unchanged. The bet:
> `STRATEGY.md`.
>
> **Landing copy (done 2026-05-29).** The whole landing now tells one
> movement story: hero (future-tense cadence promise) → Mission
> ("Builders shouldn't have to wait to be found" — mentors/recruiters are
> the *who*, present-tense mission, not a coming-soon door) → "One link" →
> "It's your pipe" (autonomy) → "No middleman" (agent-readable thesis,
> attacks the *process* not any party — stays pro-Buffalo-tech). The
> "Two ways in" Student/Mentor cards were replaced by the Mission section.
> Still placeholder before shipping `/` public: countdown cadence + anchor
> + `PUSHES[]` drops in `PushCountdown.tsx`.
>
> **IA cleanup (done 2026-05-29).** `/join` compressed 3→2 steps (removed the
> redundant preview screen + premature visibility chooser; deleted
> `JoinArtifactPreviewStep.tsx`). `/agents` rebuilt as a side-rail AEO docs
> page (FAQPage JSON-LD). Project links now hit canonical `/app/{id}` (no
> redirect hop). **Deleted** the deferred routes `/in/*`, `/at/*`,
> `/programs` (+`[id]`), `/app/discover`, `/app/programs/new`, **and**
> `/example*` + `/discover/*`. Coordinated change: middleware redirects that
> targeted them were repointed (`/builders`→`/`, `/opportunities`+`/cohorts`
> →`/app`, removed the `/discover/dashboard*` legacy hops); the stale e2e
> specs (`navigation-and-redirects`, `public-pages`, `accessibility`,
> `performance`, `responsive`) were rewritten to the current IA (they had
> drifted to a long-gone IA regardless). Verified: typecheck green; e2e
> passes on Chromium/Mobile Chrome (webkit binaries aren't installed locally,
> so those are launch errors not assertion failures). Reversible via git; the
> `/api/programs` + `/api/discover` paused APIs **stay**. The "Resurrecting
> deleted route groups" refusal below now also covers these UI routes.

## What this is

Buffalo Projects is the work page Buffalo college builders send — where
they show their work. A page at `/b/[handle]` that auto-populates from a
builder's terminal, their AI co-pilot (via MCP at `/api/mcp`), and
GitHub. Inspectable by people, machine-readable by hiring agents. Free
forever for everyone (builders, mentors, orgs).

The page is the artifact — the public view of the builder's work log.
Projects + Milestones + Vouches feed it; the agent loop keeps it
current. Buffalo is the identity — UB, Buff
State, Canisius, and the rest. CS-first wedge; non-CS builders aren't
blocked but aren't the launch pitch.

See `STRATEGY.md` for the full bet. Read it before product, copy, or
scope decisions.

## Day-one session (the spec)

1. Land on `/`. See a real work page above the fold.
2. Start at `/join`. **Not GitHub-gated** — builders must be able to
   start by pasting one shipped thing.
3. Create the account from that project-first flow, then land at `/app`
   with the first proof object ready to finish.
4. Optional: `/app/settings` → connect GitHub. Commits + releases feed
   the work log.
5. Hit Publish on `/app/[projectId]`. `/b/[handle]/[project]` goes
   live.
6. Send the link. Discover surfaces the same page to orgs. A past
   collaborator vouches via `/vouch/[token]`.

If a change makes any of those six steps worse, push back before code.

## Ship rules

- Polish the work page first. It's the canonical artifact — the
  `/b/[handle]` page that builders send. Per-project pages
  (`/b/[handle]/[project]`) are drill-downs.
- Buffalo Projects is free (table stakes — do **not** lead
  user-facing copy with "free"). See `STRATEGY.md` copy principles.
  The `Organization → Contact` SKU in `DOMAIN.md` is engineering
  substrate for future outcome-priced reach, not current pricing.
- Pure outbound. No peer-browsing, follow, feed, or social chrome.
  Community visibility comes through copy and public surfaces (weekly
  digest, `/in/buffalo` as directory), not through social mechanics.
- Builder-controlled visibility beats org reach. A builder must always
  be able to disappear from Discover.
- Idempotency on every webhook write — key on `(projectId, source,
  sourceRef)`.
- Owner-only writes through `/api/builder/*`. Public reads through
  `/api/builders/*`. No third "me" namespace.
- Privacy is two-tier, and the tiers are independent:
  - **Profile reachability** defaults to **public** (`createBuilder`
    sets `privacy: "public"`, `domainService.ts`). The page *is* the
    artifact a builder sends, so `/b/[handle]` is reachable as soon as a
    handle exists. A builder can always flip to `link`/`private`.
  - **Content** defaults to **private**: projects are created `link`
    (not `public`) and only go live on explicit Publish; and adding a
    field to the Builder schema does NOT make it public — per-field
    public exposure is explicit in the public serializer
    (`stripSensitiveFields` + the `/b/[handle]` serializer).
  - So a brand-new builder's page is reachable but shows only
    self-entered identity and nothing they haven't chosen to publish.
    If profile-public-by-default is ever reconsidered, the one-line
    change is the `privacy:` default in `createBuilder`.

## Refuse without asking

- **Leading user-facing copy with "free" or "free forever."** Free
  is table stakes. Differentiation lives in Buffalo identity, the
  agent loop, and the auto-log. See `STRATEGY.md` copy principles.
- Peer-browsing or social product chrome: follow, feed, reactions,
  comments, notifications on other builders' work. Pure outbound is
  the contract; community feeling is carried by copy + digest.
- Templatable-city build-out. `/in/[city]` and `/at/[school]` routing
  exists but Buffalo is the identity, not a wedge into a multi-city
  network. New cities are refused.
- Cohort / pod / week semantics as new fields on Builder, Project, or
  Milestone. Naming debt at the type level (e.g. `cohort_readiness`)
  is documented in `DOMAIN.md` and kept until consumers move — but
  new cohort scope is out.
- Coach / Operator / Verifier / Matcher AI agents as new product
  surfaces. The `agent.coach.draft` queue topic is fine to keep using;
  new agent product chrome is not.
- New integrations beyond GitHub / LinkedIn / Resend / Anthropic /
  Upstash / Firebase.
- New `/api/me/*` namespace. Current-user endpoints live under
  `/api/builder/me/*`.
- Resurrecting deleted route groups: `(operator)`, `/api/organize/*`,
  `/api/partners/*`, `/api/opportunities/*`, `/api/cohort/*`.
- Singular/plural duplicates of an existing API path.

## Monorepo

pnpm + turbo. Three apps, five packages.

| App | Purpose |
| --- | --- |
| `apps/web` | Next.js 15 App Router. The entire UI + API. |
| `apps/cli` | `buffalo` CLI. Lints local `project.md`. Pairs with `/cli/login` for device-code auth. |
| `apps/mcp` | `@buffalo/mcp-server`. Exposes builder + project metadata to AI agents over MCP. Pairs with `/api/mcp`. |

| Package | Purpose | Consumed by |
| --- | --- | --- |
| `@buffalo/schema` | Zod schemas + types. Source of truth for shape. | core, density, projectmd, ui, cli, mcp |
| `@buffalo/core` | Repository interfaces + pure helpers. No I/O. | cli, mcp |
| `@buffalo/density` | Density scoring. | web, cli, mcp |
| `@buffalo/projectmd` | `project.md` parse + serialize. | web, cli, mcp |
| `@buffalo/ui` | Plain HTML renderer for CLI preview. **Not a React UI library.** | cli |

Firebase access is inline in `apps/web/src/services/firebase.ts`
(client) and `firebaseAdmin.ts` (server). There is no `@buffalo/firebase`
adapter package — it was an empty stub and has been removed. If web ever
needs to share Firebase calls with cli/mcp, build the package then.

`apps/web` consumes only `density` and `projectmd` from the workspace.
Web's React components live in `apps/web/src/components/`, not packages —
packages exist to share logic with cli/mcp.

## Live surface (apps/web)

Next.js 15 App Router, Firebase backend (Auth / Firestore / Storage),
Vercel.

### Route groups

```
app/(public)/                landing, work pages, Discover,
                             /in/[city], /at/[school], invite, vouch,
                             legal, marketing surfaces
app/(authenticated)/app      builder hub: projects, network,
                             discover, settings
app/(authenticated)/admin    thin admin
app/(auth)/                  signin, signup, join, linkedin-complete
app/cli/login                CLI device-code auth
app/offline                  PWA offline fallback
```

Public surface highlights:

- `/b/[handle]` — builder work page. `/b/[handle]/[project]`, `/b/[handle]/json`, `/b/[handle]/edit` (owner-only)
- `/invite/[token]`, `/vouch/[token]`
- Marketing: `/agents`, `/mentors`, `/developers`, `/how-it-works`
- Deferred/noindexed: `/programs`, `/programs/[id]`, `/discover/*` (org
  discovery), and the public-browse surfaces `/example`, `/in/*`,
  `/at/*` — see "Public approach deferred" below

Builder hub: `/app`, `/app/[projectId]`, `/app/projects/new`,
`/app/network`, `/app/settings`.

Programs work is intentionally deferred for the public-now launch. Keep
program routes noindexed and out of navigation/sitemaps until a founder
explicitly reactivates that workflow. `/app/programs/new` redirects to
`/app` while Programs is deferred; do not restore the posting form as
part of this launch.

Discover (org-facing discovery) is also deferred for the public-now
launch — the bet is pure outbound (builders show their work and send one
link), not orgs searching a directory that has no supply yet. `/discover`
is a noindexed deferral notice, `/app/discover` redirects to `/app`,
`Disallow: /discover` is set in `robots.txt`, and the public discover API
(`/api/discover/{search,parse-query,org/signup}`) returns paused
responses. The route group + components + `discoverySearchService.ts`
stay in the repo so this is reversible when supply exists. See
`WORK-SPEC.md` §4.4.

**Public approach deferred.** There is no public browse/showcase right
now — the product is purely outbound (make your page, send the link).
The public sample (`/example`) and the directory pages (`/in/buffalo`,
`/at/[school]`) redirect to `/` and are `Disallow`ed in `robots.txt`.
All "See an example" / "See Buffalo builders" entry points are removed
from navs, landing, and marketing. The original page bodies +
`DirectoryBuilderCard` stay in git/repo so this is reversible. See
`WORK-SPEC.md` §4.5. Do not re-add public-browse links or surfaces as
part of this launch.

QA-only fixture pages have been removed. `robots.txt` keeps
`/qa-*` and `/__qa-*` disallowed in case anyone re-introduces one; if
you need a visual QA fixture, drop it under `apps/web/app/(qa)/` and
add a noindex `metadata` export.

Adding a new top-level route group needs a conversation first.

### API namespaces

| Namespace | Auth | Purpose |
| --- | --- | --- |
| `/api/admin/*` | admin role | Moderation, vouches, logs, cron control |
| `/api/analytics/*` | mixed | View + click tracking |
| `/api/artifacts/parse` | auth | Server-side URL artifact parsing |
| `/api/auth/*` | mixed | Sign in, change email/password, LinkedIn OAuth, session cookies |
| `/api/buffalo/projects/[projectId]/project-md` | auth | Renders `project.md` for CLI / MCP consumers |
| `/api/builder/*` | auth (owner) | Current authenticated builder's resources |
| `/api/builders/*` | public-read | Any builder by handle, public-safe fields only |
| `/api/cron/*` | Vercel cron header | Scheduled jobs |
| `/api/discover/*` | paused | Deferred — public search/parse-query/org-signup return paused responses; org-auth endpoints unreachable (no UI) |
| `/api/github/*` | auth (owner) + webhook | OAuth + repo sync + webhook delivery |
| `/api/invites/[token]` | public | Public project-invite landing |
| `/api/mcp` | api-key | Backing endpoint for the MCP server |
| `/api/notifications/*` | public token | Email unsubscribe + view pixel |
| `/api/og/*` | public | OG image generation |
| `/api/programs/*` | paused | Returns paused responses while Programs stays deferred |
| `/api/vouch/*` | public token | Vouch creation flow |
| `/api/webhook/resend/events` | webhook | Resend email events |

**Naming rules:**

- **Singular `/api/builder/*`** = owner-facing (current authenticated
  user). Includes `/api/builder/me/*` (`follows`, `handle`, `invites`,
  `metrics`, `milestones`, `notifications`, `page-strength`, `privacy`,
  `profile-views`, `vouch-tokens`, `api-key`).
- **Plural `/api/builders/*`** = public-read for any builder by handle.
- No third "current user" namespace. No `/api/me/*`.

Active crons (scheduled in `vercel.json`): `notifications/views`
(weekly Mon 14:00 UTC), `process-queue` (daily 00:00),
`process-scheduled-notifications` (daily 08:00), `score-decay`
(daily 07:00), `score-snapshot` (daily 06:00), `url-health`
(daily 15:00). Note `score-snapshot` runs an hour before
`score-decay` so the historical series is recorded before decay
is applied.

Unscheduled cron routes (implemented but not in `vercel.json`):
`digest-weekly-builder` — sends Friday weekly digest emails to all
active builders. **Deferred indefinitely** per `STRATEGY.md`.
Revisit only when the public "what shipped in Buffalo this week"
surface ships post-launch — the digest is the email seed of that
surface, not a standalone send.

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

- Business logic lives in `apps/web/src/services/`. Not in components,
  not in stores.
- API routes import services. They are adapters, not logic.
- Client components use `firebase.ts` (web SDK).
- Server-side uses `firebaseAdmin.ts`.
- Domain types for shared entities live in
  `apps/web/src/types/domain.ts`. Don't colocate domain types with
  consumers.

### UI primitives

Import from `@/components/ui-next`. The `index.ts` is the canonical
re-export. If you add a primitive, add it there. If it isn't exported
there, it isn't a primitive.

Highlights: `Surface` (use `variant="glass"`, **no `GlassCard`**),
`Card` family, `Section`, `PageShell`, `PageHeader`, `MetricTile`,
`Button`, `ActionButton`, `Input`, `Select`, `Textarea`, `Switch`,
`VoiceInput`, `Badge` family, `Chip` family, `Drawer`, `ConfirmDialog`,
`DropdownMenu`, `Filter`/`FilterGroup`, `Rail`/`RailItem`/`RailSection`,
row components (`OpportunityRow`, `ActivityRow`, `MilestoneRow`,
`ProjectRow`, `EvidenceRow`, …), `EmptyState`, `Skeleton`,
`DiscoverCard`, `Toaster`, `SendKit`, `ReadinessGate`, `TrustGapCard`,
`FeaturedProjectProof`, `PublicProjectHero`, `PublicProofTimeline`,
`VouchBlock`.

Retired (do not resurrect): `GlassCard`, `Composer`, `ProjectComposer`,
`Gravity`, `IconGrid`, `SpotlightCard`, `HexagonPattern`,
`OperatorSurfaces`, `WorkspaceShell`.

### Design tokens

Import from `@/tokens` (semantic) or `@/tokens/brand` (Buffalo brand).
Never hardcode `rgba(...)` or hex values in route files — enforced by
`pnpm lint:colors` / `scripts/audit-ui-drift.mjs`.

Two-tier: primitive tokens (`tokens/primitives/*`) feed semantic tokens
(`tokens/semantic/*`); components consume semantic.

### Testing layers

- **Unit / integration:** Vitest + Testing Library — colocated `__tests__/`.
- **E2E:** Playwright — `apps/web/tests/*.next.spec.ts`.
- **Firebase rules:** `apps/web/src/test/integration/`.

## Commands

```
pnpm dev           localhost:3000
pnpm build         verify env, then build
pnpm typecheck     @buffalo/*
pnpm lint          apps/web, --max-warnings=0
pnpm test          Vitest + coverage
pnpm test:e2e      Playwright
pnpm check:deep    full quality gate
pnpm emulators     Firestore / Auth / Storage
pnpm seed:emulator local test fixtures only; never seed public launch data
```

Single test:

```
pnpm --filter @buffalo/web exec vitest run path/to/file.test.ts
pnpm --filter @buffalo/web exec vitest run -t "test name pattern"
pnpm --filter @buffalo/web exec playwright test tests/auth.next.spec.ts
```

## Git hooks (lefthook)

- **pre-commit:** ESLint + Prettier (staged `.ts/.tsx`)
- **pre-push:** `pnpm typecheck` + `pnpm test`
- **commit-msg:** no emoji (`apps/web/scripts/check-no-emoji-commit-msg.mjs`)

If `pnpm` isn't on PATH for hooks, they fail with exit 127. Run
lint/format manually and commit with `--no-verify` only when the failure
is environmental — never to bypass a real failure.

## Environment

Copy `apps/web/.env.example` → `apps/web/.env.local`. Required:
`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_*`,
`GITHUB_CLIENT_*`, `GITHUB_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_*`,
`RESEND_API_KEY`, `ANTHROPIC_API_KEY`.

Build runs `node scripts/verify-env.mjs && next build`. Use `vercel env
pull` to sync from production.

## Naming debt to know about

Fields whose names reference deleted scope but whose code is alive.
Listed here so doc and reality stop drifting:

- `CachedScores.cohort_readiness` — written by `services/scoring.ts`,
  exposed via `/api/builder/scores`.
- `NotificationPreference.email.coachDrafts` — written by
  `/api/builder/me/notifications`, mapped in `lib/unsubscribeToken.ts`.
- `Builder.evidenceTrack` — read by `/api/builder/me/page-strength`
  and exposed via `/api/builders/[handle]`.

All three rename Firestore-stored fields. Either backfill or read-compat
shim before flipping — don't half-rename.

## Domain reference

`DOMAIN.md` has the entity ERD, invariants with `file:line` citations,
lifecycles, and named constants. Read it before changing schemas or
state machines — Zod in `@buffalo/schema` describes shape, `DOMAIN.md`
describes rules.
