import { describe, expect, it, vi } from "vitest";

import { enforceShippedWeeklyCap } from "./dependencies";
import {
  handleFeedbackPost,
  handleShippedGet,
  handleShippedPost,
  type ShipIdentity,
  type ShippedDependencies,
} from "./handler";

import type { Feedback, Ship } from "@/shipped/shipLog";

const SITE = "https://buffaloprojects.com";

interface PostBody {
  shipId?: string;
  text?: string;
  what?: string;
  link?: string;
  name?: string;
  website?: string;
  hidden?: boolean;
  onProfile?: boolean;
}

function request(body: PostBody, origin = SITE, path = "/api/shipped") {
  return new Request(`${SITE}${path}`, {
    method: "POST",
    headers: { origin },
    body: JSON.stringify(body),
  });
}

const OWNER = { uid: "uid-1", handle: "ada", name: "Ada Lovelace" };

function fakes(
  limited: Response | null = null,
  identity: ShipIdentity = { status: "builder", owner: OWNER },
) {
  const saved: Ship = {
    id: "ship-1",
    what: "a class review site",
    ask: null,
    name: null,
    link: null,
    author: null,
    week: "2026-10-13",
    createdAt: "2026-10-13T22:00:00.000Z",
    feedback: [],
  };
  const reply: Feedback = {
    id: "reply-1",
    shipId: "ship-1",
    text: "the search is great",
    name: null,
    createdAt: "2026-10-13T22:10:00.000Z",
  };
  const addShip = vi.fn(async () => saved);
  const identify = vi.fn(async () => identity);
  const addFeedback = vi.fn(
    async (submission: { shipId: string }): Promise<Feedback | null> =>
      submission.shipId === "ship-1" ? reply : null,
  );
  const enforceWeeklyCap = vi.fn(
    async (_kind: "ship" | "feedback"): Promise<Response | null> => null,
  );
  const deps: ShippedDependencies = {
    allowedOrigins: new Set([SITE]),
    enforceRateLimit: async () => limited,
    enforceWeeklyCap,
    listShips: async () => [saved],
    identify,
    addShip,
    addFeedback,
    reportError: vi.fn(),
  };
  return { deps, addShip, addFeedback, enforceWeeklyCap, identify };
}

describe("The ship log weekly cap", () => {
  it("refuses ships and replies once the week's cap is spent", async () => {
    const { deps, addShip, addFeedback, enforceWeeklyCap } = fakes();
    enforceWeeklyCap.mockResolvedValue(
      Response.json({ error: "full" }, { status: 429 }),
    );

    const ship = await handleShippedPost(request({ what: "a thing" }), deps);
    const reply = await handleFeedbackPost(
      request(
        { shipId: "ship-1", text: "nice" },
        SITE,
        "/api/shipped/feedback",
      ),
      deps,
    );

    expect(ship.status).toBe(429);
    expect(reply.status).toBe(429);
    expect(enforceWeeklyCap.mock.calls).toEqual([["ship"], ["feedback"]]);
    expect(addShip).not.toHaveBeenCalled();
    expect(addFeedback).not.toHaveBeenCalled();
  });

  it("does not spend the cap on honeypot posts", async () => {
    const { deps, enforceWeeklyCap } = fakes();
    await handleShippedPost(
      request({ what: "a thing", website: "https://spam.example" }),
      deps,
    );
    expect(enforceWeeklyCap).not.toHaveBeenCalled();
  });

  it("meters ships and replies under separate global keys", async () => {
    const check = vi.fn(async () =>
      Response.json(
        { error: "Too many requests" },
        { status: 429, headers: { "Retry-After": "120" } },
      ),
    );
    const ship = await enforceShippedWeeklyCap("ship", check);
    await enforceShippedWeeklyCap("feedback", check);

    expect(check.mock.calls).toEqual([
      ["api.shipped-global-week", "global"],
      ["api.shipped-feedback-global-week", "global"],
    ]);
    expect(ship?.status).toBe(429);
    expect(ship?.headers.get("Retry-After")).toBe("120");
    await expect(ship?.json()).resolves.toMatchObject({
      error: expect.stringContaining("full for this week"),
    });
  });
});

