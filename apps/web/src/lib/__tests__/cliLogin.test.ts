import { describe, expect, it } from "vitest";

import {
  isCliAuthorizationCode,
  isCliCodeChallenge,
  isCliLoginState,
  safeCliCallbackUrl,
} from "../cliLogin";

describe("CLI login boundary values", () => {
  it("accepts only a loopback callback with an explicit callback route", () => {
    expect(
      safeCliCallbackUrl("http://127.0.0.1:43123/callback")?.toString(),
    ).toBe("http://127.0.0.1:43123/callback");
    expect(safeCliCallbackUrl("http://localhost:43123/callback")).toBeTruthy();
    expect(safeCliCallbackUrl("http://[::1]:43123/callback")).toBeTruthy();
  });

  it.each([
    "https://127.0.0.1:43123/callback",
    "http://127.0.0.1/callback",
    "http://127.0.0.1:43123/other",
    "http://127.0.0.1:43123/callback?token=secret",
    "http://user:pass@127.0.0.1:43123/callback",
    "http://192.168.1.10:43123/callback",
  ])("rejects unsafe callback %s", (value) => {
    expect(safeCliCallbackUrl(value)).toBeNull();
  });

  it("recognizes the fixed-width PKCE and authorization-code forms", () => {
    const value = "a".repeat(43);

    expect(isCliCodeChallenge(value)).toBe(true);
    expect(isCliAuthorizationCode(`bpc_${value}`)).toBe(true);
    expect(isCliCodeChallenge(`${value}=`)).toBe(false);
    expect(isCliAuthorizationCode(`bp_${value}`)).toBe(false);
  });

  it("requires a bounded non-empty login state", () => {
    expect(isCliLoginState("state-from-cli-123")).toBe(true);
    expect(isCliLoginState("")).toBe(false);
    expect(isCliLoginState("x".repeat(201))).toBe(false);
  });
});
