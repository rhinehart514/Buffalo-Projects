import { describe, it, expect, vi, beforeEach } from "vitest";

// Use vi.hoisted so mock variables are available in hoisted vi.mock factories
const {
  mockTxGet,
  mockTxSet,
  mockTxUpdate,
  mockBuilderDoc,
  _mockSubmissionDoc,
  mockSubmissionGetDoc,
  mockRunTransaction,
  mockCollectionFn,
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
  const mockCollectionFn = vi.fn((name: string) => {
    if (name === "builders") {
      return { doc: mockBuilderDoc };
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
  getMilestones: vi.fn(),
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
import { getBuilder, getMilestones } from "@/services/acceleratorService";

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
  const builderRef = { _type: "builderRef" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderDoc.mockReturnValue(builderRef);

    // Default read-back mock for post-transaction doc read
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
      }),
    });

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
      if (ref === builderRef) {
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
      if (ref === builderRef) {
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
      mockBuilderDoc.mockReturnValue(builderRef);
      mockSubmissionGetDoc.mockResolvedValue({
        data: () => ({
          submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
        }),
      });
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
  const builderRef = { _type: "builderRef" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderDoc.mockReturnValue(builderRef);

    // Default read-back mock for post-transaction doc read
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
      }),
    });

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );
  });

  function setupSoloBuilder(
    currentWeek: number,
    submittedWeeks: number[] = [],
  ) {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek,
    } as any);

    vi.mocked(getMilestones).mockResolvedValue(
      submittedWeeks.map((w) => ({ week: w }) as any),
    );

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek, mode: "solo" }) };
      }
      return { exists: false, data: () => undefined };
    });
  }

  it("solo builder cannot skip ahead (sequential enforcement)", async () => {
    setupSoloBuilder(1, []); // no milestones yet, next expected = 1

    const res = await POST(makePostRequest({ ...baseMilestone, week: 3 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Complete week 1 before submitting week 3");
  });

  it("solo builder cannot resubmit already-completed week", async () => {
    setupSoloBuilder(4, [{ week: 1 }, { week: 2 }, { week: 3 }] as any);
    // submittedWeeks = [1,2,3], next expected = 4
    vi.mocked(getMilestones).mockResolvedValue([
      { week: 1 } as any,
      { week: 2 } as any,
      { week: 3 } as any,
    ]);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Week 1 has already been submitted");
  });

  it("solo builder submits sequential week successfully", async () => {
    setupSoloBuilder(1, []); // no milestones, next expected = 1

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.completed).toBe(false);
  });

  it("solo builder submitting week 5 sets completed", async () => {
    setupSoloBuilder(5, [1, 2, 3, 4]); // weeks 1-4 done, next expected = 5

    const res = await POST(makePostRequest({ ...baseMilestone, week: 5 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.completed).toBe(true);
  });

  it("solo builder without currentWeek submits week 1 (first milestone)", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ mode: "solo" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    expect(res.status).toBe(201);
  });

  it("solo builder without currentWeek cannot skip to week 2", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    const res = await POST(makePostRequest({ ...baseMilestone, week: 2 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Complete week 1 before submitting week 2");
  });
});

// ── TRANSACTION DATA WRITES ───────────────────────────────────────

describe("POST transaction writes", () => {
  const builderRef = { _type: "builderRef" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockBuilderDoc.mockReturnValue(builderRef);

    // Default read-back mock for post-transaction doc read
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
      }),
    });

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
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 1, mode: "cohort" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone.podId).toBe("pod-alpha");

    // Verify the tx.set call includes podId
    expect(mockTxSet).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ podId: "pod-alpha" }),
      expect.anything(),
    );
  });

  it("omits podId from milestone when builder has none", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 1, mode: "solo" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone).not.toHaveProperty("podId");
  });

  it("updates lastActiveAt on every submission", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 1, mode: "solo" }) };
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
      if (ref === builderRef) {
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
      if (ref === builderRef) {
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

  it("uses merge:true when setting milestone document", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    vi.mocked(getMilestones).mockResolvedValue([]);

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 1, mode: "solo" }) };
      }
      return { exists: false, data: () => undefined };
    });

    await POST(makePostRequest({ ...baseMilestone, week: 1 }));

    expect(mockTxSet).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { merge: true },
    );
  });
});

// ── PUT OWNERSHIP + FIELD PRESERVATION ────────────────────────────

