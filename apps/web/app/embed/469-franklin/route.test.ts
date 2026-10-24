import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /embed/469-franklin", () => {
  it("sets its own CSP so only Buffalo Projects can frame the model", async () => {
    const response = GET();
    const csp = response.headers.get("Content-Security-Policy") ?? "";

    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).not.toContain("unsafe-inline");
    expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(await response.text()).not.toMatch(/<script(?![^>]*\bsrc=)/u);
  });
});
