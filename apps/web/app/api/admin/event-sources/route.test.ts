import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/admin/event-sources", () => {
  it("requires an admin before reading pending sources", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/admin/event-sources"),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });
});
