import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyAdminSpy, listSpy } = vi.hoisted(() => ({
  verifyAdminSpy: vi.fn(),
  listSpy: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({ verifyAdmin: verifyAdminSpy }));
vi.mock("@/services/businessHiringBetaService", () => ({
  listBusinessHiringBetaInterests: listSpy,
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { GET } from "./route";

const request = new Request("http://localhost/api/admin/business-hiring-beta");

describe("GET /api/admin/business-hiring-beta", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("does not expose business role requests without admin authority", async () => {
    verifyAdminSpy.mockResolvedValue(null);

    const response = await GET(request);

    expect(response.status).toBe(403);
    expect(listSpy).not.toHaveBeenCalled();
  });

  it("returns requests to a verified admin", async () => {
    verifyAdminSpy.mockResolvedValue({ uid: "admin" });
    listSpy.mockResolvedValue([{ id: "bh_opaque" }]);

    const response = await GET(request);

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      data: [{ id: "bh_opaque" }],
    });
  });
});
