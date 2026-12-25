// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSearchMissHandler } from "./handler";

const countSearches = vi.fn(async () => undefined);
const POST = createSearchMissHandler(countSearches);

const miss = { kind: "event", outcome: "none", terms: ["topic-tech"] };
const post = (body: string, address: string) =>
  POST(
    new Request("https://buffaloprojects.com/api/search-miss", {
      method: "POST",
      headers: {
        // What App Hosting passes on for every caller.
        "user-agent": "Google",
        "sec-fetch-mode": "no-cors",
        "x-fah-client-ip": address,
      },
      body,
    }),
  );

describe("POST /api/search-miss", () => {
  beforeEach(() => {
    countSearches.mockClear();
    vi.stubEnv("K_SERVICE", "web");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("counts one finished search made on the site", async () => {
    const response = await post(JSON.stringify(miss), "198.51.100.1");
    expect(response.status).toBe(204);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(countSearches).toHaveBeenCalledWith(expect.any(Request), "site", [
      miss,
    ]);
  });

  it("refuses words, other shapes and what isn't JSON", async () => {
    for (const body of [
      "nurse jobs",
      JSON.stringify({ ...miss, query: "nurse jobs" }),
      JSON.stringify({ ...miss, kind: "builder" }),
    ]) {
      expect((await post(body, "198.51.100.2")).status).toBe(400);
    }
    expect(countSearches).not.toHaveBeenCalled();
  });

  it("counts no crawler", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/search-miss", {
        method: "POST",
        headers: { "user-agent": "Google" },
        body: JSON.stringify(miss),
      }),
    );
    expect(response.status).toBe(204);
    expect(countSearches).not.toHaveBeenCalled();
  });

  it("stops counting one address past its hourly limit, without an error", async () => {
    for (let sent = 0; sent < 61; sent += 1) {
      expect((await post(JSON.stringify(miss), "198.51.100.3")).status).toBe(
        204,
      );
    }
    expect(countSearches).toHaveBeenCalledTimes(60);
  });
});
