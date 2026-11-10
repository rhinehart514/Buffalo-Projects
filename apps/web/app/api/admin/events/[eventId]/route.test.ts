import { describe, expect, it } from "vitest";

import { DELETE } from "./route";

describe("DELETE /api/admin/events/[eventId]", () => {
  it("requires an admin before deleting an event", async () => {
    const response = await DELETE(
      new Request("https://buffaloprojects.com/api/admin/events/pitch-night", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ eventId: "pitch-night" }) },
    );

    expect(response.status).toBe(401);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    await expect(response.json()).resolves.toEqual({ error: "Unauthorized" });
  });
});
