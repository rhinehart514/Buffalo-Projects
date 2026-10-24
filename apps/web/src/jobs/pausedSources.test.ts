import { describe, expect, it } from "vitest";

import { isFromPausedSource, PAUSED_SOURCES } from "./pausedSources";

describe("paused sources", () => {
  it("matches postings by source, not employer", () => {
    expect(isFromPausedSource({ sourceId: PAUSED_SOURCES[0]!.sourceId })).toBe(
      true,
    );
    expect(
      isFromPausedSource({
        sourceId:
          "new-york-state-civil-service-employers-region-5-statejobs-ny-gov-employees-vacancytable-cfm",
      }),
    ).toBe(false);
  });
});
