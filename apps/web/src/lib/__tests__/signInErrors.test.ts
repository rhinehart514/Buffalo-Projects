import { describe, expect, it } from "vitest";

import {
  GENERIC_SIGN_IN_ERROR,
  SIGN_IN_ERROR_MESSAGES,
  signInErrorMessage,
} from "../signInErrors";

describe("signInErrorMessage", () => {
  it("returns null when there is no error", () => {
    expect(signInErrorMessage(null)).toBeNull();
    expect(signInErrorMessage("")).toBeNull();
  });

  it("maps known codes to fixed copy", () => {
    expect(signInErrorMessage("linkedin_denied")).toBe(
      SIGN_IN_ERROR_MESSAGES.linkedin_denied,
    );
    expect(signInErrorMessage("reauth_required")).toBe(
      SIGN_IN_ERROR_MESSAGES.reauth_required,
    );
  });

  it("never echoes attacker-controlled text", () => {
    const injected = "Your account is locked. Call 555-0100 to restore it.";
    expect(signInErrorMessage(injected)).toBe(GENERIC_SIGN_IN_ERROR);
    expect(signInErrorMessage("toString")).toBe(GENERIC_SIGN_IN_ERROR);
    expect(signInErrorMessage("__proto__")).toBe(GENERIC_SIGN_IN_ERROR);
  });
});
