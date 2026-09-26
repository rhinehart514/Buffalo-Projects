import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("GET /api/cohorts/sessions", () => {
  it("returns an empty public feed when no session is published", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [] });
  });
});