describe("The ship log API", () => {
  it("posts a ship and returns it", async () => {
    const { deps, addShip } = fakes();
    const response = await handleShippedPost(
      request({ what: "  a class   review site " }),
      deps,
    );
    expect(response.status).toBe(201);
    expect(addShip).toHaveBeenCalledWith(
      expect.objectContaining({ what: "a class review site" }),
      null,
    );
    expect(await response.json()).toMatchObject({ ship: { id: "ship-1" } });
  });

  it("posts anonymously without reading who is asking", async () => {
    const { deps, addShip, identify } = fakes();
    await handleShippedPost(request({ what: "a thing", name: "Ada" }), deps);
    expect(identify).not.toHaveBeenCalled();
    expect(addShip).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Ada", onProfile: false }),
      null,
    );
  });

  it("puts a ship on a public profile only for its verified owner", async () => {
    const { deps, addShip } = fakes();
    const response = await handleShippedPost(
      request({ what: "a thing", name: "Someone Else", onProfile: true }),
      deps,
    );
    expect(response.status).toBe(201);
    expect(addShip).toHaveBeenCalledWith(
      expect.objectContaining({ what: "a thing" }),
      OWNER,
    );
  });

  it("asks a signed-out shipper to sign in before a profile ship", async () => {
    const { deps, addShip } = fakes(null, { status: "signed-out" });
    const response = await handleShippedPost(
      request({ what: "a thing", onProfile: true }),
      deps,
    );
    expect(response.status).toBe(401);
    expect(addShip).not.toHaveBeenCalled();
  });

  it("refuses a profile ship when the profile is not public", async () => {
    const { deps, addShip } = fakes(null, { status: "not-public" });
    const response = await handleShippedPost(
      request({ what: "a thing", onProfile: true }),
      deps,
    );
    expect(response.status).toBe(409);
    expect(addShip).not.toHaveBeenCalled();
  });

  it("rejects cross-origin posts before writing", async () => {
    const { deps, addShip } = fakes();
    const response = await handleShippedPost(
      request({ what: "spam" }, "https://evil.example"),
      deps,
    );
    expect(response.status).toBe(403);
    expect(addShip).not.toHaveBeenCalled();
  });

  it("rejects links that are not web addresses and unknown fields", async () => {
    const { deps, addShip } = fakes();
    for (const body of [
      { what: "a thing", link: "javascript:alert(1)" },
      { what: "a thing", hidden: false },
      { what: "" },
    ]) {
      expect((await handleShippedPost(request(body), deps)).status).toBe(400);
    }
    expect(addShip).not.toHaveBeenCalled();
  });

  it("answers bots like people and stores nothing", async () => {
    const { deps, addShip } = fakes();
    const response = await handleShippedPost(
      request({ what: "a thing", website: "https://spam.example" }),
      deps,
    );
    expect(response.status).toBe(201);
    expect(addShip).not.toHaveBeenCalled();
  });

  it("stops at the rate limit", async () => {
    const { deps, addShip } = fakes(new Response(null, { status: 429 }));
    const response = await handleShippedPost(
      request({ what: "a thing" }),
      deps,
    );
    expect(response.status).toBe(429);
    expect(addShip).not.toHaveBeenCalled();
  });

  it("serves the log with a short edge cache", async () => {
    const { deps } = fakes();
    const response = await handleShippedGet(deps);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=5");
    expect(await response.json()).toMatchObject({ ships: [{ id: "ship-1" }] });
  });

  it("saves feedback on a ship", async () => {
    const { deps, addFeedback } = fakes();
    const response = await handleFeedbackPost(
      request(
        { shipId: "ship-1", text: "the search is great" },
        SITE,
        "/api/shipped/feedback",
      ),
      deps,
    );
    expect(response.status).toBe(201);
    expect(addFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        shipId: "ship-1",
        text: "the search is great",
      }),
    );
    expect(await response.json()).toMatchObject({
      feedback: { id: "reply-1" },
    });
  });

  it("refuses feedback on a ship that isn't there", async () => {
    const { deps } = fakes();
    const response = await handleFeedbackPost(
      request({ shipId: "gone", text: "hello" }, SITE, "/api/shipped/feedback"),
      deps,
    );
    expect(response.status).toBe(404);
  });

  it("refuses cross-origin and empty feedback before writing", async () => {
    const { deps, addFeedback } = fakes();
    const path = "/api/shipped/feedback";
    expect(
      (
        await handleFeedbackPost(
          request(
            { shipId: "ship-1", text: "hi there" },
            "https://evil.example",
            path,
          ),
          deps,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await handleFeedbackPost(
          request({ shipId: "ship-1", text: "" }, SITE, path),
          deps,
        )
      ).status,
    ).toBe(400);
    expect(addFeedback).not.toHaveBeenCalled();
  });
});
