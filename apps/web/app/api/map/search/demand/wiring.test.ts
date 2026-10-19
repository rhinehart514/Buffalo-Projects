// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

import { LOCAL_ONLY_JEV } from "@/map/publicSearchJev";

const beacon = (body: string) =>
  new Request("https://buffaloprojects.com/api/map/search/demand", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "203.0.113.7",
    },
    body,
  });

describe("POST /api/map/search/demand (production wiring)", () => {
  beforeEach(() => {
    // The shared limiter the test env names is unreachable; fail fast so the
    // route falls back to its local budgets, as it would in an outage.
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("unavailable", { status: 503 })),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("answers 204 with no body whatever it is sent, so the page never waits on measurement", async () => {
    for (const body of [
      JSON.stringify({ query: "welding jobs", layers: ["job"] }),
      JSON.stringify({ query: "x" }),
      "not json",
    ]) {
      const response = await POST(beacon(body));
      expect(response.status).toBe(204);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.text()).toBe("");
    }
  });

  it("still answers 204 once a connection runs past the demand bucket and the API limiter", async () => {
    // .env.test allows 100 API requests a minute; the demand bucket allows 60
    // an hour. Request 61 stops recording; request 101 stops at the API gate.
    for (let index = 0; index < 101; index += 1) {
      const request = new Request(
        "https://buffaloprojects.com/api/map/search/demand",
        {
          method: "POST",
          headers: { "x-forwarded-for": "198.51.100.9" },
          body: JSON.stringify({ query: `nurse jobs ${index}` }),
        },
      );
      expect((await POST(request)).status).toBe(204);
    }
  });

  it("reads typed searches with an interpreter that never runs Jev or spends budget", async () => {
    expect(LOCAL_ONLY_JEV.run).toBeNull();
    await expect(LOCAL_ONLY_JEV.spendBudget()).resolves.toBe(false);
  });
});
