// oxlint-disable anti-slop/no-module-mocking -- isolate Firebase Analytics side-effect initialization.
import { beforeEach, describe, expect, it, vi } from "vitest";

const analyticsMocks = vi.hoisted(() => ({
  getAnalytics: vi.fn(() => ({ type: "analytics" })),
  isSupported: vi.fn(() => Promise.resolve(true)),
}));

vi.mock("firebase/analytics", () => analyticsMocks);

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

  it("does not start Firebase Analytics without explicit opt-in", async () => {
    await import("../firebase");

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });

  it("does not start Firebase Analytics before consent", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";

    await import("../firebase");

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });

  it("leaves analytics to the shared consent owner even after consent", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
    localStorage.setItem("buffalo-analytics-consent", "granted");

    const firebase = await import("../firebase");

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
    expect(firebase.analytics).toBeNull();
    expect(firebase.auth).not.toBeNull();
    expect(firebase.storage).not.toBeNull();
  });

  it("does not start Firebase Analytics with a synthetic API key", async () => {
    process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] = "true";
    localStorage.setItem("buffalo-analytics-consent", "granted");
    process.env["NEXT_PUBLIC_FIREBASE_API_KEY"] =
      "AIza-test-public-browser-key";

    await import("../firebase");

    expect(analyticsMocks.isSupported).not.toHaveBeenCalled();
    expect(analyticsMocks.getAnalytics).not.toHaveBeenCalled();
  });
});
