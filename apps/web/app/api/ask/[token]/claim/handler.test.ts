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

  it("puts whoever was granted the page on its team and sends them to the page", async () => {
    const joined: Array<{ organizationId: string; name: string; uid: string }> =
      [];
    const response = await granted({
      joinTeam: (input) => {
        joined.push(input);
        return Promise.resolve({ teamId: "team-acme", started: true });
      },
    })(post(), "t");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "granted",
      href: "/organizations/acme",
    });
    expect(joined).toEqual([
      { organizationId: "org:acme", name: "Acme", uid: "u1" },
    ]);
  });

  it("keeps the grant when joining the team fails, and sends them to the page", async () => {
    const response = await granted({
      joinTeam: () => Promise.reject(new Error("store down")),
    })(post(), "t");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "granted",
      href: "/organizations/acme",
    });
  });
});

/** A reply link answered by its own recipient on the org's domain: granted at once. */
function granted(
  overrides: Partial<Parameters<typeof createReplyClaimHandler>[0]>,
) {
  return createReplyClaimHandler({
    authenticate: () =>
      Promise.resolve({
        uid: "u1",
        email: "jane@acme.org",
        emailVerified: true,
        isAdmin: false,
      }),
    // SAFETY: the handler reads only `allowed` and `response`.
    rateLimit: allow as never,
    openLink: () =>
      // SAFETY: the claim reads only these fields of the link.
      Promise.resolve({
        organizationId: "org:acme",
        organizationSlug: "acme",
        siteDomain: "acme.org",
        recipientEmail: "jane@acme.org",
        published: {
          cook: { answer: "still_hiring", at: "2026-11-12T15:00:00.000Z" },
        },
      } as never),
    findOrganization: () =>
      // SAFETY: the claim reads only these fields of the projection.
      Promise.resolve({
        found: true,
        projection: {
          generatedAt: "2026-11-01T00:00:00.000Z",
          organization: {
            id: "org:acme",
            slug: "acme",
            displayName: "Acme",
            stewardship: "unclaimed",
            revision: 3,
          },
        },
      } as never),
    store: {
      createPending: () =>
        // SAFETY: the claim reads only the request's id.
        Promise.resolve({ request: { id: "claim:1" } as never, created: true }),
      // SAFETY: the claim ignores the review's result.
      review: () => Promise.resolve({} as never),
    },
    now: () => new Date("2026-11-13T15:00:00.000Z"),
    ...overrides,
  });
}
