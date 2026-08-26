import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/services/domainService", () => ({
  getBuilder: vi.fn(),
  toClientSafeBuilder: vi.fn((value: Record<string, unknown>) => {
    const { shareToken: _shareToken, ...safe } = value;
    return safe;
  }),
}));

vi.mock("@/services/accountDeletionService", () => ({
  deleteAccountData: vi.fn(),
  AccountDeletionOwnershipError: class extends Error {
    readonly projectIds: string[];

    constructor(projectIds: string[]) {
      super("ownership transfer required");
      this.projectIds = projectIds;
    }
  },
}));

const { mockDeleteUser } = vi.hoisted(() => ({
  mockDeleteUser: vi.fn(),
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: { deleteUser: mockDeleteUser },
}));

import { deleteAccountData } from "@/services/accountDeletionService";
import { verifyAuth } from "@/lib/auth";
import { getBuilder, toClientSafeBuilder } from "@/services/domainService";
import { DELETE, GET } from "../route";
import { AccountDeletionOwnershipError } from "@/services/accountDeletionService";

const decoded = { uid: "builder-1", email: "builder@example.com" };
const builder = { uid: decoded.uid, handle: "builder-one" };

function makeRequest(confirm?: string): Request {
  return new Request("http://localhost/api/builder/me", {
    method: "DELETE",
    headers: confirm ? { "X-Confirm-Delete": confirm } : undefined,
  });
}

describe("DELETE /api/builder/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue(decoded as never);
    vi.mocked(getBuilder).mockResolvedValue(builder as never);
    vi.mocked(deleteAccountData).mockResolvedValue({
      firestoreDocumentsDeleted: 12,
    });
    mockDeleteUser.mockResolvedValue(undefined);
  });

  it("requires authentication before reading or deleting account data", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(null);

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(401);
    expect(vi.mocked(getBuilder)).not.toHaveBeenCalled();
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("requires the account handle as an explicit deletion confirmation", async () => {
    const response = await DELETE(makeRequest("wrong-handle"));

    expect(response.status).toBe(400);
    expect(vi.mocked(deleteAccountData)).not.toHaveBeenCalled();
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("deletes Firestore account data completely before deleting Auth", async () => {
    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
    expect(vi.mocked(deleteAccountData)).toHaveBeenCalledWith(
      "builder-1",
      "builder-one",
    );
    expect(mockDeleteUser).toHaveBeenCalledWith("builder-1");
    expect(
      vi.mocked(deleteAccountData).mock.invocationCallOrder[0],
    ).toBeLessThan(mockDeleteUser.mock.invocationCallOrder[0]!);
  });

  it("does not delete Auth or claim success when Firestore cleanup fails", async () => {
    vi.mocked(deleteAccountData).mockRejectedValueOnce(
      new Error("batch commit failed"),
    );

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Account deletion failed. Please contact support.",
    });
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });

  it("is idempotent when Auth was already removed after Firestore cleanup", async () => {
    mockDeleteUser.mockRejectedValueOnce({ code: "auth/user-not-found" });

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ success: true });
  });

  it("returns a structured refusal when shared Project ownership needs transfer", async () => {
    vi.mocked(deleteAccountData).mockRejectedValueOnce(
      new AccountDeletionOwnershipError(["shared-project"]),
    );

    const response = await DELETE(makeRequest("builder-one"));

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error:
        "Account deletion is paused until shared Project ownership is transferred.",
      code: "ACCOUNT_DELETION_OWNERSHIP_TRANSFER_REQUIRED",
      projectIds: ["shared-project"],
    });
    expect(mockDeleteUser).not.toHaveBeenCalled();
  });
});

describe("GET /api/builder/me", () => {
  it("returns the explicit client-safe builder projection", async () => {
    vi.mocked(verifyAuth).mockResolvedValue(decoded as never);
    vi.mocked(getBuilder).mockResolvedValue({
      ...builder,
      shareToken: "profile-access-secret",
    } as never);

    const response = await GET(makeRequest());

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ builder });
    expect(toClientSafeBuilder).toHaveBeenCalledOnce();
  });
});
