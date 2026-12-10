import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /install.webmanifest", () => {
  it("serves the private workspace manifest with cache metadata", async () => {
    const response = GET();
    const manifest = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/manifest+json",
    );
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(manifest).toMatchObject({
      name: "Your projects — Buffalo Projects",
      short_name: "Buffalo Projects",
      start_url: "/projects",
      display: "standalone",
    });
    expect(manifest.icons).toHaveLength(5);
  });
});
