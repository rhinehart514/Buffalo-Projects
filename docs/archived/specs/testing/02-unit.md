# 02 · Unit Tests

> Service layer testing, mocking patterns, and isolated logic verification.

## Purpose

Unit tests verify that individual functions and modules work correctly in isolation. They're fast, focused, and form the foundation of the test pyramid. A good unit test suite catches most bugs before they reach integration.

## Dependencies

- `01-strategy.md` — testing philosophy
- Vitest configured
- Test utilities established

---

## 2.1 Test runner setup

### Vitest configuration

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./apps/web/src/test/setup.ts"],
    include: ["apps/web/src/**/*.test.ts", "apps/web/src/**/*.test.tsx"],
    exclude: ["node_modules", "apps/web/tests/e2e"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: [
        "node_modules",
        "apps/web/src/test",
        "**/*.d.ts",
        "**/*.test.ts",
        "**/types.ts",
      ],
    },
    testTimeout: 10000,
  },
});
```

### Setup file

`apps/web/src/test/setup.ts`:

```ts
import "@testing-library/jest-dom";
import { vi } from "vitest";

// Mock environment variables
vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-buffalo");
vi.stubEnv("ANTHROPIC_API_KEY", "test-key");

// Reset mocks between tests
beforeEach(() => {
  vi.clearAllMocks();
});

// Silence console.error in tests (optional)
vi.spyOn(console, "error").mockImplementation(() => {});
```

---

## 2.2 Service testing

### Pure service functions

Services should be pure functions of `(dependencies, args) → result`:

```ts
// apps/web/src/services/vouchService.ts
export async function createVouch(
  db: Firestore,
  notificationService: NotificationService,
  input: CreateVouchInput,
): Promise<Vouch> {
  // Validate
  if (input.fromBuilderId === input.toBuilderId) {
    throw new BadRequestError("Cannot vouch for yourself");
  }

  // Create
  const vouch = { ...input, id: uuid(), createdAt: new Date() };
  await db.collection("vouches").doc(vouch.id).set(vouch);

  // Notify
  await notificationService.sendVouchReceived(vouch);

  return vouch;
}
```

### Test with mocks

```ts
// apps/web/src/services/__tests__/vouchService.test.ts
import { describe, it, expect, vi } from "vitest";
import { createVouch } from "../vouchService";
import {
  createMockFirestore,
  createMockNotificationService,
} from "@/test/mocks";

describe("VouchService", () => {
  describe("createVouch", () => {
    it("creates vouch document in Firestore", async () => {
      const db = createMockFirestore();
      const notificationService = createMockNotificationService();

      const input = {
        fromBuilderId: "alice",
        toBuilderId: "bob",
        type: "skill",
        skillTag: "react",
        content: "Great work on the dashboard",
      };

      const vouch = await createVouch(db, notificationService, input);

      expect(vouch.id).toBeDefined();
      expect(vouch.fromBuilderId).toBe("alice");
      expect(db.collection).toHaveBeenCalledWith("vouches");
    });

    it("rejects self-vouching", async () => {
      const db = createMockFirestore();
      const notificationService = createMockNotificationService();

      const input = {
        fromBuilderId: "alice",
        toBuilderId: "alice", // Same person
        type: "skill",
        skillTag: "react",
      };

      await expect(createVouch(db, notificationService, input)).rejects.toThrow(
        "Cannot vouch for yourself",
      );
    });

    it("sends notification to recipient", async () => {
      const db = createMockFirestore();
      const notificationService = createMockNotificationService();

      await createVouch(db, notificationService, {
        fromBuilderId: "alice",
        toBuilderId: "bob",
        type: "skill",
        skillTag: "react",
      });

      expect(notificationService.sendVouchReceived).toHaveBeenCalledWith(
        expect.objectContaining({
          fromBuilderId: "alice",
          toBuilderId: "bob",
        }),
      );
    });
  });
});
```

---

## 2.3 Mocking patterns

### Mock factories

```ts
// apps/web/src/test/mocks/firestore.ts
import { vi } from "vitest";

