import { describe, expect, it } from "vitest";

import { EventSearchCriteriaSchema } from "./searchContract";

describe("event search criteria", () => {
  it("accepts a window of up to 28 days with optional filters", () => {
    const parsed = EventSearchCriteriaSchema.parse({
      topic: "tech",
      from: "2026-11-10",
      to: "2026-12-07",
      admission: "free",
      limit: 3,
    });
    expect(parsed.limit).toBe(3);
  });

  it("rejects longer or backwards windows, unknown filters and out-of-range counts", () => {
    expect(
      EventSearchCriteriaSchema.safeParse({
        topic: "all",
        from: "2026-11-10",
        to: "2026-12-08",
      }).success,
    ).toBe(false);
    expect(
      EventSearchCriteriaSchema.safeParse({
        topic: "all",
        from: "2026-11-12",
        to: "2026-11-10",
      }).success,
    ).toBe(false);
    expect(
      EventSearchCriteriaSchema.safeParse({
        topic: "all",
        from: "2026-11-10",
        to: "2026-11-11",
        near: "Elmwood",
      }).success,
    ).toBe(false);
    expect(
      EventSearchCriteriaSchema.safeParse({
        topic: "all",
        from: "2026-11-10",
        to: "2026-11-11",
        limit: 11,
      }).success,
    ).toBe(false);
  });
});
