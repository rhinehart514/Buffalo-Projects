import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockCollection } = vi.hoisted(() => {
  const mockCollection = vi.fn();
  return { mockCollection };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: { collection: mockCollection },
  adminAuth: { verifyIdToken: vi.fn() },
}));

import { GET } from "../../admin/counts/route";

describe("GET /api/admin/counts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns counts for all collections", async () => {
    const counts: Record<string, number> = {
      infoSessionSignups: 5,
      applications: 10,
      builders: 3,
      opportunities: 7,
    };

    mockCollection.mockImplementation((name: string) => {
      if (name === "opportunities") {
        return {
          where: vi.fn().mockReturnValue({
            count: vi.fn().mockReturnValue({
              get: vi.fn().mockResolvedValue({
                data: () => ({ count: counts[name] }),
              }),
            }),
          }),
        };
      }
      return {
        count: vi.fn().mockReturnValue({
          get: vi.fn().mockResolvedValue({
            data: () => ({ count: counts[name] }),
          }),
        }),
      };
    });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.info).toBe(5);
    expect(data.applications).toBe(10);
    expect(data.builders).toBe(3);
    expect(data.opportunities).toBe(7);
    expect(data.total).toBe(15); // info + applications
  });

  it("returns zeros when Firestore throws", async () => {
    mockCollection.mockImplementation(() => {
      throw new Error("DB error");
    });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data).toEqual({
      total: 0,
      info: 0,
      applications: 0,
      builders: 0,
      opportunities: 0,
    });
  });
});
