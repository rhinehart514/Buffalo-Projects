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

const validMilestone = {
  week: 1,
  shipped: "Built the landing page",
  learned: "Users care about speed",
  next: "Add auth flow",
};

// ── GET ────────────────────────────────────────────────────────────

describe("GET /api/builder/milestones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns milestones for authenticated user", async () => {
    const milestones = [
      { id: "m1", week: 1, shipped: "thing" },
      { id: "m2", week: 2, shipped: "other" },
    ];
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getMilestones).mockResolvedValue(milestones as any);

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestones).toEqual(milestones);
    expect(vi.mocked(getMilestones)).toHaveBeenCalledWith("user-1");
  });

  it("returns 500 when service throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    vi.mocked(getMilestones).mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
  });
});

// ── POST ───────────────────────────────────────────────────────────

describe("POST /api/builder/milestones", () => {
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

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );
  });

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await POST(makePostRequest(validMilestone));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await POST(makePostRequest(validMilestone));
    expect(res.status).toBe(401);
  });

  it("returns 404 when builder profile not found", async () => {
    vi.mocked(getBuilder).mockResolvedValue(null);

    const res = await POST(makePostRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Builder profile not found");
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await POST(makePostRequest({ week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("required");
  });

  it("returns 400 when shipped is missing", async () => {
    const { shipped: _, ...body } = validMilestone;
    const res = await POST(makePostRequest(body));
    expect(res.status).toBe(400);
  });

  it("returns 400 when field exceeds 5000 chars", async () => {
    const res = await POST(
      makePostRequest({ ...validMilestone, shipped: "x".repeat(5001) }),
    );
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("5000 characters");
  });

  it("returns 400 when learned exceeds 5000 chars", async () => {
    const res = await POST(
      makePostRequest({ ...validMilestone, learned: "x".repeat(5001) }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when next exceeds 5000 chars", async () => {
    const res = await POST(
      makePostRequest({ ...validMilestone, next: "x".repeat(5001) }),
    );
    expect(res.status).toBe(400);
  });

  it("week = 0 for solo builder succeeds (week validation only applies to cohort)", async () => {
    const res = await POST(makePostRequest({ ...validMilestone, week: 0 }));
    expect(res.status).toBe(201);
  });

  it("returns 400 for week > 5 on cohort builder", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 6,
    } as any);

    const res = await POST(makePostRequest({ ...validMilestone, week: 6 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("week must be between 1 and 5");
  });

  it("returns 400 for negative week on cohort builder", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: -1,
    } as any);

    const res = await POST(makePostRequest({ ...validMilestone, week: -1 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("week must be between 1 and 5");
  });

  it("sanitizes evidence links — keeps valid http/https URLs only", async () => {
    const res = await POST(
      makePostRequest({
        ...validMilestone,
        evidenceLinks: [
          "https://github.com/my/repo",
          "javascript:alert(1)",
          "ftp://evil.com",
          "http://valid.com/page",
          "not-a-url",
        ],
      }),
    );

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.milestone.evidenceLinks).toEqual([
      "https://github.com/my/repo",
      "http://valid.com/page",
    ]);
  });

  it("limits evidence links to 10", async () => {
    const links = Array.from(
      { length: 15 },
      (_, i) => `https://example.com/${i}`,
    );
    const res = await POST(
      makePostRequest({ ...validMilestone, evidenceLinks: links }),
    );

    expect(res.status).toBe(201);
    const data = await res.json();
    expect(data.milestone.evidenceLinks).toHaveLength(10);
  });

  it("returns 400 for cohort builder submitting wrong week", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 2,
    } as any);

    const res = await POST(makePostRequest({ ...validMilestone, week: 1 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("current week");
  });

  it("solo builder can submit any week (no sequential enforcement)", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);

    const res = await POST(makePostRequest({ ...validMilestone, week: 3 }));
    expect(res.status).toBe(201);
  });

  it("returns 201 with milestone data on success", async () => {
    const res = await POST(makePostRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone).toMatchObject({
      builderId: "user-1",
      shipped: "Built the landing page",
      learned: "Users care about speed",
      next: "Add auth flow",
    });
    expect(data).toHaveProperty("completed");
  });

  it("returns 409 on transaction week mismatch (cohort builder)", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "cohort",
      currentWeek: 1,
    } as any);

    mockRunTransaction.mockRejectedValueOnce(
      new Error("Week mismatch — builder may have already advanced"),
    );

    const res = await POST(makePostRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(409);
    expect(data.error).toContain("already submitted");
  });
});

// ── PUT ────────────────────────────────────────────────────────────

describe("PUT /api/builder/milestones", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true });
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);

    // Mock milestone doc exists for ownership check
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

  const validPutBody = {
    milestoneId: "m1",
    shipped: "Built the landing page",
    learned: "Users care about speed",
    next: "Add auth flow",
  };

  it("returns 429 when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Too many requests" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    });

    const res = await PUT(makePutRequest(validPutBody));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await PUT(makePutRequest(validPutBody));
    expect(res.status).toBe(401);
  });

  it("returns 400 when milestoneId is missing", async () => {
    const res = await PUT(
      makePutRequest({ shipped: "x", learned: "y", next: "z" }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await PUT(makePutRequest({ milestoneId: "m1" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when field exceeds 5000 chars", async () => {
    const res = await PUT(
      makePutRequest({ ...validPutBody, shipped: "x".repeat(5001) }),
    );
    expect(res.status).toBe(400);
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

  it("returns updated milestone on success", async () => {
    // First call is ownership check, second is read-back after update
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

    const res = await PUT(makePutRequest(validPutBody));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestone).toBeDefined();
    expect(data.milestone.id).toBe("m1");
  });

  it("sanitizes evidence links on edit", async () => {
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
          evidenceLinks: ["https://valid.com/"],
          updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
        }),
      });

    const res = await PUT(
      makePutRequest({
        ...validPutBody,
        evidenceLinks: ["https://valid.com", "javascript:void(0)"],
      }),
    );

    expect(res.status).toBe(200);
    expect(vi.mocked(updateMilestone)).toHaveBeenCalledWith(
      "user-1",
      "m1",
      expect.objectContaining({
        evidenceLinks: ["https://valid.com/"],
      }),
    );
  });
});
