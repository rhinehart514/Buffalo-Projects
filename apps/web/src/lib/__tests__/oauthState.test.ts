import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  sanitizeOAuthReturnPath,
  signOAuthState,
  verifyOAuthState,
} from "@/lib/http/oauthState";

describe("OAuth return paths", () => {
  beforeEach(() => {
    process.env["OAUTH_STATE_SECRET"] = "oauth-state-secret";
    process.env["NEXT_PUBLIC_SITE_URL"] = "https://buffaloprojects.com";
  });

  afterEach(() => {
    delete process.env["OAUTH_STATE_SECRET"];
    delete process.env["NEXT_PUBLIC_SITE_URL"];
  });

  it.each([
    "//evil.example/account",
    "/\\evil.example/account",
    "/%5Cevil.example/account",
    "/%2F%2Fevil.example/account",
    "/%252F%252Fevil.example/account",
    "/%0D%0Aset-cookie:evil",
    "/\u0000unexpected",
    "https://evil.example/account",
  ])("rejects an unsafe return path: %s", (returnPath) => {
    expect(
      sanitizeOAuthReturnPath(returnPath, "https://buffaloprojects.com"),
    ).toBeUndefined();
  });

  it("accepts a same-origin path and preserves its query and hash", () => {
    expect(
      sanitizeOAuthReturnPath(
        "/app/settings?source=linear%20oauth#connections",
        "https://buffaloprojects.com",
      ),
    ).toBe("/app/settings?source=linear%20oauth#connections");
  });

  it("does not put an unsafe return path into signed state", () => {
    const signed = signOAuthState({
      uid: "builder-1",
      returnTo: "/%2F%2Fevil.example/account",
    });

    expect(verifyOAuthState(signed.state, signed.nonce)).toEqual({
      uid: "builder-1",
    });
  });
});
