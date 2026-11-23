import { describe, expect, it } from "vitest";

import {
  searchBuildersInputSchema,
  storedSavedSearchFiltersSchema,
} from "./discoverySearchContract";

describe("discovery project stages", () => {
  it("accepts the Grid's public stages", () => {
    expect(
      searchBuildersInputSchema.parse({ projectStage: ["idea", "live"] })
        .projectStage,
    ).toEqual(["idea", "live"]);
  });

  it("rejects retired and owner-only stages in a new search", () => {
    expect(() =>
      searchBuildersInputSchema.parse({ projectStage: ["launched"] }),
    ).toThrow();
    expect(() =>
      searchBuildersInputSchema.parse({ projectStage: ["paid"] }),
    ).toThrow();
  });

  it("reads a saved search's retired stages as live", () => {
    expect(
      storedSavedSearchFiltersSchema.parse({
        query: "shipped",
        projectStage: ["launched", "scaling"],
      }),
    ).toEqual({ query: "shipped", projectStage: ["live", "live"] });
  });
});
