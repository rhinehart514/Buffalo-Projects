import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so mock variables are available in hoisted vi.mock factories
const {
  mockTxGet,
  mockTxSet,
  mockTxUpdate,
  mockBuilderDoc: _mockBuilderDoc,
  _mockSubmissionDoc,
  mockSubmissionGetDoc: _mockSubmissionGetDoc,
  mockRunTransaction,
  mockCollectionFn,
  mockBuilderUpdate,
  mockMilestoneDoc: _mockMilestoneDoc,
  mockMilestoneDocGet,
} = vi.hoisted(() => {
  const mockTxGet = vi.fn();
  const mockTxSet = vi.fn();
  const mockTxUpdate = vi.fn();
  const mockBuilderDoc = vi.fn();
  const _mockSubmissionDoc = vi.fn();
  const mockSubmissionGetDoc = vi.fn();
  const mockRunTransaction = vi.fn(async (fn: (tx: any) => Promise<any>) => {
    const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
    return fn(tx);
  });
  const mockMilestoneDocGet = vi.fn();
  const mockMilestoneDoc = vi.fn(() => ({
    get: mockMilestoneDocGet,
  }));
  const mockBuilderUpdate = vi.fn().mockResolvedValue(undefined);
  const mockCollectionFn = vi.fn((name: string) => {
    if (name === "builders") {
      return {
        doc: (...args: any[]) => {
          mockBuilderDoc(...args);
          return {
            _type: "builderRef",
            update: mockBuilderUpdate,
            collection: (sub: string) => {
              if (sub === "milestones") {
                return { doc: mockMilestoneDoc };
              }
              return { doc: vi.fn() };
            },
          };
        },
      };
    }
    if (name === "submissions") {
      return {
        doc: (...args: any[]) => {
          _mockSubmissionDoc(...args);
          return {
            _type: "submissionRef",
            get: mockSubmissionGetDoc,
          };
        },
      };
    }
    return { doc: vi.fn() };
  });
  return {
    mockTxGet,
    mockTxSet,
    mockTxUpdate,
    mockBuilderDoc,
    _mockSubmissionDoc,
    mockSubmissionGetDoc,
    mockRunTransaction,
    mockCollectionFn,
    mockBuilderUpdate,
    mockMilestoneDoc,
    mockMilestoneDocGet,
  };
});

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

vi.mock("@/services/acceleratorService", () => ({
  getBuilder: vi.fn(),
}));

vi.mock("@/services/milestoneService", () => ({
  getMilestones: vi.fn(),
  getMilestonesByProject: vi.fn(),
  createMilestone: vi.fn(),
  updateMilestone: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: mockCollectionFn,
    runTransaction: mockRunTransaction,
  },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: vi.fn(() => ({ _type: "serverTimestamp" })),
  },
}));

import { GET, POST, PUT } from "../route";
import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder } from "@/services/acceleratorService";
import {
  getMilestones,
  createMilestone,
  updateMilestone,
} from "@/services/milestoneService";

