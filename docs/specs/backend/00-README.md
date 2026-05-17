# Backend Specs — Buffalo Open-Source Accelerator Protocol

> Active backend specifications for the current project workflow. Read the
> directory index below before treating a spec as build guidance.

**Status:** Reference, partially aspirational. Use [../../DEVELOPMENT_GUIDE.md](../../DEVELOPMENT_GUIDE.md)
and [../../ARCHITECTURE.md](../../ARCHITECTURE.md) for current repo commands and
monorepo boundaries before implementing from these specs.

## What this is

The business-logic and backend layer for Buffalo: data model, APIs, background jobs, agent runtimes, webhook handlers, and outbound integrations. Frontend surfaces are out of scope here — each doc lists the routes it serves but not the React.

This is the spec an engineer builds against. Not a pitch deck.

## Stack (locked)

- **Runtime:** Next.js 15 app router (Node 20+), deployed on Vercel.
- **Database:** Firebase Firestore (native mode, multi-region).
- **Auth:** Firebase Auth (LinkedIn OAuth primary, email/password secondary).
- **Storage:** Firebase Storage (media, exports).
- **Admin:** `firebase-admin` 13.x via `apps/web/src/services/firebaseAdmin.ts`.
- **Validation:** Zod 4 at every API boundary. Never trust raw request bodies.
- **Rate limiting:** `@upstash/ratelimit` + `@upstash/redis`.
- **Email:** Nodemailer transport (`apps/web/src/services/emailTransport.ts`), wrappers in `apps/web/src/services/notificationService.ts`. Provider swappable (Resend primary, SMTP fallback).
- **SMS:** Twilio (new in v1).
- **LLM:** Anthropic SDK (`@anthropic-ai/sdk`) — Claude Sonnet 4.6 primary, Haiku 4.5 cheap path. Prompt caching enabled on system prompts and long context blocks (5-min TTL).
- **GitHub:** `@octokit/rest` for REST, webhooks via signed payloads.
- **Analytics:** PostHog server-side events for agent invocations, webhook deliveries, partner dashboard views.

## Conventions

### 1. API shape

- Every route lives under `apps/web/app/api/<domain>/<resource>/route.ts` or `apps/web/app/api/<domain>/<resource>/[id]/route.ts`.
- Every handler:
  1. Authenticates (Firebase ID token via `Authorization: Bearer` header) using `verifyRole` (`apps/web/src/lib/roleAuth.ts`) or `verifyBuilder`.
  2. Validates request body with a Zod schema. Reject with 400 on parse failure.
  3. Rate-limits via Upstash (by uid or by IP for public endpoints).
  4. Performs the work via a service in `apps/web/src/services/*Service.ts`.
  5. Returns `NextResponse.json(data, { status })`. Never return secrets.
- Services are pure functions of `(adminDb, args) → result`. No direct `NextResponse` imports in services.
- Errors thrown from services become 500 unless they are typed `AppError` subclasses (`BadRequestError → 400`, `NotFoundError → 404`, etc.).

### 2. Data access

- **Admin side** (server): `adminDb` from `@/services/firebaseAdmin`. Bypasses security rules. Used in all API routes.
- **Client side**: `db` from `@/services/firebase`. Subject to security rules.
- **Security rules** (`firestore.rules`) enforce defense-in-depth: even if an API route is buggy, the rules reject unauthorized writes.
- **Collection paths** documented in `01-data-model.md`. Never invent new collection paths without updating that doc.

### 3. Secrets

- OAuth tokens (GitHub, Square, Instagram, LinkedIn, GBP) are **encrypted at rest** via `apps/web/src/lib/tokenEncryption.ts` (AES-GCM with env-rooted key). Never stored plaintext.
- API keys for external services live in environment variables. Never committed. Never logged.
- Builder-generated API keys are stored as SHA-256 hashes only. Verification compares hashes.

### 4. Agents

Agents are deterministic scaffolds around LLM calls. Each agent has:

- A **fixed tool surface** (functions the agent may call; nothing outside the list).
- A **system prompt** versioned in code, with prompt cache markers.
- **Structured output** (JSON schema enforced by Zod) — no free-form text consumed downstream.
- **Full audit trail** — every invocation logs to `agentActions/{id}` with input, output, cost, latency, approval state.
- **Human approval gates** before any externally visible action (email send, booked meeting, money change).

