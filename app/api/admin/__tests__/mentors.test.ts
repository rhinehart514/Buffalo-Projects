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
import { GET } from "../../admin/mentors/route";

const mockAdmin = { uid: "admin-1" };

function makeGetRequest(): Request {
  return new Request("http://localhost/api/admin/mentors", {
    method: "GET",
    headers: { Authorization: "Bearer mock-token" },
  });
}

describe("GET /api/admin/mentors", () => {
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

  it("returns mentors with normalized timestamps", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    const mockDate = new Date("2026-03-15T10:00:00Z");
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "m-1",
          data: () => ({
            name: "Mentor A",
            expertise: "design",
            createdAt: { toDate: () => mockDate },
          }),
        },
      ],
    });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.mentors).toHaveLength(1);
    expect(data.mentors[0].id).toBe("m-1");
    expect(data.mentors[0].submittedAt).toBe(mockDate.toISOString());
  });

  it("returns empty list when no mentors", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({ docs: [] });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.mentors).toEqual([]);
  });

  it("handles null timestamp gracefully", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockResolvedValue({
      docs: [
        {
          id: "m-1",
          data: () => ({ name: "Mentor B" }),
        },
      ],
    });

    const res = await GET(makeGetRequest());
    const data = await res.json();

    expect(data.mentors[0].submittedAt).toBeNull();
  });

  it("returns 500 when Firestore throws", async () => {
    vi.mocked(verifyAdmin).mockResolvedValue(mockAdmin as any);
    mockGet.mockRejectedValue(new Error("DB error"));

    const res = await GET(makeGetRequest());
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("Failed to list mentors");
  });
});
