import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /.well-known/oauth-protected-resource/network-mcp", () => {
  it("fails closed until an OAuth issuer is configured", async () => {
    const response = GET(
      new Request(
        "https://buffaloprojects.com/.well-known/oauth-protected-resource/network-mcp",
      ),
    );
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ error: "oauth_unavailable" });
    expect(body.resource).toBe("https://buffaloprojects.com/network-mcp");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