See `07-coach-agent.md` and `08-operator-agent.md`. Deferred agent specs live
under `docs/archived/specs/backend/`.

### 5. Webhooks

Every inbound webhook:

1. Verifies a provider-specific signature (HMAC for GitHub/Square; capability-based URL tokens for Substack polling).
2. Idempotency key applied (provider event ID + our namespace). Duplicate event → 200 noop.
3. Persisted raw to `webhookDeliveries/{id}` for replay/audit.
4. Dispatches to the relevant service (always async — return 2xx fast, process in a queued task).

### 6. Testing

- **Unit**: Vitest on services. Mock Firestore via `@firebase/rules-unit-testing` or emulator.
- **Integration**: Playwright against local emulator + real Next.js.
- **Contract**: Zod schemas drive both request validation AND test fixtures.
- Coverage targets: services ≥ 80%, API handlers ≥ 60% (they're thin).

### 7. Errors and observability

- Every error gets a stable `code` field (e.g. `BUILDER_NOT_FOUND`, `EVIDENCE_SYNC_FAILED`). Frontend maps codes to user messages.
- PostHog events at key points: `webhook.received`, `agent.invoked`, `milestone.published`, `vouch.created`, `sponsor.stage.changed`.
- Failures logged with context (not stack traces leaked to client).

## Build order

Each doc ends with an **estimate** (in engineering-days). The build order minimizes dependencies:

1. **01-data-model.md** (foundations — all others depend on this)
2. **02-auth-rbac.md** (security gates — all others depend on this)
3. **03-evidence-ingestion.md** (first user-visible value)
4. **04-builder-domain.md** (CRUD the evidence sits under)
5. **05-cohort-domain.md** (cohort structure to run programs)
6. **07-coach-agent.md** (the v1 differentiator — can ship after evidence + builder)
7. **12-notifications.md** (transactional + digest email + SMS inbound)
8. **08-operator-agent.md** (organizer agent — after cohort domain stable)

## Directory index

| Doc                                                                          | Module                                                     | Status |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------- | ------ |
| [01-data-model.md](./01-data-model.md)                                       | Firestore schema, entity types, indexes, migrations        | v1     |
| [02-auth-rbac.md](./02-auth-rbac.md)                                         | Roles, custom claims, verifyRole, security rules           | v1     |
| [03-evidence-ingestion.md](./03-evidence-ingestion.md)                       | GitHub, Square, Instagram, Substack, Manual, SMS/Email     | v1     |
| [04-builder-domain.md](./04-builder-domain.md)                               | Profile, projects, milestones, vouches, metrics            | v1     |
| [05-cohort-domain.md](./05-cohort-domain.md)                                 | Chapters, cohorts, pods, demo day, sessions                | v1     |
| [07-coach-agent.md](./07-coach-agent.md)                                     | Builder-facing LLM agent (pitches, summaries, drift)       | v1     |
| [08-operator-agent.md](./08-operator-agent.md)                               | Organizer-facing LLM agent (pods, comms, follow-ups)       | v1     |
| [12-notifications.md](./12-notifications.md)                                 | Email outbound + inbound, SMS, digests                     | v1     |
| [13-product-judgment-and-matching.md](./13-product-judgment-and-matching.md) | Low-bar artifacts, evidence maturity, open-source matching | v1     |

## Archived / Deferred Specs

| Doc | Module | Status |
| --- | --- | --- |
| [06-partner-domain.md](../../archived/specs/backend/06-partner-domain.md) | University roster, employer candidates, outcomes, sponsors | Archived deferred |
| [09-verifier-agent.md](../../archived/specs/backend/09-verifier-agent.md) | Integrity agent (vouch/metric/URL plausibility) | Archived deferred |
| [10-matcher-agent.md](../../archived/specs/backend/10-matcher-agent.md) | Employer matcher (alumni ↔ postings, intros) | Archived deferred |
| [11-federation.md](../../archived/specs/backend/11-federation.md) | Chapter CRUD, forking, cross-chapter alumni | Archived deferred |

## Non-goals for v1

Explicitly deferred so no one builds them by accident:

- Stripe, PayPal, or any payment gateway (sponsor invoicing is manual wire/check).
- ATS integrations (Greenhouse, Lever) — v2.
- Full-text search infra (Algolia/Meilisearch) — Firestore array-contains + in-memory filter is sufficient until ~10K builders.
- Multi-region data residency.
- Mobile apps (the PWA covers the mobile-first logging UX).

## Definition of done (per doc)

A backend spec is "done" when:

1. Data model is explicit (types + collection paths + indexes).
2. Every endpoint has method, path, auth, request shape, response shape, error cases.
3. Every business rule is named with a rationale.
4. Agent specs include tool list, prompt shape, autonomy level, and evals.
5. Testing plan calls out the happy path + two edge cases.
6. Estimate is in engineering-days (realistic, not aspirational).

## Total estimate

Roll-up of the per-doc estimates. Sequential worst case; several modules parallelize (evidence providers, notifications, agents) so elapsed time is shorter than the sum with two-plus engineers.

**v1 — everything needed to run a flagship cohort end-to-end:**

| Module                | Days              |
| --------------------- | ----------------- |
| 01-data-model         | 4.5               |
| 02-auth-rbac          | 5.5               |
| 03-evidence-ingestion | 32                |
| 04-builder-domain     | 17                |
| 05-cohort-domain      | 17                |
| 07-coach-agent        | 21                |
| 08-operator-agent     | 19                |
| 12-notifications      | 26                |
| **active reference total** | **~142 eng-days** |

Longest pole: Instagram graph API review inside 03-evidence-ingestion (calendar weeks, not eng-days). Start it week 1 regardless of build order.

**Deferred (v2 / v2.5):**

| Module             | Days             | Gate                                                     |
| ------------------ | ---------------- | -------------------------------------------------------- |
| 06-partner-domain  | 19               | after the hosted project workflow has real partner demand |
| 09-verifier-agent  | 15               | after first integrity incident or scale past 1K builders |
| 10-matcher-agent   | 17               | after cohort 2 ships with employer partners              |
| 11-federation      | 20               | after a second chapter commits to running a cohort       |
| **deferred total** | **~71 eng-days** |                                                          |

## Glossary

Domain nouns used across the specs. Defined once here.

- **Builder** — an individual building something real (student, early founder, operator). Primary user.
- **Project** — the thing a builder is building. One builder, many projects.
- **Milestone** — a dated, evidence-backed update on a project (shipped, revenue, user count).
- **Evidence** — machine- or human-logged facts (commits, revenue, followers, manual uploads) that back milestones and metrics.
- **Vouch** — a named, typed endorsement from one builder/partner about another (skill, project, work ethic). Audit trail, not blockchain.
- **Pod** — a ~6-builder subgroup within a cohort for weekly syncs and peer vouching.
- **Cohort** — a time-boxed group (e.g. "Fall '26 Buffalo") running a program together, typically 10 weeks.
- **Chapter** — a geographic/institutional instance (e.g. "Buffalo", "NYC"). Runs its own cohorts. Federated in v2.
- **Partner** — external stakeholder with a dashboard: **University** (roster, outcomes) or **Employer** (candidates, intros).
- **Sponsor** — a partner paying for cohort access. Has a funnel stage (lead → contracted → billed).
- **Agent** — a deterministic LLM scaffold with fixed tools, structured output, and human approval gates. Four flavors: Coach (builder-facing), Operator (organizer-facing), Verifier (integrity), Matcher (employer).
- **Demo day** — end-of-cohort event where builders present to partners, employers, and investors.

## External accounts to provision (day 1)

Before any module boots. Each per-doc spec names the exact env var keys it reads; what follows is the accounts/credentials list so procurement and Meta review don't become the critical path.

- **Firebase** project (Firestore native, Auth, Storage) — one dev, one prod.
- **Anthropic** API key with Claude Sonnet 4.6 + Haiku 4.5 access and prompt caching enabled.
- **Upstash** Redis (rate limit + queued work).
- **Resend** (primary email) + generic SMTP credentials (fallback).
- **Twilio** account + provisioned long-code or toll-free number (SMS inbound/outbound).
- **GitHub App** (not OAuth app) — installable, with webhook secret.
- **Square** developer app — OAuth + webhook signature key.
- **Instagram / Meta** developer app — **start Meta review week 1**; everything else can wait.
- **Substack** — no API; capability-token polling, no account setup beyond per-builder URLs.
- **LinkedIn** OAuth app (primary Auth provider).
- **PostHog** project (server-side events).
- **Token encryption key** — 32-byte random, stored in secret manager; rotate via KMS in prod.

Missing env vars must fail loud at boot, not at first request. See `02-auth-rbac.md` for the startup preflight.
