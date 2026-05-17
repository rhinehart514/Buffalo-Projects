# Testing Specs — Buffalo Open-Source Accelerator Protocol

> Unit, integration, E2E testing strategy, fixtures, mocking, and coverage targets.

**Status:** Reference, partially aspirational. Current commands live in
[../../../DEVELOPMENT_GUIDE.md](../../../DEVELOPMENT_GUIDE.md), and current test files
live under `apps/web`.

## What this is

The testing infrastructure for Buffalo. Defines what to test, how to test it, coverage targets, fixture strategies, and CI integration. This spec ensures quality gates are meaningful without being bureaucratic.

## Stack (locked)

- **Unit/Integration:** Vitest.
- **Component:** Vitest + Testing Library.
- **E2E:** Playwright.
- **Firebase:** `@firebase/rules-unit-testing` + emulator suite.
- **API Mocking:** MSW (Mock Service Worker) for external APIs.
- **Fixtures:** Zod schemas drive test data generation.
- **Coverage:** Vitest coverage (v8 provider).

## Directory index

| Doc                                      | Module                                                     | Status |
| ---------------------------------------- | ---------------------------------------------------------- | ------ |
| [01-strategy.md](./01-strategy.md)       | Testing philosophy, what to test, coverage targets         | v1     |
| [02-unit.md](./02-unit.md)               | Service layer unit tests, mocking patterns                 | v1     |
| [03-integration.md](./03-integration.md) | API route tests, Firestore rules, cross-service            | v1     |
| [04-e2e.md](./04-e2e.md)                 | Playwright flows, visual regression, accessibility         | v1     |
| [05-fixtures.md](./05-fixtures.md)       | Test data factories, seeding, cleanup                      | v1     |
| [06-ci.md](./06-ci.md)                   | CI pipeline integration, parallelization, flake management | v1     |

## Testing philosophy

### 1. Test behavior, not implementation

- Tests verify outcomes, not internal calls.
- Refactors shouldn't break tests unless behavior changes.
- One assertion per concept (not per line).

### 2. Pyramid, not ice cream cone

```
        E2E (few, critical paths)
       /                        \
      /    Integration (moderate)\
     /                            \
    /      Unit (many, fast)       \
   /_________________________________\
```

- Unit tests: fast, isolated, many.
- Integration tests: verify boundaries.
- E2E tests: critical user journeys only.

### 3. Flaky tests are broken tests

- No retries to mask flakiness.
- Flaky test = immediate investigation.
- Quarantine don't ignore.

### 4. Tests are documentation

- Test names describe expected behavior.
- Fixtures show valid data shapes.
- Edge case tests document constraints.

## Coverage targets

| Layer                       | Target             | Rationale                       |
| --------------------------- | ------------------ | ------------------------------- |
| Services (`apps/web/src/services/*`) | ≥ 80%              | Business logic core             |
| API routes (`apps/web/app/api/**`)   | ≥ 60%              | Thin handlers, services do work |
| Components (critical)       | ≥ 60%              | Forms, auth, data display       |
| Components (presentational) | No target          | Cost/benefit poor               |
| Agent prompts               | 100% eval coverage | Every prompt has eval suite     |
| Firestore rules             | 100%               | Security-critical               |

Coverage is a guide, not a goal. 80% of garbage tests is worse than 50% of good ones.

## Build order

1. **01-strategy.md** — philosophy and targets (foundational)
2. **05-fixtures.md** — test data infrastructure
3. **02-unit.md** — service layer tests
4. **03-integration.md** — API and rules tests
5. **04-e2e.md** — Playwright flows
6. **06-ci.md** — pipeline integration

## Total estimate

| Module         | Days             |
| -------------- | ---------------- |
| 01-strategy    | 1                |
| 02-unit        | 4                |
| 03-integration | 5                |
| 04-e2e         | 6                |
| 05-fixtures    | 3                |
| 06-ci          | 2                |
| **Total**      | **~21 eng-days** |

Note: Testing effort is ongoing. This estimate covers initial infrastructure and critical path coverage. Each backend/frontend spec includes its own testing allocation.

## Definition of done (per doc)

A testing spec is "done" when:

1. Scope clearly defined (what's tested, what's not).
2. Example tests provided for each pattern.
3. Tooling and configuration specified.
4. CI integration documented.
5. Failure handling (flakes, timeouts) addressed.
6. Estimate in engineering-days.
