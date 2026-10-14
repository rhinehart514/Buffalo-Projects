import { describe, expect, it, vi } from "vitest";

import { createOfferingGoHandler } from "./handler";

const params = {
  params: Promise.resolve({ idOrSlug: "acme", offeringId: "office-hours" }),
};

function handler(limited: Response | null = null) {
  const follow = vi.fn(async () => "https://example.com/apply");
  const limit = vi.fn(async () => limited);
  return { GET: createOfferingGoHandler({ limit, follow }), follow, limit };
}

describe("GET offering go redirect", () => {
  it("counts the click and redirects within the per-IP budget", async () => {
    const { GET, follow } = handler();

    const response = await GET(new Request("https://x.test/go"), params);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://example.com/apply");
    expect(follow).toHaveBeenCalledWith("acme", "office-hours");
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
