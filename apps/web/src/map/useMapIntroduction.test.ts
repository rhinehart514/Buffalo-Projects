import { describe, expect, it } from "vitest";

import { releaseIntroductionIsPromoted } from "./useMapIntroduction";

const now = new Date("2026-09-07T12:00:00.000Z");

describe("release introduction promotion", () => {
  it("requires an explicit valid UTC deadline", () => {
    for (const deadline of [
      undefined,
      "",
      "invalid",
      "2026-10-01",
      "2026-10-01T00:00:00",
    ]) {
      expect(releaseIntroductionIsPromoted(deadline, now)).toBe(false);
    }
  });

  it("ends at the deadline while permitting a future promotion", () => {
    expect(releaseIntroductionIsPromoted("2026-09-07T12:00:00.000Z", now)).toBe(
      false,
    );
    expect(releaseIntroductionIsPromoted("2026-09-07T11:59:59Z", now)).toBe(
      false,
    );
    expect(releaseIntroductionIsPromoted("2026-10-01T00:00:00.000Z", now)).toBe(
      true,
    );
  });
});
