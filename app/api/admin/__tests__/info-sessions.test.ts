import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: vi.fn(),
}));

const { mockGet, mockOrderBy, mockCollection } = vi.hoisted(() => {
  const mockGet = vi.fn();
  const mockOrderBy = vi.fn().mockReturnValue({ get: mockGet });
  const mockCollection = vi.fn().mockReturnValue({ orderBy: mockOrderBy });
  return { mockGet, mockOrderBy, mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { verifyAdmin } from "@/lib/adminAuth";
import { GET } from "../../admin/info-sessions/route";

const mockAdmin = { uid: "admin-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/info-sessions", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/admin/info-sessions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockOrderBy.mockReturnValue({ get: mockGet });
    mockCollection.mockReturnValue({ orderBy: mockOrderBy });
  });

  it("returns 401 when not admin", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(null);
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns signups with normalized timestamps", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const mockDate = new Date("2026-03-15T10:00:00Z");
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "s-1",
          data: () => ({
            name: "Jane",
            email: "j@test.com",
            createdAt: { toDate: () => mockDate },
          }),
        },
        {
          id: "s-2",
          data: () => ({
            name: "Bob",
            email: "b@test.com",
            submittedAt: "2026-03-14",
          }),
        },
      ],
    });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.signups).toHaveLength(2);
    expect(data.signups[0].id).toBe("s-1");
    expect(data.signups[0].submittedAt).toBe(mockDate.toISOString());
    expect(data.signups[1].submittedAt).toBe("2026-03-14");
  });

  it("returns empty list when no signups", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({ docs: [] });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.signups).toEqual([]);
  });

  it("returns 500 when Firestore throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to list signups");
  });
});
