import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /embed/client.js", () => {
  it("serves the credential-free embed loader as immutable JavaScript", async () => {
    const response = GET();
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/javascript; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=3600, immutable",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(body).toContain("customElements");
    expect(body).not.toMatch(/api[_-]?key|bearer|authorization/i);
  });
});
