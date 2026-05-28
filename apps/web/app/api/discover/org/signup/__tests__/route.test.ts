import { describe, expect, it } from "vitest";

import { POST } from "../route";

// Org discovery is deferred for the public-now launch (see WORK-SPEC.md §4.4).
describe("POST /api/discover/org/signup (deferred)", () => {
  it("returns a paused response while org discovery is deferred", async () => {
    const res = POST();
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.error).toBe("Org access is paused.");
  });
});
