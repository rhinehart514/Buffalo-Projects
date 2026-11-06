// @vitest-environment node
import { afterEach, expect, it, vi } from "vitest";

// Exercise the actual SDK initialization rather than the shared client doubles.
vi.unmock("firebase/app");
vi.unmock("firebase/auth");

afterEach(async () => {
  const { deleteApp, getApps } = await import("firebase/app");
  await Promise.all(getApps().map((app) => deleteApp(app)));
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});
it("requires configured Auth and binds emulator Auth without sending requests", async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "0");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "");
  const disabled = await import("./firebaseAuthClient");
  expect(disabled.auth).toBeNull();
  expect(() => disabled.requireFirebaseAuth()).toThrow(
    "Firebase Auth has not been initialized",
  );
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "1");
  const enabled = await import("./firebaseAuthClient");
  expect(enabled.requireFirebaseAuth()).toBe(enabled.auth);
  expect(enabled.auth?.emulatorConfig).toMatchObject({
    host: "localhost",
    port: 9099,
    protocol: "http",
  });
});

it("does not swallow an invalid emulator URL configuration", async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_EMULATOR", "1");
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_URL", "ftp://localhost:9099");
  await expect(import("./firebaseAuthClient")).rejects.toMatchObject({
    code: "auth/invalid-emulator-scheme",
  });
});
