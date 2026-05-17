# Technical Architecture - Buffalo Projects

## Overview

Buffalo Projects is a pnpm monorepo centered on a Next.js 15 App Router
application. The codebase is organized around three main areas:

- `apps/web/app/`: routes, layouts, server handlers, and API endpoints
- `apps/web/src/`: reusable UI, stores, hooks, and production service modules
- `packages/`: portable schema, project.md, density, core ports, and adapters
- `apps/web/tests/` and `apps/web/src/**/__tests__`: end-to-end, integration, and unit coverage

At a high level, the product combines a public marketing/discovery surface with
an authenticated product experience for builders — dashboards, project
management, cohort tools, and admin surfaces.

```mermaid
graph TD
    A["Next.js App Router"] --> B["Public routes"]
    A --> C["Authenticated routes"]
    A --> D["API routes"]

    B --> E["Landing, project pages, builders, cohorts, opportunities"]
    C --> F["Dashboard, project mgmt, cohort tools, admin"]

    F --> G["Zustand stores"]
    F --> H["Client components and hooks"]
    G --> I["Service layer"]
    D --> I

    I --> J["Firebase Auth"]
    I --> K["Firestore"]
    I --> L["Firebase Storage"]
    I --> M["External integrations"]

    M --> N["Gemini"]
    M --> O["GitHub"]
    M --> P["Email / notifications"]
    M --> Q["Analytics"]
```

## Workspace Packages

The monorepo starts small on purpose:

- `@buffalo/schema` owns the portable project, profile, and vouch schemas.
- `@buffalo/projectmd` serializes a project into the durable `project.md` artifact.
- `@buffalo/density` scores project completeness as a pure function.
- `@buffalo/core` defines repository and service ports that do not depend on Next.js.
- `@buffalo/firebase` is the Firebase adapter boundary.

The core architectural rule is that packages do not import from `apps/web`.
Next.js route handlers and React components can import domain packages, but the
domain packages must remain plain TypeScript.

## Runtime Model

### Route architecture

- Public pages live under route groups such as `apps/web/app/(public)`.
- Auth flows live under `apps/web/app/(auth)`.
- Signed-in product surfaces live under `apps/web/app/(authenticated)`.
- Server endpoints live under `apps/web/app/api/**`.

This gives the repo a clear split between marketing UX, authenticated product
UX, and server-side integration code.

### Client and server responsibilities

- Server components and route handlers handle routing, metadata, and API work.
- Client components power interactive flows like dashboards, editors, forms,
  and dialogs.
- API routes act as the server boundary for admin actions, imports, analytics,
  notifications, and publishing flows.

## State Management

The app uses Zustand for shared client state, with stores primarily under
`apps/web/src/stores/`.

Common patterns:

- UI and session state are kept in focused stores such as auth, chat, group,
  updates, and workspace stores.
- Workspace state is split into slices for core behavior, canvas behavior, and
  encryption concerns.
- Stores delegate business logic to service modules instead of embedding heavy
  persistence logic directly in React components.

Typical flow:

```text
User action
-> client component
-> store action
-> service module
-> Firebase / local persistence / external API
-> store update
-> UI re-render
```

## Service Layer

Service modules under `apps/web/src/services/` encapsulate production
integration logic. Portable product logic should move into `packages/` when it
is needed by more than the web app.

Major responsibilities include:

- `firebase*` services for auth, Firestore, Storage, and admin access
- `database/*` modules for structured Firestore access by resource type
- import and scraping flows for GitHub, URLs, and external content
- AI-assisted extraction and guidance flows via Gemini
- notifications, email, analytics, and accelerator/program workflows
- local/offline storage helpers where the UI needs resilient behavior

Portable domain modeling belongs in `packages/`. The existing
`apps/web/src/services/` layer remains the production integration layer until
individual services are extracted behind the `@buffalo/core` ports.

## Data and Persistence

Primary persistence layers:

- Firebase Auth for identity
- Firestore for application data
- Firebase Storage for uploaded files and assets
- browser storage for client-side persistence and offline-friendly workflows

The architecture is intentionally hybrid:

- canonical shared data lives in Firebase
- responsive editing and some resilience behavior are supported on the client
- route handlers protect privileged operations and server-side integrations

## UI Architecture

Reusable UI is centered in `apps/web/src/components/`, with a few clear clusters:

- `ui/` and `ui-next/` for shared primitives
- `workspace/` for cohort workspace tools (BMC, documents, journey)
- `notifications/`, `import/`, `auth/`, and `layout/` for feature-specific
  modules
- `unified/` for shared app-facing composition patterns

## Security Boundaries

Important security boundaries in the current design:

- privileged operations are routed through `apps/web/app/api/**`
- Firebase rules enforce access control for user data
- auth tokens gate protected server calls
- sanitization utilities reduce unsafe content handling risk
- admin-only flows are verified server-side, not just hidden in the UI

## Testing Strategy

The project uses a layered testing strategy:

- Vitest for unit and component tests
- route-handler tests for API behavior
- Firestore and Storage rules tests under `apps/web/src/test/integration`
- Playwright for end-to-end coverage in `apps/web/tests/*.next.spec.ts`

Current strengths:

- strong breadth across UI, stores, services, and API routes
- good coverage of error-path behavior
- E2E coverage for public pages, auth flows, accessibility, and responsive
  behavior

Current tradeoff:

- coverage is broad but still uneven across the full route tree, so the suite is
  more valuable as a regression net than as project of exhaustive verification

## Operational Notes

- `pnpm typecheck` is a meaningful gate and should stay green.
- `pnpm lint` is the primary static hygiene check.
- `pnpm test` produces coverage output and catches most unit/regression issues.
- `pnpm test:e2e` validates browser behavior across desktop and mobile
  profiles.

## Known Architecture Tensions

These are the main areas to watch as the product grows:

- public product pages, cohort flows, and dashboard tooling all live in one
  repo, which increases surface area quickly
- the service layer is productive, but some modules are broad enough that they
  will eventually need further decomposition
- the design system currently spans multiple primitive layers
- client-side persistence for draft state raises complexity for sync and
  test coverage