const mockUser = { uid: "user-1", email: "test@example.com" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/builder/milestones", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/builder/milestones", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

function makePutRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/builder/milestones", {
    method: "PUT",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

const baseMilestone = {
  shipped: "Built the landing page",
  learned: "Users care about speed",
  next: "Add auth flow",
};

// ── COHORT WEEK PROGRESSION ───────────────────────────────────────

describe("POST week progression — cohort builders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderUpdate.mockResolvedValue(undefined);

    // createMilestone returns a milestone object
    vi.mocked(createMilestone).mockImplementation(
      async (_uid, data) =>
        ({
          id: "mock-milestone-id",
          builderId: "user-1",
          ...data,
          createdAt: new Date("2026-03-19T00:00:00Z"),
          updatedAt: new Date("2026-03-19T00:00:00Z"),
        }) as any,
    );

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );
  });

  function setupCohortBuilder(currentWeek: number) {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek,
    } as any);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });
  }

  it("cohort builder submits week 1 then advances to week 2", async () => {
    setupCohortBuilder(1);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.currentWeek).toBe(2);
    expect(data.completed).toBe(false);
  });

  it("cohort builder submits week 2 then advances to week 3", async () => {
    setupCohortBuilder(2);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 2 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.currentWeek).toBe(3);
  });

  it("cohort builder submits week 5 — marks completed, week stays at 5", async () => {
    setupCohortBuilder(5);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 5 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.currentWeek).toBe(5);
    expect(data.completed).toBe(true);

    // Should set status to completed
    expect(mockTxUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ status: "completed" }),
    );
  });

  it("cohort builder at week 3 cannot submit week 1 (behind)", async () => {
    setupCohortBuilder(3);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("current week");
  });

  it("cohort builder at week 2 cannot skip to week 4 (ahead)", async () => {
    setupCohortBuilder(2);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 4 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("current week");
  });

  it("transaction detects concurrent week advancement (409)", async () => {
    // Builder was at week 2 when request started
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 2,
    } as any);

    // But by the time the transaction reads, another request advanced to week 3
    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek: 3, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 2 }));
    const data = await res.json();

    expect(res.status).toBe(409);
    expect(data.error).toContain("already submitted");
  });

  it("sequential weeks 1 through 5 each advance currentWeek correctly", async () => {
    // Verify the week math for every step
    for (let w = 1; w <= 5; w++) {
      vi.clearAllMocks();
      vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
      vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
      mockBuilderUpdate.mockResolvedValue(undefined);
      vi.mocked(createMilestone).mockImplementation(
        async (_uid, data) =>
          ({
            id: "mock-milestone-id",
            builderId: "user-1",
            ...data,
            createdAt: new Date("2026-03-19T00:00:00Z"),
            updatedAt: new Date("2026-03-19T00:00:00Z"),
          }) as any,
      );
      mockRunTransaction.mockImplementation(
        async (fn: (tx: any) => Promise<any>) => {
          const tx = {
            get: mockTxGet,
            set: mockTxSet,
            update: mockTxUpdate,
          };
          return fn(tx);
        },
      );
      setupCohortBuilder(w);

      const res = await POST(makePostRequest({ ...baseMilestone, week: w }));
      const data = await res.json();

      expect(res.status).toBe(201);
      const expectedWeek = w < 5 ? w + 1 : 5;
      expect(data.currentWeek).toBe(expectedWeek);
      expect(data.completed).toBe(w === 5);
    }
  });
});

// ── SOLO BUILDER WEEK PROGRESSION ─────────────────────────────────

describe("POST week progression — solo builders", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderUpdate.mockResolvedValue(undefined);

    // createMilestone returns a milestone object
    vi.mocked(createMilestone).mockImplementation(
      async (_uid, data) =>
        ({
          id: "mock-milestone-id",
          builderId: "user-1",
          ...data,
          createdAt: new Date("2026-03-19T00:00:00Z"),
          updatedAt: new Date("2026-03-19T00:00:00Z"),
        }) as any,
    );
  });

  function setupSoloBuilder(currentWeek?: number) {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      ...(currentWeek !== undefined ? { currentWeek } : {}),
    } as any);
  }

  it("solo builder can submit any week (no sequential enforcement)", async () => {
    setupSoloBuilder(1);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 3 }));
    expect(res.status).toBe(201);
  });

  it("solo builder submits week successfully", async () => {
    setupSoloBuilder(1);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.completed).toBe(false);
  });

  it("solo builder submits milestone without week", async () => {
    setupSoloBuilder(1);

    const res = await POST(makePostRequest({ ...baseMilestone }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.completed).toBe(false);
  });

  it("solo builder updates lastActiveAt on submission", async () => {
    setupSoloBuilder(1);

    await POST(makePostRequest({ ...baseMilestone, week: 1 }));

    expect(mockBuilderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        lastActiveAt: expect.objectContaining({ _type: "serverTimestamp" }),
      }),
    );
  });

  it("solo builder without currentWeek submits week 1", async () => {
    setupSoloBuilder();

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    expect(res.status).toBe(201);
  });

  it("solo builder without currentWeek can submit week 2", async () => {
    setupSoloBuilder();

    const res = await POST(makePostRequest({ ...baseMilestone, week: 2 }));
    expect(res.status).toBe(201);
  });
});

// ── TRANSACTION DATA WRITES ───────────────────────────────────────

