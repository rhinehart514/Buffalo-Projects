# Testing Guide

This is the current contributor-facing testing guide for the monorepo. The
larger historical testing specs live in
[archived testing specs](./archived/specs/testing/00-README.md).

## Current Test Layout

```text
apps/web/vitest.config.ts       Vitest config
apps/web/playwright.config.ts   Playwright config
apps/web/__tests__/             root app tests
apps/web/src/**/__tests__/      unit and integration tests near source
apps/web/src/test/              test setup and shared mocks
apps/web/tests/                 Playwright E2E specs
```

Shared packages currently rely on TypeScript checks. Add package-local tests
only when a package starts carrying enough behavior to justify them.

## Common Commands

Run these from the repo root:

```bash
pnpm check
pnpm test
pnpm test:e2e
pnpm check:deep
```

Useful targeted commands:

```bash
pnpm --filter @buffalo/web exec vitest run src/services/__tests__/projectService.test.ts --coverage.enabled=false
pnpm --filter @buffalo/web exec vitest run -t "creates a project"
pnpm test:e2e -- --project=chromium tests/public-pages.next.spec.ts
```

`pnpm test` runs with coverage thresholds. For a narrow file-level loop, use
`vitest run ... --coverage.enabled=false` and finish with `pnpm check` or the
relevant broader gate.

## What To Test

- Pure package logic: focused unit tests when behavior goes beyond simple types.
- Web services and API helpers: Vitest tests near the service or route.
- Firebase-dependent behavior: prefer existing mocks and emulator-backed
  integration tests; see [Firebase mocking strategy](./testing/firebase-mocking-strategy.md).
- User journeys and route behavior: Playwright specs under `apps/web/tests/`.
- Launch surface changes: `pnpm --filter @buffalo/web verify:launch-surface`.

## PR Rule

Match the test to the risk. Copy-only and docs-only changes can use `pnpm check`.
Behavior changes need targeted tests plus the relevant gate. UI workflow changes
should include a browser check or Playwright coverage when the route is
important to the project workflow.
