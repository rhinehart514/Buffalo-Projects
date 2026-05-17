# 01 · Testing Strategy

> Philosophy, coverage targets, what to test, and what to skip.

## Purpose

Define what quality means for Buffalo and how we verify it. This isn't about 100% coverage — it's about confidence. Confidence that deploys won't break production, that regressions get caught, and that the system behaves as designed.

## Dependencies

None — this is foundational.

---

## 1.1 Testing philosophy

### Test behavior, not implementation

```ts
// BAD: tests implementation
test('calls fetchUser then setUser', () => {
  expect(fetchUser).toHaveBeenCalledWith(userId);
  expect(setUser).toHaveBeenCalledWith(userData);
});

// GOOD: tests behavior
test('displays user name after loading', async () => {
  render(<Profile userId="123" />);
  await waitFor(() => {
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });
});
```

### One concept per test

Each test should fail for exactly one reason. If it can fail for multiple reasons, split it.

```ts
// BAD: multiple concepts
test('user flow', () => {
  expect(createUser()).toBeTruthy();
  expect(loginUser()).toBeTruthy();
  expect(updateProfile()).toBeTruthy();
});

// GOOD: one concept
test('createUser returns user with generated ID', () => { ... });
test('loginUser sets session cookie', () => { ... });
test('updateProfile persists changes', () => { ... });
```

### Tests as documentation

Test names should read like a spec:

```ts
describe("VouchService", () => {
  describe("createVouch", () => {
    it("creates vouch with pending status when creator is builder");
    it("creates vouch with verified status when creator is partner");
    it("rejects self-vouching");
    it("rejects duplicate vouch for same skill");
    it("notifies recipient via notification service");
  });
});
```

### Flaky tests are broken tests

- No automatic retries to mask flakiness
- Flaky test discovered = immediate investigation
- Root causes: timing, shared state, external dependencies
- Fix or quarantine — never ignore

---

## 1.2 Testing pyramid

```
                    ┌─────────┐
                    │   E2E   │  Few, critical paths
                    │  Tests  │  Slow, flaky risk
                    ├─────────┤
                    │         │
                 ┌──┴─────────┴──┐
                 │  Integration  │  Moderate count
                 │    Tests      │  Verify boundaries
                 ├───────────────┤
                 │               │
              ┌──┴───────────────┴──┐
              │     Unit Tests      │  Many, fast
              │                     │  Isolated logic
              └─────────────────────┘
```

### Unit tests

- **What:** Individual functions, pure logic, utilities
- **How:** Vitest, mock dependencies
- **Speed:** < 10ms per test
- **Count:** Hundreds to thousands

### Integration tests

- **What:** Service + database, API handlers, cross-module flows
- **How:** Vitest + Firebase emulator, real HTTP calls
- **Speed:** 50-500ms per test
- **Count:** Dozens to hundreds

### E2E tests

- **What:** Critical user journeys through the full stack
- **How:** Playwright against deployed preview
- **Speed:** 5-30 seconds per test
- **Count:** Tens (not hundreds)

---

## 1.3 Coverage targets

| Layer                       | Target    | Rationale                       |
| --------------------------- | --------- | ------------------------------- |
| Services (`apps/web/src/services/*`) | ≥ 80%     | Core business logic             |
| Domain (`apps/web/src/domain/*`)     | ≥ 80%     | Business rules                  |
| API routes (`apps/web/app/api/**`)   | ≥ 60%     | Thin handlers, services do work |
| Utilities (`apps/web/src/lib/*`)     | ≥ 90%     | Shared, high-leverage           |
| Components (critical)       | ≥ 60%     | Forms, auth flows, data display |
| Components (presentational) | No target | Cost/benefit poor               |
| Agent prompts               | 100% eval | Every prompt has eval suite     |
| Firestore security rules    | 100%      | Security-critical               |

### Coverage as a guide

Coverage is a smell detector, not a goal:

- Low coverage in important code = investigate
- High coverage with bad tests = false confidence
- 80% of good tests > 100% of checkbox tests

---

## 1.4 What to test

### Always test

- **Business logic:** The rules that make Buffalo work
- **Data transformations:** Evidence normalization, metric calculations
- **Security boundaries:** Auth checks, permission gates
- **API contracts:** Request/response shapes
- **Error paths:** What happens when things fail
- **Agent behavior:** Prompts produce expected outputs

### Test strategically

- **State management:** Complex flows, not simple getters
- **Components:** Interactive behavior, not render output
- **Integrations:** Happy path + key failure modes

### Skip or minimize

