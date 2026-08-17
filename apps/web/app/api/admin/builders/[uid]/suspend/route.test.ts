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

import { POST } from "./route";

const admin = { uid: "admin-1" };

function request(suspend: boolean): Request {
  return new Request("http://localhost/api/admin/builders/builder-1/suspend", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ suspend }),
  });
}

describe("POST /api/admin/builders/[uid]/suspend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    verifyAdminMock.mockResolvedValue(admin);
    getBuilderMock.mockResolvedValue({ uid: "builder-1" });
    updateUserMock.mockResolvedValue(undefined);
    revokeMock.mockResolvedValue(undefined);
    updateMock.mockResolvedValue(undefined);
  });

  it("revokes a stored API key when suspending a builder", async () => {
    const response = await POST(request(true), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(updateUserMock).toHaveBeenCalledWith("builder-1", {
      disabled: true,
    });
    expect(revokeMock).toHaveBeenCalledWith("builder-1");
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "suspended",
        apiKeyHash: expect.anything(),
      }),
    );
  });

  it("does not revoke a credential while reactivating a builder", async () => {
    const response = await POST(request(false), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(updateUserMock).toHaveBeenCalledWith("builder-1", {
      disabled: false,
    });
    expect(revokeMock).not.toHaveBeenCalled();
    expect(updateMock).toHaveBeenCalledWith(
      expect.not.objectContaining({ apiKeyHash: expect.anything() }),
    );
  });
});
