import { describe, expect, it } from "vitest";

import { POST } from "../route";

// Org discovery is deferred for the public-now launch (see WORK-SPEC.md §4.4).
describe("POST /api/discover/search (deferred)", () => {
  it("returns a paused response while discovery is deferred", async () => {
    const res = POST();
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.error).toBe("Discovery is paused.");
    expect(data.builders).toEqual([]);
  });
});
