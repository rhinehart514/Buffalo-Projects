import { describe, expect, it } from "vitest";

import { GET, POST } from "./route";

describe("/api/admin/events", () => {
  it("requires an admin to list events", async () => {
    const response = await GET(
      new Request("https://buffaloprojects.com/api/admin/events"),
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("requires an admin before parsing a write", async () => {
    const response = await POST(
      new Request("https://buffaloprojects.com/api/admin/events", {
        method: "POST",
        body: "{",
      }),
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });
});
