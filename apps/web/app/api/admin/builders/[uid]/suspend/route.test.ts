import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  verifyAdminMock,
  suspendBuilderAccountMock,
  reactivateBuilderAccountMock,
  LifecycleError,
} = vi.hoisted(() => ({
  verifyAdminMock: vi.fn(),
  suspendBuilderAccountMock: vi.fn(),
  reactivateBuilderAccountMock: vi.fn(),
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
  suspendBuilderAccount: suspendBuilderAccountMock,
  reactivateBuilderAccount: reactivateBuilderAccountMock,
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
    suspendBuilderAccountMock.mockResolvedValue(undefined);
    reactivateBuilderAccountMock.mockResolvedValue(undefined);
  });

  it("delegates suspension to the transactional account lifecycle owner", async () => {
    const response = await POST(request(true), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(suspendBuilderAccountMock).toHaveBeenCalledWith(
      "builder-1",
      "admin-1",
    );
    expect(reactivateBuilderAccountMock).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON without changing account state", async () => {
    const response = await POST(
      new Request("http://localhost/api/admin/builders/builder-1/suspend", {
        method: "POST",
        body: "{",
      }),
      {
        params: Promise.resolve({ uid: "builder-1" }),
      },
    );
    expect(response.status).toBe(400);
    expect(suspendBuilderAccountMock).not.toHaveBeenCalled();
  });

  it("delegates reactivation to the guarded account lifecycle owner", async () => {
    const response = await POST(request(false), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(200);
    expect(reactivateBuilderAccountMock).toHaveBeenCalledWith("builder-1");
    expect(suspendBuilderAccountMock).not.toHaveBeenCalled();
  });

  it.each(["deleted", "deleting"])(
    "returns 409 instead of reviving a %s Builder",
    async (status) => {
      reactivateBuilderAccountMock.mockRejectedValueOnce(
        new LifecycleError(
          "INVALID_TRANSITION",
          `Builder account cannot transition from ${status} to active`,
        ),
      );

      const response = await POST(request(false), {
        params: Promise.resolve({ uid: "builder-1" }),
      });

      expect(response.status).toBe(409);
    },
  );

  it("returns 404 for a missing Builder", async () => {
    suspendBuilderAccountMock.mockRejectedValueOnce(
      new LifecycleError("BUILDER_NOT_FOUND", "Builder not found"),
    );

    const response = await POST(request(true), {
      params: Promise.resolve({ uid: "builder-1" }),
    });

    expect(response.status).toBe(404);
  });
});