describe("PUT ownership and field preservation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );
  });

  it("returns 403 when milestone belongs to another user", async () => {
    mockTxGet.mockImplementation(async () => ({
      exists: true,
      data: () => ({
        builderId: "other-user",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    }));

    const res = await PUT(makePutRequest({ ...baseMilestone, week: 1 }));

    expect(res.status).toBe(403);
  });

  it("preserves existing fields (builderId, week, comments) when updating", async () => {
    const existingData = {
      builderId: "user-1",
      week: 2,
      shipped: "original shipped",
      learned: "original learned",
      next: "original next",
      comments: [{ text: "great work", author: "mentor-1" }],
      podId: "pod-beta",
      submittedAt: "2026-03-15T00:00:00Z",
    };

    mockTxGet.mockImplementation(async () => ({
      exists: true,
      data: () => existingData,
    }));

    // Read-back after transaction returns the merged document
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        builderId: "user-1",
        week: 2,
        shipped: "updated shipped",
        learned: "updated learned",
        next: "updated next",
        comments: [{ text: "great work", author: "mentor-1" }],
        podId: "pod-beta",
        submittedAt: { toDate: () => new Date("2026-03-15T00:00:00Z") },
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
      }),
    });

    const res = await PUT(
      makePutRequest({
        week: 2,
        shipped: "updated shipped",
        learned: "updated learned",
        next: "updated next",
      }),
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    // Updated fields should be new values
    expect(data.milestone.shipped).toBe("updated shipped");
    expect(data.milestone.learned).toBe("updated learned");
    expect(data.milestone.next).toBe("updated next");
    // Preserved fields from existing document
    expect(data.milestone.builderId).toBe("user-1");
    expect(data.milestone.podId).toBe("pod-beta");
    expect(data.milestone.comments).toEqual([
      { text: "great work", author: "mentor-1" },
    ]);
  });

  it("only sends shipped, learned, next, evidenceLinks, updatedAt to tx.update", async () => {
    mockTxGet.mockImplementation(async () => ({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    }));

    await PUT(
      makePutRequest({
        week: 1,
        shipped: "new shipped",
        learned: "new learned",
        next: "new next",
        evidenceLinks: ["https://example.com"],
      }),
    );

    const updateCall = mockTxUpdate.mock.calls[0][1];
    expect(Object.keys(updateCall)).toEqual(
      expect.arrayContaining([
        "shipped",
        "learned",
        "next",
        "evidenceLinks",
        "updatedAt",
      ]),
    );
    // Should NOT include builderId, week, comments, etc.
    expect(updateCall).not.toHaveProperty("builderId");
    expect(updateCall).not.toHaveProperty("week");
    expect(updateCall).not.toHaveProperty("comments");
  });
});

// ── VALIDATION EDGE CASES ─────────────────────────────────────────

describe("POST/PUT validation edge cases", () => {
  const builderRef = { _type: "builderRef" };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    // Solo builders need getMilestones for sequential enforcement
    vi.mocked(getMilestones).mockResolvedValue([]);
    mockBuilderDoc.mockReturnValue(builderRef);

    // Default read-back mock for post-transaction doc read
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
        builderId: "user-1",
        week: 1,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    });

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );

    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 1, mode: "solo" }) };
      }
      return {
        exists: true,
        data: () => ({
          builderId: "user-1",
          week: 1,
          shipped: "old",
          learned: "old",
          next: "old",
        }),
      };
    });
  });

  it("POST rejects non-numeric week string via sequential enforcement", async () => {
    // "two" is truthy so it passes the !week check, and NaN comparisons
    // with < 1 and > 5 both return false, so bounds check passes too.
    // However, solo sequential enforcement catches it: "two" !== 1
    const res = await POST(makePostRequest({ ...baseMilestone, week: "two" }));
    // Solo sequential enforcement rejects non-matching week
    expect(res.status).toBe(400);
  });

  it("POST rejects fractional week via sequential enforcement", async () => {
    const res = await POST(makePostRequest({ ...baseMilestone, week: 2.5 }));
    // 2.5 passes bounds check (between 1 and 5), but solo sequential
    // enforcement catches it: 2.5 !== 1 (next expected week)
    expect(res.status).toBe(400);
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

  it("PUT rejects week 0", async () => {
    const res = await PUT(makePutRequest({ ...baseMilestone, week: 0 }));
    expect(res.status).toBe(400);
  });

  it("PUT rejects week 6", async () => {
    const res = await PUT(makePutRequest({ ...baseMilestone, week: 6 }));
    expect(res.status).toBe(400);
  });

  it("POST generates correct document ID format", async () => {
    // Set up milestones for weeks 1 and 2 so week 3 is the next expected
    vi.mocked(getMilestones).mockResolvedValue([
      { week: 1 } as any,
      { week: 2 } as any,
    ]);
    mockTxGet.mockImplementation(async (ref: any) => {
      if (ref === builderRef) {
        return { data: () => ({ currentWeek: 3, mode: "solo" }) };
      }
      return { exists: false, data: () => undefined };
    });

    const res = await POST(makePostRequest({ ...baseMilestone, week: 3 }));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone.id).toBe("user-1_week3");
  });

  it("PUT generates correct document ID format", async () => {
    // Mock for week 3 specifically
    mockTxGet.mockImplementation(async () => ({
      exists: true,
      data: () => ({
        builderId: "user-1",
        week: 3,
        shipped: "old",
        learned: "old",
        next: "old",
      }),
    }));

    // Read-back after transaction
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        builderId: "user-1",
        week: 3,
        shipped: "Built the landing page",
        learned: "Users care about speed",
        next: "Add auth flow",
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
      }),
    });

    const res = await PUT(makePutRequest({ ...baseMilestone, week: 3 }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestone.id).toBe("user-1_week3");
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
