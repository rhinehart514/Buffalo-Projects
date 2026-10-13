// oxlint-disable anti-slop/no-module-mocking -- isolate credential-free Admin startup.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
    getAppsMock.mockReturnValue([]);
    getAuthMock.mockReturnValue(authService);
    getFirestoreMock.mockReturnValue(dbService);
  });
  afterEach(() => vi.unstubAllEnvs());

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

  it("configures the supplied default Storage bucket for emulator startup", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "1");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo-storage-fixture");
    vi.stubEnv(
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
      " demo-storage-fixture.appspot.com ",
    );
    const { adminDb } = await import("../firebaseAdmin");
    adminDb.collection("builders");
    expect(initializeAppMock).toHaveBeenCalledWith({
      projectId: "demo-storage-fixture",
      storageBucket: "demo-storage-fixture.appspot.com",
    });
  });

  it("configures the supplied default Storage bucket with service-account startup", async () => {
    const account = {
      project_id: "fake-project",
      client_email: "fixture@example.test",
      private_key: "fake-test-key",
    };
    const credential = { fixture: "certificate" };
    certMock.mockReturnValue(credential);
    vi.stubEnv(
      "FIREBASE_SERVICE_ACCOUNT_BASE64",
      Buffer.from(JSON.stringify(account)).toString("base64"),
    );
    vi.stubEnv(
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
      "fake-storage-fixture.appspot.com",
    );
    const { adminDb } = await import("../firebaseAdmin");
    adminDb.collection("builders");
    expect(certMock).toHaveBeenCalledWith(account);
    expect(initializeAppMock).toHaveBeenCalledWith({
      credential,
      storageBucket: "fake-storage-fixture.appspot.com",
    });
  });

  it("does not invent a default Storage bucket when none was configured", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "1");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "");
    const { adminDb } = await import("../firebaseAdmin");
    adminDb.collection("builders");
    expect(initializeAppMock).toHaveBeenCalledWith(
      expect.objectContaining({ storageBucket: undefined }),
    );
  });

  it("reuses an initialized app without changing its Storage authority", async () => {
    getAppsMock.mockReturnValue([{}]);
    vi.stubEnv(
      "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
      "other-configured-bucket.appspot.com",
    );
    const { adminDb } = await import("../firebaseAdmin");
    adminDb.collection("builders");
    expect(initializeAppMock).not.toHaveBeenCalled();
  });
});
