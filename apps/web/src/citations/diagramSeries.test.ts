import { describe, expect, it } from "vitest";

import {
  jobUnits,
  outlookHeadline,
  thousands,
  wageLadder,
} from "./diagramSeries";

const projection = (base: number, projected: number) => ({
  base,
  projected,
  changePercent: ((projected - base) / base) * 100,
  annualOpenings: 100,
});

const occupation = (
  title: string,
  entryWage: number | null,
  medianWage: number | null,
  experiencedWage: number | null,
) => ({
  title,
  employment: 100,
  entryWage,
  medianWage,
  experiencedWage,
  projection: null,
});

describe("jobUnits", () => {
  it("draws the jobs kept and the jobs added at one scale", () => {
    expect(
      jobUnits({ employment: 15000, projection: projection(15330, 18700) }),
    ).toEqual({ unit: 100, steady: 153, change: 34, direction: "grow" });
  });

  it("draws a projected loss as squares that go away", () => {
    expect(
      jobUnits({ employment: 900, projection: projection(1000, 800) }),
    ).toEqual({ unit: 5, steady: 160, change: 40, direction: "fall" });
  });

  it("falls back to today's jobs, and to nothing without a count", () => {
    expect(jobUnits({ employment: 40, projection: null })).toEqual({
      unit: 1,
      steady: 40,
      change: 0,
      direction: "steady",
    });
    expect(jobUnits({ employment: null, projection: null })).toBeNull();
  });
});

describe("wageLadder", () => {
  const occupations = {
    "29-1141": occupation("Registered Nurses", 70000, 90000, 110000),
    "29-1215": occupation("Family Medicine Physicians", 120000, 210000, 284000),
    "29-2052": occupation("Pharmacy Technicians", 33500, 40000, 48000),
    "29-9099": occupation("Unreported", null, null, null),
    "15-1252": occupation("Software Developers", 80000, 110000, 140000),
  };

  it("orders one group by median wage on a rounded scale", () => {
    const ladder = wageLadder(occupations, "29-1141");
    expect(ladder?.group).toBe("healthcare practitioner");
    expect(ladder?.strokes.map((stroke) => stroke.socCode)).toEqual([
      "29-2052",
      "29-1141",
      "29-1215",
    ]);
    expect([ladder?.low, ladder?.high]).toEqual([30000, 290000]);
  });

  it("draws nothing when the occupation cannot be placed", () => {
    expect(wageLadder(occupations, "29-9099")).toBeNull();
    expect(wageLadder(occupations, "15-1252")).toBeNull();
  });
});

describe("outlookHeadline", () => {
  it("states the direction the state projects", () => {
    expect(
      outlookHeadline(
        { employment: 1, projection: projection(100, 122) },
        2032,
      ),
    ).toBe("Up 22% by 2032");
    expect(
      outlookHeadline({ employment: 1, projection: projection(100, 90) }, 2032),
    ).toBe("Down 10% by 2032");
    expect(
      outlookHeadline(
        { employment: 1, projection: projection(1000, 1002) },
        2032,
      ),
    ).toBe("Holding steady through 2032");
  });

  it("gives today's count when there is no projection", () => {
    expect(outlookHeadline({ employment: 15330, projection: null }, 2032)).toBe(
      "15,330 jobs",
    );
    expect(
      outlookHeadline({ employment: null, projection: null }, 2032),
    ).toBeNull();
  });
});

describe("thousands", () => {
  it("rounds to the nearest thousand dollars", () => {
    expect(thousands(129600)).toBe("$130k");
  });
});
