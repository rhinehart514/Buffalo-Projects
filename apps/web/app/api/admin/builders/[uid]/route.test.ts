import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyAdminMock, softDeleteBuilderAccountMock, LifecycleError } =
  vi.hoisted(() => ({
    verifyAdminMock: vi.fn(),
    softDeleteBuilderAccountMock: vi.fn(),
    LifecycleError: class BuilderAccountLifecycleError extends Error {
      constructor(
        readonly code: "BUILDER_NOT_FOUND" | "INVALID_TRANSITION",
        message: string,
      ) {
        super(message);
      }
    },
  }));

vi.mock("@/lib/http/adminAuth", () => ({ verifyAdmin: verifyAdminMock }));
vi.mock("@/services/builderAccountLifecycleService", () => ({
  BuilderAccountLifecycleError: LifecycleError,
  softDeleteBuilderAccount: softDeleteBuilderAccountMock,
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
    softDeleteBuilderAccountMock.mockResolvedValue(undefined);
  });

  it("delegates soft deletion to the status-first lifecycle owner", async () => {
    const response = await DELETE(request(), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(softDeleteBuilderAccountMock).toHaveBeenCalledWith(
      "builder-1",
      "admin-1",
    );
  });

  it("does not replace an in-progress owner deletion lifecycle", async () => {
    softDeleteBuilderAccountMock.mockRejectedValueOnce(
      new LifecycleError(
        "INVALID_TRANSITION",
        "Builder account cannot transition from deleting to deleted",
      ),
    );

    const response = await DELETE(request(), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(409);
  });

  it("returns 404 for a missing Builder", async () => {
    softDeleteBuilderAccountMock.mockRejectedValueOnce(
      new LifecycleError("BUILDER_NOT_FOUND", "Builder not found"),
    );

    const response = await DELETE(request(), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(404);
  });
});
