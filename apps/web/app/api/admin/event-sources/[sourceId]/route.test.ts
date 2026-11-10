import { describe, expect, it } from "vitest";

import { POST } from "./route";

describe("POST /api/admin/event-sources/[sourceId]", () => {
  it("requires an admin before reviewing a source", async () => {
    const response = await POST(
      new Request(
        "https://buffaloprojects.com/api/admin/event-sources/source-1",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            decision: "approve",
            reason: "Official source",
          }),
        },
      ),
      { params: Promise.resolve({ sourceId: "source-1" }) },
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });
});
