import { describe, expect, it } from "vitest";

import {
  GENERIC_SIGN_IN_ERROR,
  SIGN_IN_ERROR_MESSAGES,
  signInErrorMessage,
  signInErrorPath,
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

  it.each(["github", "claude", "linkedin"])(
    "tells a person whose email already has an account to use it (%s)",
    (provider) => {
      expect(signInErrorMessage(`${provider}_email_exists`)).toMatch(
        /the way you did before|existing method/u,
      );
    },
  );

  it("keeps where the person was headed", () => {
    expect(signInErrorPath("github_failed", "/jobs/a?b=c&d=e")).toBe(
      "/signin?error=github_failed&redirect=%2Fjobs%2Fa%3Fb%3Dc%26d%3De",
    );
    expect(signInErrorPath("github_failed")).toBe(
      "/signin?error=github_failed",
    );
  });

  it("never echoes attacker-controlled text", () => {
    const injected = "Your account is locked. Call 555-0100 to restore it.";
    expect(signInErrorMessage(injected)).toBe(GENERIC_SIGN_IN_ERROR);
    expect(signInErrorMessage("toString")).toBe(GENERIC_SIGN_IN_ERROR);
    expect(signInErrorMessage("__proto__")).toBe(GENERIC_SIGN_IN_ERROR);
  });
});
