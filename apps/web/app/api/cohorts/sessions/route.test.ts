import { describe, expect, it } from "vitest";

import { handlePublicCohortSessions } from "./handler";

describe("GET /api/cohorts/sessions", () => {
  it("returns an empty public feed when no session is published", async () => {
    const response = await handlePublicCohortSessions(async () => []);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
  });

  it("reports publication failures without claiming the feed is empty", async () => {
    const response = await handlePublicCohortSessions(async () => {
      throw new Error("publication unavailable");
    });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "Sessions are unavailable",
    });
  });
});
