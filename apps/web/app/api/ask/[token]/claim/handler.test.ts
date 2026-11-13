// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createReplyClaimHandler } from "./handler";

const allow = () => Promise.resolve({ allowed: true as const, response: null });

function handler(signedIn = true) {
  return createReplyClaimHandler({
    authenticate: () =>
      Promise.resolve(
        signedIn
          ? {
              uid: "u1",
              email: "jane@acme.org",
              emailVerified: true,
              isAdmin: false,
            }
          : null,
      ),
    // SAFETY: the handler reads only `allowed` and `response`.
    rateLimit: allow as never,
    openLink: () => Promise.resolve(null),
    findOrganization: () => Promise.reject(new Error("unused")),
    store: {
      createPending: () => Promise.reject(new Error("unused")),
      review: () => Promise.reject(new Error("unused")),
    },
    now: () => new Date("2026-11-13T15:00:00.000Z"),
  });
}

const post = () =>
  new Request("https://bp.test/api/ask/t/claim", { method: "POST" });

describe("POST /api/ask/:token/claim", () => {
  it("asks a signed-out person to sign in", async () => {
    const response = await handler(false)(post(), "t");
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Sign in to put your name on it.",
    });
  });

  it("says plainly when the link has closed", async () => {
    const response = await handler()(post(), "t");
    expect(response.status).toBe(410);
    expect((await response.json()).error).toMatch(/closed/u);
  });
});