export function createMockFirestore() {
  const mockDoc = {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue({ exists: true, data: () => ({}) }),
    update: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
  };

  const mockCollection = {
    doc: vi.fn().mockReturnValue(mockDoc),
    add: vi.fn().mockResolvedValue({ id: "generated-id" }),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue({ docs: [], empty: true }),
  };

  return {
    collection: vi.fn().mockReturnValue(mockCollection),
    batch: vi.fn().mockReturnValue({
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      commit: vi.fn().mockResolvedValue(undefined),
    }),
    runTransaction: vi.fn(async (fn) =>
      fn({
        get: mockDoc.get,
        set: mockDoc.set,
        update: mockDoc.update,
      }),
    ),
  };
}
```

### Partial mocks

When you need real behavior with some overrides:

```ts
import { vi } from "vitest";
import * as dateUtils from "@/lib/dateUtils";

// Mock only specific functions
vi.spyOn(dateUtils, "now").mockReturnValue(new Date("2026-04-20"));

// Real implementation for others
// formatDate, parseDate, etc. use actual code
```

### External service mocks

```ts
// apps/web/src/test/mocks/anthropic.ts
export function createMockAnthropic() {
  return {
    messages: {
      create: vi.fn().mockResolvedValue({
        content: [{ type: "text", text: "Mock response" }],
        usage: { input_tokens: 100, output_tokens: 50 },
      }),
    },
  };
}
```

---

## 2.4 Testing async code

### Promises

```ts
it("resolves with user data", async () => {
  const user = await getUser("123");
  expect(user.name).toBe("Alice");
});

it("rejects with NotFoundError for missing user", async () => {
  await expect(getUser("nonexistent")).rejects.toThrow(NotFoundError);
});
```

### Multiple async operations

```ts
it("processes all items concurrently", async () => {
  const items = ["a", "b", "c"];
  const results = await processAll(items);

  expect(results).toHaveLength(3);
  expect(results).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ id: "a" }),
      expect.objectContaining({ id: "b" }),
      expect.objectContaining({ id: "c" }),
    ]),
  );
});
```

### Timers

```ts
import { vi } from "vitest";

it("debounces rapid calls", async () => {
  vi.useFakeTimers();

  const callback = vi.fn();
  const debounced = debounce(callback, 100);

  debounced();
  debounced();
  debounced();

  expect(callback).not.toHaveBeenCalled();

  vi.advanceTimersByTime(100);

  expect(callback).toHaveBeenCalledTimes(1);

  vi.useRealTimers();
});
```

---

## 2.5 Testing error handling

### Expected errors

```ts
it("throws BadRequestError for invalid input", () => {
  expect(() => validateEmail("not-an-email")).toThrow(BadRequestError);
});

it("throws with specific message", () => {
  expect(() => validateEmail("not-an-email")).toThrow("Invalid email format");
});

