import { describe, expect, it } from "vitest";

import { isTransientNetworkError, retryTransient } from "./publicReadCache";

function networkError(code: string, message: string): Error {
  return Object.assign(new Error(message), { code });
}

describe("retryTransient", () => {
  it("retries once when Firestore REST drops the connection", async () => {
    let calls = 0;
    const value = await retryTransient(async () => {
      calls += 1;
      if (calls === 1) {
        throw networkError(
          "EPIPE",
          "request to firestore failed, reason: write EPIPE",
        );
      }
      return "organizations";
    });
    expect(value).toBe("organizations");
    expect(calls).toBe(2);
  });

  it("gives up after the one retry", async () => {
    let calls = 0;
    await expect(
      retryTransient(async () => {
        calls += 1;
        throw networkError("ECONNRESET", "socket hang up");
      }),
    ).rejects.toThrow("socket hang up");
    expect(calls).toBe(2);
  });

  it("does not retry a real failure", async () => {
    let calls = 0;
    await expect(
      retryTransient(async () => {
        calls += 1;
        throw new Error("PERMISSION_DENIED");
      }),
    ).rejects.toThrow("PERMISSION_DENIED");
    expect(calls).toBe(1);
  });
});

describe("isTransientNetworkError", () => {
  it("recognizes the drops production logged", () => {
    expect(
      isTransientNetworkError(
        new Error(
          "failed, reason: Client network socket disconnected before secure TLS connection was established",
        ),
      ),
    ).toBe(true);
    expect(isTransientNetworkError(networkError("ECONNRESET", "x"))).toBe(true);
    expect(isTransientNetworkError(new Error("4 DEADLINE_EXCEEDED"))).toBe(
      false,
    );
  });
});
