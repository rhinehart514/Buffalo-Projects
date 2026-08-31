// oxlint-disable anti-slop/no-module-mocking -- isolate credential-free Admin startup.
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  authService,
  certMock,
  dbService,
  getAppsMock,
  getAuthMock,
  getFirestoreMock,
  initializeAppMock,
} = vi.hoisted(() => ({
  authService: {
    app: { name: "mock-app" },
    verifyIdToken: vi.fn(),
  },
  certMock: vi.fn(),
  dbService: {
    app: { name: "mock-app" },
    collection: vi.fn(),
    settings: vi.fn(),
  },
  getAppsMock: vi.fn(() => []),
  getAuthMock: vi.fn(),
  getFirestoreMock: vi.fn(),
  initializeAppMock: vi.fn(),
}));

vi.mock("firebase-admin/app", () => ({
  cert: certMock,
  getApps: getAppsMock,
  initializeApp: initializeAppMock,
}));
vi.mock("firebase-admin/auth", () => ({ getAuth: getAuthMock }));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: vi.fn() },
  getFirestore: getFirestoreMock,
}));

function request(authorization?: string): Request {
  return new Request("https://buffaloprojects.com/api/builder/me/vouches", {
    headers: authorization ? { Authorization: authorization } : undefined,
  });
}

describe("credential-free Firebase Admin imports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.resetModules();
    delete process.env["FIREBASE_SERVICE_ACCOUNT_BASE64"];
    process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "0";
  });

  it("does not initialize Admin while importing an authenticated route", async () => {
    const { GET } = await import("../../../app/api/builder/me/vouches/route");
    const response = await GET(request());

    expect(response.status).toBe(401);
    expect(getAppsMock).not.toHaveBeenCalled();
    expect(initializeAppMock).not.toHaveBeenCalled();
  });

  it("turns a credential-free verification attempt into 401", async () => {
    const { GET } = await import("../../../app/api/builder/me/vouches/route");
    const response = await GET(request("Bearer malformed-token"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(getAppsMock).toHaveBeenCalledOnce();
    expect(certMock).not.toHaveBeenCalled();
    expect(initializeAppMock).not.toHaveBeenCalled();
    expect(getAuthMock).not.toHaveBeenCalled();
    expect(getFirestoreMock).not.toHaveBeenCalled();
  });

  it("returns service values and bound methods after lazy resolution", async () => {
    getAppsMock.mockReturnValue([{}]);
    getAuthMock.mockReturnValue(authService);
    getFirestoreMock.mockReturnValue(dbService);

    const { adminAuth, adminDb } = await import("../firebaseAdmin");

    expect(adminAuth.app).toBe(authService.app);
    expect(adminDb.app).toBe(dbService.app);
    expect(adminAuth.verifyIdToken).not.toBe(authService.verifyIdToken);
    await adminAuth.verifyIdToken("token", true);
    expect(authService.verifyIdToken).toHaveBeenCalledWith("token", true);
    adminDb.collection("builders");
    expect(dbService.collection).toHaveBeenCalledWith("builders");
  });
});
