import { describe, expect, it, vi } from "vitest";

import { createOfferingGoHandler } from "./handler";

import { isCountableClick } from "@/adapters/outboundClicks";

const params = {
  params: Promise.resolve({ idOrSlug: "acme", offeringId: "office-hours" }),
};

function handler(limited: Response | null = null) {
  const follow = vi.fn(async () => "https://example.com/apply");
  const limit = vi.fn(async () => limited);
  return {
    GET: createOfferingGoHandler({
      limit,
      follow,
      isPerson: isCountableClick,
    }),
    follow,
    limit,
  };
}

describe("GET offering go redirect", () => {
  it("counts a person’s click and redirects within the per-IP budget", async () => {
    const { GET, follow } = handler();

    const response = await GET(
      new Request("https://x.test/go", {
        headers: {
          "sec-fetch-mode": "navigate",
          "sec-fetch-site": "same-origin",
          "user-agent": "Google",
        },
      }),
      params,
    );

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://example.com/apply");
    expect(follow).toHaveBeenCalledWith("acme", "office-hours", true);
  });

  it("sends a crawler or an agent on without counting it", async () => {
    const { GET, follow } = handler();

    const response = await GET(new Request("https://x.test/go"), params);

    expect(response.status).toBe(303);
    expect(follow).toHaveBeenCalledWith("acme", "office-hours", false);
  });

  it("refuses without counting once the IP is over its click budget", async () => {
    const { GET, follow } = handler(
      Response.json(
        { code: "RATE_LIMITED" },
        { status: 429, headers: { "Retry-After": "900" } },
      ),
    );

    const response = await GET(new Request("https://x.test/go"), params);

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("900");
    expect(follow).not.toHaveBeenCalled();
  });
});