it("throws with error code", () => {
  try {
    validateEmail("not-an-email");
    fail("Should have thrown");
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestError);
    expect(error.code).toBe("INVALID_EMAIL");
  }
});
```

### Error recovery

```ts
it("returns fallback on API failure", async () => {
  mockApi.getData.mockRejectedValue(new Error("Network error"));

  const result = await getDataWithFallback();

  expect(result).toEqual({ items: [], fromCache: true });
});
```

---

## 2.6 Testing domain logic

### Business rules

```ts
// apps/web/src/domain/builder/__tests__/calculateDrift.test.ts
describe("calculateDriftScore", () => {
  const baseBuilder = createTestBuilder({
    lastActivityAt: new Date("2026-04-10"),
  });

  it("returns 0 for activity within 24 hours", () => {
    vi.setSystemTime(new Date("2026-04-10T12:00:00"));
    expect(calculateDriftScore(baseBuilder)).toBe(0);
  });

  it("returns 25 for 7 days of inactivity", () => {
    vi.setSystemTime(new Date("2026-04-17"));
    expect(calculateDriftScore(baseBuilder)).toBe(25);
  });

  it("returns 50 for 14 days of inactivity", () => {
    vi.setSystemTime(new Date("2026-04-24"));
    expect(calculateDriftScore(baseBuilder)).toBe(50);
  });

  it("caps at 100 for 30+ days of inactivity", () => {
    vi.setSystemTime(new Date("2026-05-20"));
    expect(calculateDriftScore(baseBuilder)).toBe(100);
  });

  it("ignores builders in paused state", () => {
    const pausedBuilder = { ...baseBuilder, status: "paused" };
    vi.setSystemTime(new Date("2026-05-20"));
    expect(calculateDriftScore(pausedBuilder)).toBe(0);
  });
});
```

### State transitions

```ts
describe("SponsorPipeline", () => {
  describe("moveToStage", () => {
    it("allows lead → qualified transition", () => {
      const sponsor = createTestSponsor({ stage: "lead" });
      const result = moveToStage(sponsor, "qualified");
      expect(result.stage).toBe("qualified");
    });

    it("rejects skipping stages", () => {
      const sponsor = createTestSponsor({ stage: "lead" });
      expect(() => moveToStage(sponsor, "contracted")).toThrow(
        "Cannot skip from lead to contracted",
      );
    });

    it("rejects backward movement without explicit close", () => {
      const sponsor = createTestSponsor({ stage: "proposal" });
      expect(() => moveToStage(sponsor, "qualified")).toThrow(
        "Cannot move backward",
      );
    });
  });
});
```

---

## 2.7 Testing utilities

### Pure functions

```ts
// apps/web/src/lib/__tests__/tokenEncryption.test.ts
describe("tokenEncryption", () => {
  const testToken = "ghp_abc123secrettoken";

  it("encrypts and decrypts to original value", () => {
    const encrypted = encryptToken(testToken);
    const decrypted = decryptToken(encrypted);
    expect(decrypted).toBe(testToken);
  });

  it("produces different ciphertext for same plaintext", () => {
    const encrypted1 = encryptToken(testToken);
    const encrypted2 = encryptToken(testToken);
    expect(encrypted1.ciphertext).not.toBe(encrypted2.ciphertext);
  });

  it("includes version number for key rotation", () => {
    const encrypted = encryptToken(testToken);
    expect(encrypted.version).toBe(1);
  });

  it("rejects tampered ciphertext", () => {
    const encrypted = encryptToken(testToken);
    encrypted.ciphertext = "tampered" + encrypted.ciphertext;
    expect(() => decryptToken(encrypted)).toThrow();
  });
});
```

### Validation functions

```ts
describe("validateBuilder", () => {
  it("accepts valid builder", () => {
    const input = {
      name: "Alice Smith",
      email: "alice@example.com",
      handle: "alice",
    };
    expect(() => validateBuilder(input)).not.toThrow();
  });

  it("rejects missing name", () => {
    const input = { email: "alice@example.com", handle: "alice" };
    expect(() => validateBuilder(input)).toThrow("name is required");
  });

  it("rejects invalid handle characters", () => {
    const input = { name: "Alice", email: "a@b.com", handle: "alice smith" };
    expect(() => validateBuilder(input)).toThrow("handle must be alphanumeric");
  });

  it("rejects handle over 30 characters", () => {
    const input = { name: "Alice", email: "a@b.com", handle: "a".repeat(31) };
    expect(() => validateBuilder(input)).toThrow(
      "handle must be 30 characters or less",
    );
  });
});
```

---

## 2.8 Snapshot testing

Use sparingly — for complex outputs that are hard to assert piece by piece.

```ts
describe("generatePitchMarkdown", () => {
  it("generates expected markdown structure", () => {
    const project = createTestProject({
      name: "Widget Co",
      tagline: "Widgets for everyone",
      metrics: [{ type: "revenue", value: 10000 }],
    });

    const markdown = generatePitchMarkdown(project);

    expect(markdown).toMatchSnapshot();
  });
});
```

### Snapshot best practices

- Review snapshot changes in PRs
- Update intentionally: `vitest -u`
- Keep snapshots small and focused
- Don't snapshot timestamps or IDs

---

## 2.9 Test coverage

### Running coverage

```bash
pnpm test --coverage
```

### Coverage report

```
--------------------|---------|----------|---------|---------|
File                | % Stmts | % Branch | % Funcs | % Lines |
--------------------|---------|----------|---------|---------|
services/           |   85.2  |    78.4  |   92.1  |   85.2  |
  vouchService.ts   |   92.0  |    85.0  |  100.0  |   92.0  |
  coachService.ts   |   78.0  |    72.0  |   85.0  |   78.0  |
domain/             |   88.5  |    82.1  |   94.3  |   88.5  |
lib/                |   91.2  |    88.0  |   95.0  |   91.2  |
--------------------|---------|----------|---------|---------|
```

### Ignoring untestable code

```ts
/* v8 ignore next 3 */
if (process.env.NODE_ENV === "development") {
  console.log("Debug info");
}
```

---

## 2.10 Estimate

| Area                 | Days |
| -------------------- | ---- |
| Vitest configuration | 0.5  |
| Mock factories       | 1    |
| Service tests (core) | 1.5  |
| Domain logic tests   | 0.5  |
| Utility tests        | 0.5  |

**Total: ~4 engineering-days**
