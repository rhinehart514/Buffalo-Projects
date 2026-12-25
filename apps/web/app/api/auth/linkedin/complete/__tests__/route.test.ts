import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";

import { handoffCookie } from "../../../handoff";
import { POST } from "../route";

const LINKEDIN_HANDOFF_COOKIE = handoffCookie("linkedin");

function request(cookie?: string) {
  return new NextRequest("http://localhost/api/auth/linkedin/complete", {
    method: "POST",
    ...(cookie
      ? { headers: { cookie: `${LINKEDIN_HANDOFF_COOKIE}=${cookie}` } }
      : {}),
  });
}

describe("POST /api/auth/linkedin/complete", () => {
  it("fails closed when the HTTP-only handoff is absent", async () => {
    const response = POST(request());

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: "LinkedIn sign-in handoff is missing or expired",
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("returns and clears the handoff without caching it", async () => {
    const response = POST(request("firebase-custom-token"));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      customToken: "firebase-custom-token",
    });
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toContain(
      `${LINKEDIN_HANDOFF_COOKIE}=`,
    );
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });
});