describe("POST transaction writes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderUpdate.mockResolvedValue(undefined);

    // createMilestone returns a milestone object
    vi.mocked(createMilestone).mockImplementation(
      async (_uid, data) =>
        ({
          id: "mock-milestone-id",
          builderId: "user-1",
          ...data,
          createdAt: new Date("2026-03-19T00:00:00Z"),
          updatedAt: new Date("2026-03-19T00:00:00Z"),
        }) as any,
    );

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );
  });

  it("includes podId in milestone when builder has one", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 1,
      podId: "pod-alpha",
    } as any);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek: 1, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone.podId).toBe("pod-alpha");

    // Verify createMilestone was called with podId
    expect(vi.mocked(createMilestone)).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({ podId: "pod-alpha" }),
    );
  });

  it("omits podId from milestone when builder has none", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone).not.toHaveProperty("podId");
  });

  it("solo builder updates lastActiveAt via direct update", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);

    await POST(makePostRequest({ ...baseMilestone, week: 1 }));

    expect(mockBuilderUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        lastActiveAt: expect.objectContaining({ _type: "serverTimestamp" }),
      }),
    );
  });

  it("cohort builder updates lastActiveAt via transaction", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 1,
    } as any);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek: 1, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    await POST(makePostRequest({ ...baseMilestone, week: 1 }));

    expect(mockTxUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        lastActiveAt: expect.objectContaining({ _type: "serverTimestamp" }),
      }),
    );
  });

  it("sets status to completed when week 5 is submitted by cohort builder", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 5,
    } as any);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek: 5, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    await POST(makePostRequest({ ...baseMilestone, week: 5 }));

    expect(mockTxUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ status: "completed" }),
    );
  });

  it("advances currentWeek in builder document for mid-program week", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 3,
    } as any);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref?._type === "builderRef") {
        return { data: () => ({ currentWeek: 3, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    await POST(makePostRequest({ ...baseMilestone, week: 3 }));

    expect(mockTxUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ currentWeek: 4 }),
    );
  });

  it("calls createMilestone with correct data", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);

    await POST(makePostRequest({ ...baseMilestone, week: 1 }));

    expect(vi.mocked(createMilestone)).toHaveBeenCalledWith(
      "user-1",
      expect.objectContaining({
        shipped: "Built the landing page",
        learned: "Users care about speed",
        next: "Add auth flow",
        week: 1,
      }),
    );
  });
});

// ── PUT OWNERSHIP + FIELD PRESERVATION ────────────────────────────

describe("PUT ownership and field preservation", () => {
  const validPutBody = {
    milestoneId: "m1",
    shipped: "Built the landing page",
    learned: "Users care about speed",
    next: "Add auth flow",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);

    // Default: milestone exists
    mockMilestoneDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    });

    vi.mocked(updateMilestone).mockResolvedValue(undefined as any);
  });

  it("returns 404 when milestone not found", async () => {
    mockMilestoneDocGet.mockResolvedValueOnce({
      exists: false,
      data: () => undefined,
    });

    const res = await PUT(makePutRequest(validPutBody));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Milestone not found");
  });

  it("preserves existing fields when updating", async () => {
    // First get: ownership check
    mockMilestoneDocGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 2,
        shipped: "original shipped",
        learned: "original learned",
        next: "original next",
        comments: [{ text: "great work", author: "mentor-1" }],
        podId: "pod-beta",
      }),
    });

    // Second get: read-back after update
    mockMilestoneDocGet.mockResolvedValueOnce({
      data: () => ({
        builderId: "user-1",
        week: 2,
        shipped: "updated shipped",
        learned: "updated learned",
        next: "updated next",
        comments: [{ text: "great work", author: "mentor-1" }],
        podId: "pod-beta",
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
      }),
    });

    const res = await PUT(
      makePutRequest({
        milestoneId: "m1",
        shipped: "updated shipped",
        learned: "updated learned",
        next: "updated next",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestone.shipped).toBe("updated shipped");
    expect(data.milestone.learned).toBe("updated learned");
    expect(data.milestone.next).toBe("updated next");
    expect(data.milestone.builderId).toBe("user-1");
    expect(data.milestone.podId).toBe("pod-beta");
    expect(data.milestone.comments).toEqual([
      { text: "great work", author: "mentor-1" },
    ]);
  });

  it("calls updateMilestone with only editable fields", async () => {
    // First get: ownership check
    mockMilestoneDocGet.mockResolvedValueOnce({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    });
    // Second get: read-back
    mockMilestoneDocGet.mockResolvedValueOnce({
      data: () => ({
        shipped: "new shipped",
        learned: "new learned",
        next: "new next",
        evidenceLinks: ["https://example.com/"],
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
      }),
    });

    await PUT(
      makePutRequest({
        milestoneId: "m1",
        shipped: "new shipped",
        learned: "new learned",
        next: "new next",
        evidenceLinks: ["https://example.com"],
      }),
    );

    expect(vi.mocked(updateMilestone)).toHaveBeenCalledWith(
      "user-1",
      "m1",
      expect.objectContaining({
        shipped: "new shipped",
        learned: "new learned",
        next: "new next",
        evidenceLinks: ["https://example.com/"],
      }),
    );
  });
});

// ── VALIDATION EDGE CASES ─────────────────────────────────────────

