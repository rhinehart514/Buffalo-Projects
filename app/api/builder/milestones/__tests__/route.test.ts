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
      return { exists: false, data: () => undefined };
    });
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

  it("returns 400 for week = 0 (falsy, caught by required check)", async () => {
    const res = await POST(makePostRequest({ ...validMilestone, week: 0 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("required");
  });

  it("returns 400 for week > 5", async () => {
    const res = await POST(makePostRequest({ ...validMilestone, week: 6 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("week must be between 1 and 5");
  });

  it("returns 400 for negative week", async () => {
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

  it("rejects solo builder skipping ahead (sequential enforcement)", async () => {
    vi.mocked(getBuilder).mockResolvedValue({
      uid: "user-1",
      mode: "solo",
      currentWeek: 1,
    } as any);
    // No milestones submitted yet — next expected is week 1
    vi.mocked(getMilestones).mockResolvedValue([]);

    const res = await POST(makePostRequest({ ...validMilestone, week: 3 }));
    const data = await res.json();

    expect(res.status).toBe(400);
    expect(data.error).toContain("Complete week 1 before submitting week 3");
  });

  it("returns 201 with milestone data on success", async () => {
    const res = await POST(makePostRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.milestone).toMatchObject({
      id: "user-1_week1",
      builderId: "user-1",
      week: 1,
      shipped: "Built the landing page",
      learned: "Users care about speed",
      next: "Add auth flow",
    });
    expect(data).toHaveProperty("currentWeek");
    expect(data).toHaveProperty("completed");
  });

  it("returns 409 on transaction week mismatch", async () => {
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

    // Default read-back mock for post-transaction doc read
    mockSubmissionGetDoc.mockResolvedValue({
      data: () => ({
        builderId: "user-1",
        week: 1,
        shipped: "Built the landing page",
        learned: "Users care about speed",
        next: "Add auth flow",
        evidenceLinks: [],
        comments: [],
        submittedAt: { toDate: () => new Date("2026-03-19T00:00:00Z") },
        updatedAt: { toDate: () => new Date("2026-03-19T01:00:00Z") },
      }),
    });

    mockRunTransaction.mockImplementation(
      async (fn: (tx: any) => Promise<any>) => {
        const tx = { get: mockTxGet, set: mockTxSet, update: mockTxUpdate };
        return fn(tx);
      },
    );

    // Default: milestone exists and belongs to user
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

    const res = await PUT(makePutRequest(validMilestone));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await PUT(makePutRequest(validMilestone));
    expect(res.status).toBe(401);
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await PUT(makePutRequest({ week: 1 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when field exceeds 5000 chars", async () => {
    const res = await PUT(
      makePutRequest({ ...validMilestone, shipped: "x".repeat(5001) }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 for week out of range", async () => {
    const res = await PUT(makePutRequest({ ...validMilestone, week: 6 }));
    expect(res.status).toBe(400);
  });

  it("returns 404 when milestone not found", async () => {
    mockRunTransaction.mockRejectedValueOnce(new Error("Milestone not found"));

    const res = await PUT(makePutRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(404);
    expect(data.error).toBe("Milestone not found");
  });

  it("returns 403 when user does not own the milestone", async () => {
    mockRunTransaction.mockRejectedValueOnce(
      new Error("Not authorized to edit this milestone"),
    );

    const res = await PUT(makePutRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(403);
    expect(data.error).toBe("Not authorized to edit this milestone");
  });

  it("returns updated milestone on success", async () => {
    const res = await PUT(makePutRequest(validMilestone));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.milestone).toBeDefined();
    expect(data.milestone.id).toBe("user-1_week1");
  });

  it("sanitizes evidence links on edit", async () => {
    const res = await PUT(
      makePutRequest({
        ...validMilestone,
        evidenceLinks: ["https://valid.com", "javascript:void(0)"],
      }),
    );

    expect(res.status).toBe(200);
    expect(mockTxUpdate).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        evidenceLinks: ["https://valid.com/"],
      }),
    );
  });
});
