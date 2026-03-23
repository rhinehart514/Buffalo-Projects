import { describe, expect, it } from "vitest";

import { isOfflineFirebaseError } from "@/utils/firebaseErrors";

describe("isOfflineFirebaseError", () => {
  it("returns true when navigator is offline", () => {
    const original = navigator.onLine;
    Object.defineProperty(navigator, "onLine", {
      value: false,
      configurable: true,
    });

    expect(isOfflineFirebaseError(new Error("any error"))).toBe(true);

    Object.defineProperty(navigator, "onLine", {
      value: original,
      configurable: true,
    });
  });

  it("returns true for Firebase error with 'unavailable' code", () => {
    const error = { code: "unavailable", message: "service unavailable" };
    expect(isOfflineFirebaseError(error)).toBe(true);
  });

  it("returns true for Firebase error with 'failed-precondition' code", () => {
    const error = { code: "failed-precondition", message: "failed" };
    expect(isOfflineFirebaseError(error)).toBe(true);
  });

  it("returns true for Firebase error with 'network-request-failed' code", () => {
    const error = { code: "network-request-failed", message: "network failed" };
    expect(isOfflineFirebaseError(error)).toBe(true);
  });

  it("returns true for error message containing 'offline'", () => {
    const error = new Error("Client is offline");
    expect(isOfflineFirebaseError(error)).toBe(true);
  });

  it("returns true for error message containing 'unavailable'", () => {
    const error = new Error("Service unavailable");
    expect(isOfflineFirebaseError(error)).toBe(true);
  });

  it("returns false for unrelated Firebase error", () => {
    const error = { code: "permission-denied", message: "No access" };
    expect(isOfflineFirebaseError(error)).toBe(false);
  });

  it("returns false for generic error without offline keywords", () => {
    const error = new Error("Something went wrong");
    expect(isOfflineFirebaseError(error)).toBe(false);
  });

  it("returns false for string without offline keywords", () => {
    expect(isOfflineFirebaseError("generic error")).toBe(false);
  });

  it("returns false for null", () => {
    expect(isOfflineFirebaseError(null)).toBe(false);
  });

  it("returns false for undefined", () => {
    expect(isOfflineFirebaseError(undefined)).toBe(false);
  });

  it("returns false for non-error object without code", () => {
    expect(isOfflineFirebaseError({ foo: "bar" })).toBe(false);
  });

  it("handles string error containing 'offline'", () => {
    // extractMessage returns the string directly
    expect(isOfflineFirebaseError("offline")).toBe(true);
  });
});
