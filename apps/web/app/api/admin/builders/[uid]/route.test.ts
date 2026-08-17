import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAdminMock,
  getBuilderMock,
  updateMock,
  updateUserMock,
  revokeMock,
} = vi.hoisted(() => ({
  verifyAdminMock: vi.fn(),
  getBuilderMock: vi.fn(),
  updateMock: vi.fn(),
  updateUserMock: vi.fn(),
  revokeMock: vi.fn(),
}));

vi.mock("@/lib/adminAuth", () => ({ verifyAdmin: verifyAdminMock }));
vi.mock("@/services/domainService", () => ({ getBuilder: getBuilderMock }));
vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: {
    updateUser: updateUserMock,
    revokeRefreshTokens: revokeMock,
  },
  adminDb: {
    collection: vi.fn(() => ({ doc: vi.fn(() => ({ update: updateMock })) })),
  },
}));
vi.mock("@/utils/logger", () => ({ logger: { error: vi.fn() } }));

import { DELETE } from "./route";

const admin = { uid: "admin-1" };

function request(): Request {
  return new Request("http://localhost/api/admin/builders/builder-1", {
    method: "DELETE",
  });
}

describe("DELETE /api/admin/builders/[uid]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAdminMock.mockResolvedValue(admin);
    getBuilderMock.mockResolvedValue({ uid: "builder-1" });
    updateUserMock.mockResolvedValue(undefined);
    revokeMock.mockResolvedValue(undefined);
    updateMock.mockResolvedValue(undefined);
  });

  it("revokes a stored API key when soft-deleting a builder", async () => {
    const response = await DELETE(request(), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(updateUserMock).toHaveBeenCalledWith("builder-1", {
      disabled: true,
    });
    expect(revokeMock).toHaveBeenCalledWith("builder-1");
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "deleted",
        apiKeyHash: expect.anything(),
      }),
    );
  });
});
