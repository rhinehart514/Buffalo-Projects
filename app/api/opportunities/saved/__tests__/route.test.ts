import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/middleware/rateLimit", () => ({
  enforceApiRateLimit: vi.fn().mockResolvedValue({ allowed: true }),
}));

const { mockUpdate, mockDocGet, _mockDocRef, mockCollection } = vi.hoisted(
  () => {
    const mockUpdate = vi.fn().mockResolvedValue(undefined);
    const mockDocGet = vi.fn();
    const _mockDocRef = vi.fn().mockReturnValue({
      get: mockDocGet,
      update: mockUpdate,
    });
    const mockCollection = vi.fn().mockReturnValue({ doc: _mockDocRef });
    return { mockUpdate, mockDocGet, _mockDocRef, mockCollection };
  },
);

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    arrayUnion: vi.fn((val) => ({ _arrayUnion: val })),
    arrayRemove: vi.fn((val) => ({ _arrayRemove: val })),
    serverTimestamp: vi.fn(),
  },
}));

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { GET, POST } from "../route";

const mockUser = { uid: "user-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/opportunities/saved", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

function makePostRequest(body: Record<string, unknown>): Request {
  return new Request("http://localhost/api/opportunities/saved", {
    method: "POST",
    headers: {
      Authorization: "Bearer mock-token",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

// ── GET /api/opportunities/saved ────────────────────────────────────

describe("GET /api/opportunities/saved", () => {
  beforeEach(() => vi.clearAllMocks());

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns saved opportunity IDs", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockResolvedValue({
      data: () => ({ savedOpportunities: ["opp-1", "opp-2"] }),
    });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.savedOpportunities).toEqual(["opp-1", "opp-2"]);
  });

  it("returns empty array when no saved opportunities", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockResolvedValue({ data: () => ({}) });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.savedOpportunities).toEqual([]);
  });

  it("returns 500 when Firestore throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
  });
});

// ── POST /api/opportunities/saved ───────────────────────────────────

describe("POST /api/opportunities/saved", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(enforceApiRateLimit).mockResolvedValue({ allowed: true } as any);
  });

  it("returns rate limit response when rate limited", async () => {
    const rateLimitResponse = new Response(
      JSON.stringify({ error: "Rate limited" }),
      { status: 429 },
    );
    vi.mocked(enforceApiRateLimit).mockResolvedValue({
      allowed: false,
      response: rateLimitResponse,
    } as any);

    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(429);
  });

  it("returns 401 when not authenticated", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);
    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when opportunityId is missing", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    const res = await POST(makePostRequest({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 when opportunityId is not a string", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    const res = await POST(makePostRequest({ opportunityId: 123 }));
    expect(res.status).toBe(400);
  });

  it("saves opportunity when not already saved", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockResolvedValue({
      data: () => ({ savedOpportunities: [] }),
    });
    mockUpdate.mockResolvedValue(undefined);

    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.saved).toBe(true);
  });

  it("unsaves opportunity when already saved", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockResolvedValue({
      data: () => ({ savedOpportunities: ["opp-1", "opp-2"] }),
    });
    mockUpdate.mockResolvedValue(undefined);

    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.saved).toBe(false);
  });

  it("returns 500 when Firestore throws", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(mockUser as any);
    mockDocGet.mockRejectedValue(new Error("DB error"));

    const res = await POST(makePostRequest({ opportunityId: "opp-1" }));
    expect(res.status).toBe(500);
  });
});
