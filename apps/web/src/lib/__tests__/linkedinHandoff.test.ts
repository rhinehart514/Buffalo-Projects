import { afterEach, describe, expect, it, vi } from "vitest";

import {
  LINKEDIN_HANDOFF_COOKIE,
  LINKEDIN_HANDOFF_COOKIE_PATH,
  linkedinHandoffCookieOptions,
} from "../linkedinHandoff";

describe("LinkedIn handoff cookie", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses a narrow, strict, HTTP-only exchange path", () => {
    const options = linkedinHandoffCookieOptions(120);

    expect(LINKEDIN_HANDOFF_COOKIE).toBe("linkedin_firebase_handoff");
    expect(LINKEDIN_HANDOFF_COOKIE_PATH).toBe("/api/auth/linkedin/complete");
    expect(options).toEqual({
      httpOnly: true,
      maxAge: 120,
      path: "/api/auth/linkedin/complete",
      sameSite: "strict",
      secure: false,
    });
  });

  it("requires secure transport in production and preserves the expiry", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(linkedinHandoffCookieOptions(60)).toMatchObject({
      httpOnly: true,
      maxAge: 60,
      sameSite: "strict",
      secure: true,
    });
  });
});
