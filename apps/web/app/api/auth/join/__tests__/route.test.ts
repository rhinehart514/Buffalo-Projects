// oxlint-disable anti-slop/no-module-mocking -- SAFETY: This route contract test isolates Firebase Admin, rate limiting, identity, and logging boundaries while exercising the join transaction contract.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockAdminAuth,
  mockAdminDb,
  mockAppRef,
  mockAppDoc,
  mockBatch,
  mockLogger,
  mockRateLimit,
  BuilderIdentityError,
  createBuilder,
  getApplication,
  getHandle,
  resetApplication,
} = vi.hoisted(() => {
  const appRef = { id: "application-1" };
  const application = {
    email: "builder@example.com",
    name: "Builder",
    track: "builder",
    createdAt: new Date(),
    inviteStatus: "pending",
  };
  const appDoc = {
    ref: appRef,
    data: () => application,
  };
  const builderRef = { id: "builder-1" };
  const batch = {
    set: vi.fn(),
    update: vi.fn(),
    commit: vi.fn(),
  };
  const transactionQueue = { current: Promise.resolve() };
  type JoinTransaction = {
    get: () => Promise<{
      exists: boolean;
      data: () => typeof application;
    }>;
    update: (_ref: unknown, update: Record<string, unknown>) => void;
  };
  const adminDb = {
    collection: vi.fn((name: string) => {
      if (name === "applications") {
        return {
          where: vi.fn(() => ({
            limit: vi.fn(() => ({ get: getApplication })),
          })),
          doc: vi.fn(() => appRef),
        };
      }
      return {
        where: vi.fn(() => ({
          limit: vi.fn(() => ({ get: getHandle })),
        })),
        doc: vi.fn(() => builderRef),
      };
    }),
    batch: vi.fn(() => batch),
    runTransaction: vi.fn(
      <Result>(
        callback: (tx: JoinTransaction) => Promise<Result>,
      ): Promise<Result> => {
        const run = transactionQueue.current.then(async () => {
          const tx = {
            get: vi.fn(async () => ({
              exists: true,
              data: () => ({ ...application }),
            })),
            update: vi.fn((_ref: unknown, update: Record<string, unknown>) => {
              Object.assign(application, update);
            }),
          };
          return callback(tx);
        });
        transactionQueue.current = run.then(
          () => undefined,
          () => undefined,
        );
        return run;
      },
    ),
  };
  const getApplication = vi.fn(async () => ({ empty: false, docs: [appDoc] }));
  const getHandle = vi.fn(async () => ({ empty: true, docs: [] }));

  return {
    mockAdminAuth: {
      createUser: vi.fn(async () => ({ uid: "builder-1" })),
      deleteUser: vi.fn(async () => undefined),
      createCustomToken: vi.fn(async () => "custom-token"),
    },
    mockAdminDb: adminDb,
    mockAppRef: appRef,
    mockAppDoc: appDoc,
    mockBatch: batch,
    mockLogger: { error: vi.fn() },
    mockRateLimit: vi.fn(async () => ({ allowed: true })),
    BuilderIdentityError: class BuilderIdentityError extends Error {
      constructor(
        readonly code: string,
        message: string,
      ) {
        super(message);
      }
    },
    createBuilder: vi.fn(async (data) => ({ ...data })),
    getApplication,
    getHandle,
    resetApplication: () => {
      application.inviteStatus = "pending";
      delete application.inviteClaimId;
      delete application.inviteClaimedAt;
    },
  };
});

vi.mock("@/services/firebaseAdmin", () => ({
  adminAuth: mockAdminAuth,
  adminDb: mockAdminDb,
}));
vi.mock("@/services/builderIdentityService", () => ({
  BuilderIdentityError,
}));
vi.mock("@/services/domainService", () => ({ createBuilder }));
vi.mock("@/lib/http/requestRateLimit", () => ({
  enforceApiRateLimit: mockRateLimit,
}));
vi.mock("@/utils/logger", () => ({ logger: mockLogger }));

import { claimInvite } from "../inviteClaim";
import { POST } from "../route";

function request() {
  return new Request("https://buffaloprojects.com/api/auth/join", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      token: "invite-token",
      password: "StrongPassword1",
    }),
  });
}

describe("POST /api/auth/join", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetApplication();
    mockBatch.commit.mockResolvedValue(undefined);
    mockBatch.set.mockReset();
    mockBatch.update.mockReset();
    getApplication.mockResolvedValue({ empty: false, docs: [mockAppDoc] });
    getHandle.mockResolvedValue({ empty: true, docs: [] });
    createBuilder.mockImplementation(async (data) => ({ ...data }));
  });

  it("claims an invite before creating the account and returns the custom token privately", async () => {
    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      customToken: "custom-token",
    });
    expect(mockAdminAuth.createUser).toHaveBeenCalledTimes(1);
    expect(createBuilder).toHaveBeenCalledWith(
      expect.objectContaining({
        uid: "builder-1",
        handle: "builder",
        email: "builder@example.com",
      }),
      {
        ref: mockAppRef,
        data: expect.objectContaining({
          inviteStatus: "claimed",
          claimedByUid: "builder-1",
          email: expect.anything(),
          name: expect.anything(),
          track: expect.anything(),
          whatToBuild: expect.anything(),
          startupStatus: expect.anything(),
          inviteToken: expect.anything(),
        }),
      },
    );
  });

  it("rejects malformed input before claiming an invite", async () => {
    const malformed = new Request("https://buffaloprojects.com/api/auth/join", {
      method: "POST",
      body: "{",
    });
    expect((await POST(malformed)).status).toBe(400);
    expect(
      (
        await POST(
          new Request("https://buffaloprojects.com/api/auth/join", {
            method: "POST",
            body: "null",
          }),
        )
      ).status,
    ).toBe(400);
    expect(mockAdminAuth.createUser).not.toHaveBeenCalled();
  });

  it("returns a sign-in conflict when an invited email already has an account", async () => {
    mockAdminAuth.createUser.mockRejectedValueOnce({
      code: "auth/email-already-exists",
    });
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "An account already uses this email. Sign in instead.",
    });
  });

  it("serializes concurrent claims so only one request can reserve the invite", async () => {
    const [first, second] = await Promise.all([
      claimInvite(mockAppRef),
      claimInvite(mockAppRef),
    ]);

    expect(first.ok).toBe(true);
    expect(second).toEqual({
      ok: false,
      error: "Token is currently being used",
      status: 409,
    });
  });
});
