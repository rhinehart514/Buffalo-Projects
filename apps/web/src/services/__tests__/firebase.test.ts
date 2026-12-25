// @vitest-environment jsdom
// oxlint-disable anti-slop/no-module-mocking -- isolate Firebase Analytics side-effect initialization.
import { beforeEach, describe, expect, it, vi } from "vitest";

const analyticsMocks = vi.hoisted(() => ({
  getAnalytics: vi.fn(() => ({ type: "analytics" })),
  isSupported: vi.fn(() => Promise.resolve(true)),
}));

vi.mock("firebase/analytics", () => analyticsMocks);
vi.mock("firebase/auth", () => ({
  getAuth: vi.fn(() => ({ app: { name: "[DEFAULT]" } })),
  connectAuthEmulator: vi.fn(),
  onAuthStateChanged: vi.fn(),
}));
vi.mock("firebase/storage", () => ({
  getStorage: vi.fn(() => ({ app: { name: "[DEFAULT]" } })),
  connectStorageEmulator: vi.fn(),
}));

async function loadFirebase() {
  const app = await import("../firebaseClientApp");
  const auth = await import("../firebaseAuthClient");
  const storage = await import("../firebase");
  return { ...app, ...auth, ...storage };
}

const firebaseEnv = {
  NEXT_PUBLIC_FIREBASE_API_KEY: `AIza${"a".repeat(35)}`,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: "test-project.firebaseapp.com",
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: "test-project-buffalo",
  NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "test-project-buffalo.appspot.com",
  NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: "123456789012",
  NEXT_PUBLIC_FIREBASE_APP_ID: "1:123456789012:web:test123456789abc",
  NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: "G-TESTTEST",
};

describe("Firebase client analytics initialization", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    Object.assign(process.env, firebaseEnv);
    process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "0";
    delete process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"];
    localStorage.clear();
  });

  it("can initialize Storage without initializing Auth", async () => {
    const { getAuth } = await import("firebase/auth");
    const { getStorage } = await import("firebase/storage");
    await import("../firebase");
    expect(getStorage).toHaveBeenCalledOnce();
    expect(getAuth).not.toHaveBeenCalled();
  });

  it("does not start Firebase Analytics without explicit opt-in", async () => {
    await loadFirebase();

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });

  it("does not start Firebase Analytics before consent", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";

    await loadFirebase();

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });

  it("leaves analytics to the shared consent owner even after consent", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
    localStorage.setItem("buffalo-analytics-consent", "granted");

    const firebase = await loadFirebase();

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
    expect(firebase.auth).not.toBeNull();
    expect(firebase.storage).not.toBeNull();
  });

  it("does not start Firebase Analytics with a synthetic API key", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
    localStorage.setItem("buffalo-analytics-consent", "granted");
    process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] =
      "AIza-test-public-browser-key";

    await loadFirebase();

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });
});

describe("Firebase client configuration", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
    Object.assign(process.env, firebaseEnv);
    process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] = "0";
  });

  it("hands out Auth once the config is complete", async () => {
    const firebase = await loadFirebase();

    expect(firebase.isFirebaseConfigured).toBe(true);
    expect(firebase.requireFirebaseAuth()).toBe(firebase.auth);
  });

  it("runs without Firebase in development when config is missing", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "");

    const firebase = await loadFirebase();

    expect(firebase.isFirebaseConfigured).toBe(false);
    expect(firebase.auth).toBeNull();
    expect(firebase.storage).toBeNull();
    expect(() => firebase.requireFirebaseAuth()).toThrow(
      "Firebase Auth has not been initialized",
    );
  });

  it("refuses to start outside development when config is missing", async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "");

    await expect(loadFirebase()).rejects.toThrow(
      "Missing required Firebase configuration: appId",
    );
  });

  it("disables Firebase on a placeholder key outside production", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "your_api_key_here");

    const firebase = await loadFirebase();

    expect(firebase.isFirebaseConfigured).toBe(false);
  });

  it("rejects a placeholder or malformed key in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "your_api_key_here");
    await expect(loadFirebase()).rejects.toThrow("placeholder values detected");

    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "not-a-google-key");
    await expect(loadFirebase()).rejects.toThrow(
      "Invalid Firebase API key format",
    );
  });

  it("starts against the local emulators even without config", async () => {
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "1");
    vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "");
    vi.stubEnv("FIREBASE_STORAGE_EMULATOR_HOST", "127.0.0.1:9199");

    const firebase = await loadFirebase();

    expect(firebase.isFirebaseConfigured).toBe(true);
    expect(firebase.auth).not.toBeNull();
    expect(firebase.storage).not.toBeNull();
  });
});