- **Trivial code:** Getters, setters, pass-through functions
- **Framework code:** React rendering, Next.js routing
- **Styling:** Visual appearance (use Storybook instead)
- **Generated code:** Types, GraphQL operations

---

## 1.5 What to skip

### Explicitly not tested

- **Console logging:** It's debug output
- **Third-party library internals:** Trust the dependency
- **Environment-specific code:** Use feature flags instead
- **One-off scripts:** Manual verification sufficient

### Test manually instead

- **Visual design:** Storybook + human review
- **Email templates:** Preview + test send
- **PDF generation:** Sample output review
- **Analytics events:** PostHog dashboard verification

---

## 1.6 Test naming

### Pattern

```
[unit] [methodName] [scenario] [expected outcome]
```

### Examples

```ts
// Unit tests
"calculateDriftScore returns 0 for builder with activity today";
"calculateDriftScore returns 100 for builder inactive 30+ days";

// Integration tests
"POST /api/builder/me/projects creates project and returns 201";
"POST /api/builder/me/projects with invalid body returns 400 with validation errors";

// E2E tests
"new builder can complete onboarding and create first project";
"organizer can approve coach draft and send to cohort";
```

---

## 1.7 Test organization

### Directory structure

```
apps/web/src/
├── services/
│   ├── vouchService.ts
│   └── __tests__/
│       └── vouchService.test.ts
├── domain/
│   ├── builder/
│   │   ├── calculateDrift.ts
│   │   └── __tests__/
│   │       └── calculateDrift.test.ts
└── lib/
    ├── tokenEncryption.ts
    └── __tests__/
        └── tokenEncryption.test.ts

apps/web/tests/
├── integration/
│   ├── api/
│   │   └── builder.test.ts
│   └── firestore/
│       └── rules.test.ts
└── e2e/
    ├── auth.spec.ts
    ├── builder-onboarding.spec.ts
    └── organizer-cohort.spec.ts
```

### Colocation principle

Unit tests live next to the code they test. Integration and E2E tests live in `apps/web/tests/`.

---

## 1.8 Test independence

### Each test must

- Set up its own state
- Clean up after itself
- Not depend on other tests' output
- Pass when run in isolation
- Pass when run in any order

### Shared setup

Use `beforeEach`, not `beforeAll`:

```ts
// BAD: shared state across tests
let user: User;
beforeAll(async () => {
  user = await createTestUser();
});

// GOOD: isolated state per test
beforeEach(async () => {
  user = await createTestUser();
});

afterEach(async () => {
  await cleanupTestUser(user.id);
});
```

---

## 1.9 Test data

### Factories over fixtures

```ts
// BAD: static fixture
const testUser = {
  id: "123",
  name: "Test User",
  email: "test@example.com",
};

// GOOD: factory with overrides
function createTestUser(overrides: Partial<User> = {}): User {
  return {
    id: `user-${uuid()}`,
    name: faker.person.fullName(),
    email: faker.internet.email(),
    createdAt: new Date(),
    ...overrides,
  };
}
```

### Realistic data

Use Faker or similar for realistic test data. Catch edge cases that `test123` won't find.

See `05-fixtures.md` for full test data strategy.

---

## 1.10 CI integration

### Required checks before merge

1. Lint passes
2. Typecheck passes
3. Unit tests pass
4. Integration tests pass
5. E2E tests pass (against preview deployment)

### Blocking vs warning

- **Blocking:** Tests that verify correctness
- **Warning:** Coverage thresholds, performance benchmarks

### Test timing budget

| Suite       | Budget | Max    |
| ----------- | ------ | ------ |
| Unit        | 2 min  | 4 min  |
| Integration | 3 min  | 6 min  |
| E2E         | 5 min  | 10 min |
| **Total**   | 10 min | 20 min |

---

## 1.11 When to write tests

### TDD (Test-Driven Development)

Useful for:

- Complex business logic
- Algorithms
- API contracts

```
1. Write failing test
2. Write minimal code to pass
3. Refactor
4. Repeat
```

### Test-after

Useful for:

- Exploratory work
- UI components
- Integration points

Write tests after the implementation stabilizes.

### Bug-driven

Every bug fix gets a test:

```ts
// This test prevents regression of bug #123
it("handles negative revenue values without crashing", () => {
  // Bug: negative revenue caused NaN in percentage calc
  const result = calculateGrowth(-100, 50);
  expect(result).toBe(-150); // -150% growth
});
```

---

## 1.12 Estimate

| Area                   | Days |
| ---------------------- | ---- |
| Strategy documentation | 0.5  |
| Coverage configuration | 0.25 |
| CI integration setup   | 0.25 |

**Total: ~1 engineering-day**
