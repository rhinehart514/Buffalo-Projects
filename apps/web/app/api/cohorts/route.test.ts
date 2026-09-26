import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/cohorts", () => {
  it("returns only public Cohort summaries from an empty repository", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, data: [] });
  });
});
