# 03 · Integration Tests

> API route testing, Firestore rules, and cross-service verification.

## Purpose

Integration tests verify that components work together correctly. They catch issues that unit tests miss: serialization bugs, database constraints, auth middleware, and service interactions. They run slower but provide higher confidence.

## Dependencies

- `01-strategy.md` — testing philosophy
- `02-unit.md` — unit test foundation
- Firebase emulator suite
- Vitest configured

---

## 3.1 API route testing

### Test setup

```ts
// apps/web/tests/integration/api/setup.ts
import { createServer } from "http";
import { NextRequest } from "next/server";
import { adminDb, adminAuth } from "@/services/firebaseAdmin";

export interface TestContext {
  request: (path: string, options?: RequestInit) => Promise<Response>;
  createTestUser: (
    overrides?: Partial<User>,
  ) => Promise<{ user: User; token: string }>;
  cleanup: () => Promise<void>;
}

export async function setupApiTest(): Promise<TestContext> {
  const createdUsers: string[] = [];
  const createdDocs: Array<{ collection: string; id: string }> = [];

  const createTestUser = async (overrides: Partial<User> = {}) => {
    const email = `test-${uuid()}@buffalo.test`;
    const userRecord = await adminAuth.createUser({
      email,
      password: "testpassword123",
    });

    const user = {
      id: userRecord.uid,
      email,
      name: overrides.name || "Test User",
      ...overrides,
    };

    await adminDb.collection("builders").doc(user.id).set(user);
    createdUsers.push(user.id);
    createdDocs.push({ collection: "builders", id: user.id });

    const token = await adminAuth.createCustomToken(user.id);

    return { user, token };
  };

  const request = async (path: string, options: RequestInit = {}) => {
    const baseUrl = process.env.TEST_API_URL || "http://localhost:3000";
    return fetch(`${baseUrl}${path}`, options);
  };

  const cleanup = async () => {
    for (const userId of createdUsers) {
      await adminAuth.deleteUser(userId).catch(() => {});
    }
    for (const doc of createdDocs) {
      await adminDb
        .collection(doc.collection)
        .doc(doc.id)
        .delete()
        .catch(() => {});
    }
  };

  return { request, createTestUser, cleanup };
}
```

### Testing a POST endpoint

```ts
// apps/web/tests/integration/api/builder.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { setupApiTest, TestContext } from "./setup";

describe("POST /api/builder/me/projects", () => {
  let ctx: TestContext;
  let token: string;

  beforeEach(async () => {
    ctx = await setupApiTest();
    const { token: t } = await ctx.createTestUser();
    token = t;
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("creates project with valid input", async () => {
    const response = await ctx.request("/api/builder/me/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: "My Startup",
        tagline: "Solving problems",
        url: "https://mystartup.com",
      }),
    });

    expect(response.status).toBe(201);

    const data = await response.json();
    expect(data.project).toMatchObject({
      name: "My Startup",
      tagline: "Solving problems",
    });
    expect(data.project.id).toBeDefined();
  });

  it("returns 400 for missing required fields", async () => {
    const response = await ctx.request("/api/builder/me/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        tagline: "Missing name",
      }),
    });

    expect(response.status).toBe(400);

    const data = await response.json();
    expect(data.error.code).toBe("VALIDATION_ERROR");
    expect(data.error.details).toContainEqual(
      expect.objectContaining({ path: ["name"] }),
    );
  });

  it("returns 401 without auth header", async () => {
    const response = await ctx.request("/api/builder/me/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test" }),
    });

    expect(response.status).toBe(401);
  });

  it("returns 429 when rate limited", async () => {
    // Make requests until rate limited
    const responses = await Promise.all(
      Array(20)
        .fill(null)
        .map(() =>
          ctx.request("/api/builder/me/projects", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ name: "Test" }),
          }),
        ),
    );

    const rateLimited = responses.filter((r) => r.status === 429);
    expect(rateLimited.length).toBeGreaterThan(0);
  });
});
```

### Testing GET endpoints

