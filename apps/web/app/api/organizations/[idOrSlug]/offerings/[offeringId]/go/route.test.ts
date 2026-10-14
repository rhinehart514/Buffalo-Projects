// oxlint-disable anti-slop/no-module-mocking -- isolate the click-count transaction and limiter.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { follow, enforce } = vi.hoisted(() => ({
  follow: vi.fn(),
  enforce: vi.fn(),
}));

vi.mock("@/organizations/offerings", () => ({
  createOrganizationOfferings: () => ({ follow }),
}));
vi.mock("@/lib/rateLimit", () => ({
  enforce,
  ipIdentifier: () => "ip:203.0.113.9",
}));

import { GET } from "./route";

const params = {
  params: Promise.resolve({ idOrSlug: "acme", offeringId: "office-hours" }),
};

describe("GET offering go redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforce.mockResolvedValue(null);
    follow.mockResolvedValue("https://example.com/apply");
  });

  it("counts the click and redirects within the per-IP budget", async () => {
    const response = await GET(new Request("https://x.test/go"), params);

    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://example.com/apply");
    expect(enforce).toHaveBeenCalledWith(
      "api.offering-click",
      "ip:203.0.113.9",
    );
  });

  it("refuses without counting once the IP is over its click budget", async () => {
    enforce.mockResolvedValueOnce(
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