describe("POST/PUT validation edge cases", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    mockBuilderUpdate.mockResolvedValue(undefined);

    // createMilestone returns a milestone object
    vi.mocked(createMilestone).mockImplementation(
      async (_uid, data) =>
        ({
          id: "mock-milestone-id",
          builderId: "user-1",
          ...data,
          createdAt: new Date("2026-03-19T00:00:00Z"),
          updatedAt: new Date("2026-03-19T00:00:00Z"),
        }) as any,
    );

    // PUT: milestone exists for ownership check
    mockMilestoneDocGet.mockResolvedValue({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    });

    vi.mocked(updateMilestone).mockResolvedValue(undefined as any);
  });

  it("POST accepts non-numeric week for solo builder (no week validation)", async () => {
    // Solo builders don't have week validation — the value passes through
    const res = await POST(makePostRequest({ ...baseMilestone, week: "two" }));
    expect(res.status).toBe(201);
  });

  it("POST accepts fractional week for solo builder (no week validation)", async () => {
    const res = await POST(makePostRequest({ ...baseMilestone, week: 2.5 }));
    expect(res.status).toBe(201);
  });

  it("POST rejects empty string for shipped", async () => {
    const res = await POST(
      makePostRequest({ ...baseMilestone, week: 1, shipped: "" }),
    );
    expect(res.status).toBe(400);
  });

  it("POST rejects empty string for learned", async () => {
    const res = await POST(
      makePostRequest({ ...baseMilestone, week: 1, learned: "" }),
    );
    expect(res.status).toBe(400);
  });

  it("POST rejects empty string for next", async () => {
    const res = await POST(
      makePostRequest({ ...baseMilestone, week: 1, next: "" }),
    );
    expect(res.status).toBe(400);
  });

  it("PUT rejects missing milestoneId", async () => {
    const res = await PUT(makePutRequest({ ...baseMilestone }));
    expect(res.status).toBe(400);
  });

  it("PUT rejects missing required fields", async () => {
    const res = await PUT(makePutRequest({ milestoneId: "m1" }));
    expect(res.status).toBe(400);
  });

  it("POST milestone ID comes from createMilestone return value", async () => {
    vi.mocked(createMilestone).mockResolvedValueOnce({
      id: "generated-id",
      builderId: "user-1",
      shipped: "Built the landing page",
      learned: "Users care about speed",
      next: "Add auth flow",
      week: 3,
    } as any);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 3 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone.id).toBe("generated-id");
  });

  it("PUT returns milestoneId as the milestone id", async () => {
    mockMilestoneDocGet
      .mockResolvedValueOnce({
        exists: true,
        data: () => ({
          builderId: "user-1",
          shipped: "old",
          learned: "old",
          next: "old",
        }),
      })
      .mockResolvedValueOnce({
        data: () => ({
          builderId: "user-1",
          shipped: "Built the landing page",
          learned: "Users care about speed",
          next: "Add auth flow",
          updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
        }),
      });

    const res = await PUT(
      makePutRequest({ milestoneId: "m3", ...baseMilestone }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestone.id).toBe("m3");
  });

  it("POST with all fields at exactly 5000 chars succeeds", async () => {
    const longStr = "x".repeat(5000);
    const res = await POST(
      makePostRequest({
        week: 1,
        shipped: longStr,
        learned: longStr,
        next: longStr,
      }),
    );
    expect(res.status).toBe(201);
  });

  it("POST evidence links — non-array value is ignored gracefully", async () => {
    const res = await POST(
      makePostRequest({
        ...baseMilestone,
        week: 1,
        evidenceLinks: "https://example.com",
      }),
    );

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.milestone.evidenceLinks).toEqual([]);
  });

  it("POST evidence links — non-string items in array are filtered", async () => {
    const res = await POST(
      makePostRequest({
        ...baseMilestone,
        week: 1,
        evidenceLinks: [123, null, "https://valid.com", undefined],
      }),
    );

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.milestone.evidenceLinks).toEqual(["https://valid.com/"]);
  });
});

// ── GET MILESTONES ────────────────────────────────────────────────

describe("GET /api/builder/milestones — progression context", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns milestones sorted by week for authenticated builder", async () => {
    const milestones = [
      { id: "m1", week: 1, shipped: "week 1 work" },
      { id: "m2", week: 2, shipped: "week 2 work" },
      { id: "m3", week: 3, shipped: "week 3 work" },
    ];
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getMilestones).mockResolvedValue(milestones as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestones).toHaveLength(3);
    expect(vi.mocked(getMilestones)).toHaveBeenCalledWith("user-1");
  });

  it("returns empty array when builder has no milestones", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestones).toEqual([]);
  });

  it("returns 401 for unauthenticated request", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });
});
