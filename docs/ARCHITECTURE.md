# Technical Architecture - Buffalo Projects

## Overview

Buffalo Projects is a Next.js 15 application built on the App Router. The
codebase is organized around three main areas:

- `app/`: routes, layouts, server handlers, and API endpoints
- `src/`: reusable UI, domain logic, stores, hooks, and service modules
- `tests/` and `src/**/__tests__`: end-to-end, integration, and unit coverage

At a high level, the product combines a public marketing/discovery surface with
an authenticated workspace experience for building, documenting, and publishing
projects.

```mermaid
graph TD
    A["Next.js App Router"] --> B["Public routes"]
    A --> C["Authenticated routes"]
    A --> D["API routes"]

    B --> E["Landing, builders, programs, cohorts"]
    C --> F["Workspace editor, dashboard, admin"]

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

## Runtime Model

### Route architecture

- Public pages live under route groups such as `app/(public)`.
- Auth flows live under `app/(auth)`.
- Signed-in product surfaces live under `app/(authenticated)`.
- Server endpoints live under `app/api/**`.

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
`src/stores/`.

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

Service modules under `src/services/` and `src/domain/` encapsulate most of the
business logic.

Major responsibilities include:

- `firebase*` services for auth, Firestore, Storage, and admin access
- `database/*` modules for structured Firestore access by resource type
- import and scraping flows for GitHub, URLs, and external content
- AI-assisted extraction and guidance flows via Gemini
- notifications, email, analytics, and accelerator/program workflows
- local/offline storage helpers where the UI needs resilient behavior

The `src/domain/` directory carries more explicit domain modeling for platform
and workspace concepts, while `src/services/` handles operational integration
work.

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

Reusable UI is centered in `src/components/`, with a few clear clusters:

- `ui/` and `ui-next/` for shared primitives
- `workspace/` for the editor and project-building experience
- `notifications/`, `import/`, `auth/`, and `layout/` for feature-specific
  modules
- `unified/` for shared app-facing composition patterns

The repo currently contains both legacy and newer UI primitive layers, which is
useful for shipping but worth keeping an eye on so the design system does not
fragment further.

## Security Boundaries

Important security boundaries in the current design:

- privileged operations are routed through `app/api/**`
- Firebase rules enforce access control for user data
- auth tokens gate protected server calls
- sanitization utilities reduce unsafe content handling risk
- admin-only flows are verified server-side, not just hidden in the UI

## Testing Strategy

The project uses a layered testing strategy:

- Vitest for unit and component tests
- route-handler tests for API behavior
- Firestore and Storage rules tests under `src/test/integration`
- Playwright for end-to-end coverage in `tests/*.next.spec.ts`

Current strengths:

- strong breadth across UI, stores, services, and API routes
- good coverage of error-path behavior
- E2E coverage for public pages, auth flows, accessibility, and responsive
  behavior

Current tradeoff:

- coverage is broad but still uneven across the full route tree, so the suite is
  more valuable as a regression net than as proof of exhaustive verification

## Operational Notes

- `npm run typecheck` is a meaningful gate and should stay green.
- `npm run lint` is the primary static hygiene check.
- `npm test` produces coverage output and catches most unit/regression issues.
- `npm run test:e2e` validates browser behavior across desktop and mobile
  profiles.

## Known Architecture Tensions

These are the main areas to watch as the product grows:

- public product pages, accelerator/program flows, and workspace tooling all
  live in one repo, which increases surface area quickly
- the service layer is productive, but some modules are broad enough that they
  will eventually need further decomposition
- the design system currently spans multiple primitive layers
- offline-friendly behavior is a product strength, but it raises complexity for
  sync, consistency, and test coverage

## Recommended Direction

If the team keeps investing here, the highest-value architecture improvements
are:

- continue splitting large service and screen modules into narrower units
- keep public-site concerns and authenticated-app concerns cleanly separated
- raise test coverage in high-risk routes rather than chasing blanket coverage
- consolidate shared UI primitives so there is one obvious system for new work
