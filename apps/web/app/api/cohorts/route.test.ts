import { describe, expect, it } from "vitest";

import { handlePublicCohorts } from "./handler";

describe("GET /api/cohorts", () => {
  it("returns only public Cohort summaries from an empty repository", async () => {
    const response = await handlePublicCohorts(async () => []);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, data: [] });
  });

  it("reports repository failures without claiming the feed is empty", async () => {
    const response = await handlePublicCohorts(async () => {
      throw new Error("repository unavailable");
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Cohorts are unavailable" });
  });
});
