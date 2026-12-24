import { afterEach, describe, expect, it, vi } from "vitest";

import { handoffCookie, handoffCookieOptions, handOffToken } from "./handoff";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the sign-in handoff cookie", () => {
  it.each(["claude", "github", "linkedin"] as const)(
    "is HTTP-only, strict and sent only to %s's exchange",
    (provider) => {
      expect(handoffCookie(provider)).toBe(`${provider}_firebase_handoff`);
      expect(handoffCookieOptions(provider, 60)).toEqual({
        httpOnly: true,
        maxAge: 60,
        path: `/api/auth/${provider}/complete`,
        sameSite: "strict",
        secure: false,
      });
      vi.stubEnv("NODE_ENV", "production");
      expect(handoffCookieOptions(provider, 60).secure).toBe(true);
    },
  );

  it("carries the token in the cookie, never in the address, uncached", () => {
    const response = handOffToken(
      "claude",
      new URL("https://buffaloprojects.com/claude-complete?redirect=/projects"),
      "secret-token",
    );
    expect(response.headers.get("location")).toBe(
      "https://buffaloprojects.com/claude-complete?redirect=/projects",
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.cookies.get("claude_firebase_handoff")?.value).toBe(
      "secret-token",
    );
  });
});
