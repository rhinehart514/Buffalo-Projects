import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCollection } = vi.hoisted(() => {
  const mockCollection = vi.fn();
  return { mockCollection };
});

const { verifyAdminMock } = vi.hoisted(() => ({
  verifyAdminMock: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({
  verifyAdmin: verifyAdminMock,
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { GET } from "../../admin/counts/route";

describe("GET /api/admin/counts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAdminMock.mockResolvedValue({ uid: "admin-1" });
  });

  it("requires an admin and does not query Firestore otherwise", async () => {
    verifyAdminMock.mockResolvedValue(null);

    const res = await GET(new Request("http://localhost/api/admin/counts"));

    expect(res.status).toBe(403);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(mockCollection).not.toHaveBeenCalled();
  });

  it("returns counts for all collections", async () => {
    const counts: Record<string, number> = {
      infoSessionSignups: 5,
      applications: 10,
      builders: 3,
    };

    mockCollection.mockImplementation((name: string) => {
      return {
        count: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue({
            data: () => ({ count: counts[name] }),
          }),
        }),
      };
    });

    const res = await GET(new Request("http://localhost/api/admin/counts"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.info).toBe(5);
    expect(data.applications).toBe(10);
    expect(data.builders).toBe(3);
    expect(data.total).toBe(15); // info + applications
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns zeros when Firestore throws", async () => {
    mockCollection.mockImplementation(() => {
      throw new Error("DB error");
    });

    const res = await GET(new Request("http://localhost/api/admin/counts"));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({
      total: 0,
      info: 0,
      applications: 0,
      builders: 0,
    });
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
