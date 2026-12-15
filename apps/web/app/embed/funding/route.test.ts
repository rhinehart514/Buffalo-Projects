import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /embed/funding", () => {
  it("is framable from any site, runs no script and links back with via", async () => {
    const response = GET(
      new Request(
        "https://buffaloprojects.com/embed/funding?rows=3&via=ub-library",
      ),
    );
    const body = await response.text();

    expect(response.status).toBe(200);
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).toContain("frame-ancestors *");
    expect(csp).toContain("script-src 'none'");
    expect(response.headers.get("x-frame-options")).toBeNull();
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(body).not.toContain("<script");
    expect(body).toContain(
      'via <a href="https://buffaloprojects.com/?via=ub-library"',
    );
    expect(body.match(/<li>/gu)?.length).toBeLessThanOrEqual(3);
    expect(body).toMatch(/\/funding\/[a-z0-9-]+\?via=ub-library/u);
  });

  it("credits an unreadable via to embed", async () => {
    const body = await GET(
      new Request(
        "https://buffaloprojects.com/embed/funding?via=Not%20A%20Slug",
      ),
    ).text();
    expect(body).toContain("?via=embed");
  });
});