```ts
describe("GET /api/builder/me/projects", () => {
  it("returns empty array for new user", async () => {
    const response = await ctx.request("/api/builder/me/projects", {
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.projects).toEqual([]);
  });

  it("returns projects sorted by createdAt desc", async () => {
    // Create projects
    await createTestProject(ctx, token, { name: "First" });
    await createTestProject(ctx, token, { name: "Second" });

    const response = await ctx.request("/api/builder/me/projects", {
      headers: { Authorization: `Bearer ${token}` },
    });

    const data = await response.json();
    expect(data.projects[0].name).toBe("Second");
    expect(data.projects[1].name).toBe("First");
  });

  it("respects pagination", async () => {
    // Create 15 projects
    await Promise.all(
      Array(15)
        .fill(null)
        .map((_, i) => createTestProject(ctx, token, { name: `Project ${i}` })),
    );

    const page1 = await ctx.request("/api/builder/me/projects?limit=10", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const page1Data = await page1.json();

    expect(page1Data.projects).toHaveLength(10);
    expect(page1Data.nextCursor).toBeDefined();

    const page2 = await ctx.request(
      `/api/builder/me/projects?limit=10&cursor=${page1Data.nextCursor}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    const page2Data = await page2.json();

    expect(page2Data.projects).toHaveLength(5);
    expect(page2Data.nextCursor).toBeNull();
  });
});
```

---

## 3.2 Firestore security rules testing

### Setup

```ts
// apps/web/tests/integration/firestore/setup.ts
import {
  initializeTestEnvironment,
  RulesTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";

let testEnv: RulesTestEnvironment;

export async function setupRulesTest() {
  testEnv = await initializeTestEnvironment({
    projectId: "demo-buffalo",
    firestore: {
      rules: readFileSync("firestore.rules", "utf8"),
      host: "localhost",
      port: 8080,
    },
  });

  return testEnv;
}

export async function cleanupRulesTest() {
  await testEnv.clearFirestore();
  await testEnv.cleanup();
}

export { assertFails, assertSucceeds };
```

### Testing builder rules

```ts
// apps/web/tests/integration/firestore/builder-rules.test.ts
import { describe, it, beforeAll, afterAll, beforeEach } from "vitest";
import {
  setupRulesTest,
  cleanupRulesTest,
  assertFails,
  assertSucceeds,
} from "./setup";

describe("Firestore Rules: Builders", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await setupRulesTest();
  });

  afterAll(async () => {
    await cleanupRulesTest();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
  });

  describe("read", () => {
    it("allows authenticated user to read any builder", async () => {
      const alice = testEnv.authenticatedContext("alice");
      const db = alice.firestore();

      await assertSucceeds(db.doc("builders/bob").get());
    });

    it("denies unauthenticated read", async () => {
      const anon = testEnv.unauthenticatedContext();
      const db = anon.firestore();

      await assertFails(db.doc("builders/alice").get());
    });
  });

  describe("write", () => {
    it("allows builder to write own document", async () => {
      const alice = testEnv.authenticatedContext("alice");
      const db = alice.firestore();

      await assertSucceeds(
        db
          .doc("builders/alice")
          .set({ name: "Alice", email: "alice@test.com" }),
      );
    });

    it("denies writing to another builder document", async () => {
      const alice = testEnv.authenticatedContext("alice");
      const db = alice.firestore();

      await assertFails(db.doc("builders/bob").set({ name: "Hacked" }));
    });
  });

  describe("subcollections", () => {
    it("allows reading own projects", async () => {
      const alice = testEnv.authenticatedContext("alice");
      const db = alice.firestore();

      await assertSucceeds(db.collection("builders/alice/projects").get());
    });

    it("allows reading other builder public projects", async () => {
      // First, set up a project as Bob
      const admin = testEnv.authenticatedContext("bob");
      await admin.firestore().doc("builders/bob/projects/proj1").set({
        name: "Public Project",
        visibility: "public",
      });

      // Then read as Alice
      const alice = testEnv.authenticatedContext("alice");
      await assertSucceeds(
        alice.firestore().doc("builders/bob/projects/proj1").get(),
      );
    });
  });
});
```

### Testing role-based rules

```ts
describe("Firestore Rules: Organizer", () => {
  it("allows organizer to read cohort data", async () => {
    const organizer = testEnv.authenticatedContext("org1", {
      organizer: true,
    });
    const db = organizer.firestore();

    await assertSucceeds(db.doc("chapters/buffalo/cohorts/fall-26").get());
  });

  it("allows organizer to write cohort data for their chapter", async () => {
    // Set up chapter with organizer
    await testEnv.withSecurityRulesDisabled(async (context) => {
      await context
        .firestore()
        .doc("chapters/buffalo")
        .set({
          organizerUids: ["org1"],
        });
    });

    const organizer = testEnv.authenticatedContext("org1", {
      organizer: true,
    });

    await assertSucceeds(
      organizer.firestore().doc("chapters/buffalo/cohorts/fall-26").set({
        name: "Fall 2026",
      }),
    );
  });

  it("denies organizer write to other chapter", async () => {
    const organizer = testEnv.authenticatedContext("org1", {
      organizer: true,
    });

    await assertFails(
      organizer.firestore().doc("chapters/nyc/cohorts/fall-26").set({
        name: "Fall 2026",
      }),
    );
  });
});
```

---

## 3.3 Cross-service integration

### Testing service interactions

```ts
// apps/web/tests/integration/services/coach-workflow.test.ts
describe("Coach Agent Workflow", () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await setupIntegrationTest();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("full workflow: evidence → coach draft → approval → milestone", async () => {
    const { user, token } = await ctx.createTestUser();
    const project = await ctx.createTestProject(user.id);

    // 1. Create evidence (simulating GitHub sync)
    const evidence = await ctx.createTestEvidence(user.id, project.id, {
      source: "github",
      type: "commit",
      content: { message: "Add user authentication", additions: 150 },
    });

    // 2. Trigger coach agent
    const draftResponse = await ctx.request("/api/builder/me/coach/generate", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ projectId: project.id }),
    });

    expect(draftResponse.status).toBe(200);
    const { draft } = await draftResponse.json();
    expect(draft.status).toBe("pending");
    expect(draft.content).toContain("authentication");

    // 3. Approve draft
    const approveResponse = await ctx.request(
      `/api/builder/me/coach/drafts/${draft.id}/approve`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      },
    );

    expect(approveResponse.status).toBe(200);

    // 4. Verify milestone created
    const milestones = await ctx.request(
      `/api/builder/me/projects/${project.id}/milestones`,
      {
        headers: { Authorization: `Bearer ${token}` },
      },
    );

    const milestonesData = await milestones.json();
    expect(milestonesData.milestones).toHaveLength(1);
    expect(milestonesData.milestones[0].status).toBe("published");
    expect(milestonesData.milestones[0].evidenceIds).toContain(evidence.id);
  });
});
```

### Testing notification delivery

```ts
describe("Notification Integration", () => {
  it("vouch creation triggers notification", async () => {
    const { user: alice, token: aliceToken } = await ctx.createTestUser({
      name: "Alice",
    });
    const { user: bob } = await ctx.createTestUser({ name: "Bob" });

    // Create vouch
    await ctx.request("/api/vouches", {
      method: "POST",
      headers: { Authorization: `Bearer ${aliceToken}` },
      body: JSON.stringify({
        toBuilderId: bob.id,
        type: "skill",
        skillTag: "react",
        content: "Great React developer",
      }),
    });

    // Verify notification created
    const notifications = await adminDb
      .collection("notificationDeliveries")
      .where("recipientBuilderId", "==", bob.id)
      .where("template", "==", "vouch.received")
      .get();

    expect(notifications.docs).toHaveLength(1);
    expect(notifications.docs[0].data().status).toBe("queued");
  });
});
```

---

## 3.4 Database integration

### Testing transactions

```ts
describe("Atomic Operations", () => {
  it("maintains consistency on concurrent updates", async () => {
    const project = await ctx.createTestProject(user.id, {
      viewCount: 0,
    });

    // Simulate 10 concurrent view increments
    await Promise.all(
      Array(10)
        .fill(null)
        .map(() =>
          ctx.request(`/api/projects/${project.id}/view`, {
            method: "POST",
          }),
        ),
    );

    // Verify final count
    const updated = await adminDb
      .doc(`builders/${user.id}/projects/${project.id}`)
      .get();
    expect(updated.data()?.viewCount).toBe(10);
  });

  it("rolls back on partial failure", async () => {
    // Create sponsor with pipeline stages
    const sponsor = await ctx.createTestSponsor(chapter.id, {
      stage: "qualified",
      amount: 10000,
    });

    // Attempt invalid stage transition (should fail and rollback)
    const response = await ctx.request(
      `/api/organize/sponsors/${sponsor.id}/stage`,
      {
        method: "POST",
        headers: { Authorization: `Bearer ${organizerToken}` },
        body: JSON.stringify({ stage: "paid" }), // Invalid: skips 'proposal' and 'contracted'
      },
    );

    expect(response.status).toBe(400);

    // Verify no partial changes
    const unchanged = await adminDb
      .doc(`chapters/${chapter.id}/sponsors/${sponsor.id}`)
      .get();
    expect(unchanged.data()?.stage).toBe("qualified");
  });
});
```

---

## 3.5 External API mocking

### MSW for external services

```ts
// apps/web/tests/integration/mocks/handlers.ts
import { http, HttpResponse } from "msw";

export const handlers = [
  // Mock Anthropic API
  http.post("https://api.anthropic.com/v1/messages", () => {
    return HttpResponse.json({
      content: [{ type: "text", text: "Mock coach response" }],
      usage: { input_tokens: 100, output_tokens: 50 },
    });
  }),

  // Mock GitHub API
  http.get("https://api.github.com/repos/:owner/:repo/commits", () => {
    return HttpResponse.json([
      { sha: "abc123", commit: { message: "Initial commit" } },
    ]);
  }),

  // Mock Resend API
  http.post("https://api.resend.com/emails", () => {
    return HttpResponse.json({ id: "email-123" });
  }),
];
```

### Setup in tests

```ts
import { setupServer } from "msw/node";
import { handlers } from "./mocks/handlers";

const server = setupServer(...handlers);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

---

## 3.6 Estimate

| Area                    | Days |
| ----------------------- | ---- |
| API test infrastructure | 1    |
| Firestore rules tests   | 1.5  |
| Cross-service tests     | 1.5  |
| MSW setup               | 0.5  |
| Core endpoint coverage  | 0.5  |

**Total: ~5 engineering-days**
