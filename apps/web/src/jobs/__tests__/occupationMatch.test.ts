import "@/jobs/collectors/testRobots";

import { describe, expect, it } from "vitest";

import {
  MAX_OCCUPATION_CANDIDATES,
  MIN_MATCH_SCORE,
  proposeOccupations,
  titleQueries,
  titleWords,
} from "../occupationMatch";
import {
  isTechOccupation,
  majorGroup,
  ONET_ATTRIBUTION,
  socCode,
} from "../occupations";
import onet from "../onetOccupations.json";

function codes(title: string, canonicalTitle: string | null = null) {
  return proposeOccupations(title, canonicalTitle).map((c) => c.code);
}

describe("vendored O*NET occupations", () => {
  it("carries every O*NET-SOC 2019 occupation with its license and credit", () => {
    expect(onet.occupations).toHaveLength(1016);
    expect(onet.license).toBe("https://creativecommons.org/licenses/by/4.0/");
    expect(onet.attribution).toBe(ONET_ATTRIBUTION);
    expect(ONET_ATTRIBUTION).toContain("O*NET 31.0 Database");
    expect(ONET_ATTRIBUTION).toContain("CC BY 4.0");
    expect(onet.occupations.find((o) => o.code === "15-1252.00")).toMatchObject(
      { title: "Software Developers" },
    );
  });
});

describe("title words", () => {
  it("drops levels, schedules, stop words, and bare numbers, and singularizes", () => {
    expect(titleWords("Sr. Lathe Machinists II - 2nd Shift #276")).toEqual([
      "lathe",
      "machinist",
    ]);
    expect(titleWords("Identity & Access Management")).toEqual([
      "identity",
      "access",
      "management",
    ]);
    expect(titleWords("Business Analysis")).toEqual(["business", "analysi"]);
  });

  it("matches the whole title without asides, then each segment", () => {
    expect(titleQueries("Nurse Anesthetist (Part Time)")).toEqual([
      "Nurse Anesthetist  ",
    ]);
    expect(
      titleQueries("Academic Scholar - Renal Pathologist, Department of X"),
    ).toEqual([
      "Academic Scholar - Renal Pathologist, Department of X",
      "Academic Scholar",
      "Renal Pathologist",
      "Department of X",
    ]);
    expect(titleQueries("Accountant-Intermediate")).toEqual([
      "Accountant-Intermediate",
    ]);
  });
});

describe("proposing occupations from a title", () => {
  it("puts an exact O*NET title first", () => {
    expect(codes("Nurse Anesthetist (Part Time)")[0]).toBe("29-1151.00");
    expect(codes("Lathe Machinist I - 2nd Shift")[0]).toBe("51-4041.00");
    expect(codes("Teller")).toContain("43-3071.00");
  });

  it("finds the occupation in a segment without letting a stray segment win", () => {
    expect(
      codes(
        "Data Scientist – Technology and Enterprise Operations First Line Risk",
      )[0],
    ).toBe("15-2051.00");
    // "Tech 360" alone matches "OR Tech" exactly; it carries little of the title.
    expect(codes("Lead Software Engineer - Tech 360")[0]).toBe("15-1252.00");
    expect(codes("Staff Engineer, Application Security")[0]).toBe("15-1299.05");
  });

  it("ranks the discipline over the rank for faculty titles", () => {
    expect(codes("Assistant Professor, Economics (Tenure-track)")[0]).toBe(
      "25-1063.00",
    );
  });

  it("uses the canonical title as another query", () => {
    const withCanonical = proposeOccupations(
      "RN",
      "registered nurse medical surgical",
    );
    expect(withCanonical.map((c) => c.code)).toContain("29-1141.00");
  });

  it("is deterministic, bounded, and ordered by score then code", () => {
    const first = proposeOccupations("Lecturer 10 Months (Pool Posting)");
    expect(proposeOccupations("Lecturer 10 Months (Pool Posting)")).toEqual(
      first,
    );
    expect(first).toHaveLength(MAX_OCCUPATION_CANDIDATES);
    for (const [index, candidate] of first.entries()) {
      expect(candidate.score).toBeGreaterThanOrEqual(MIN_MATCH_SCORE);
      const next = first[index + 1];
      if (next) {
        expect(
          candidate.score > next.score ||
            (candidate.score === next.score && candidate.code < next.code),
        ).toBe(true);
      }
    }
    expect(first[0]).toMatchObject({
      matchedTitle: "Lecturer",
      summary: expect.any(String),
    });
  });

  it("proposes nothing for a title O*NET has no words for", () => {
    expect(proposeOccupations("Zzyzx Qwerty")).toEqual([]);
    expect(proposeOccupations("Part Time II")).toEqual([]);
  });
});

describe("occupation codes", () => {
  it("reads the SOC code and major group from an O*NET-SOC code", () => {
    expect(socCode("15-1299.08")).toBe("15-1299");
    expect(majorGroup("15-1299.08")).toBe("15");
  });

  it("counts computer occupations and the listed tech-enabled ones as tech", () => {
    for (const code of [
      "15-1252.00",
      "15-1211.01",
      "15-1299.09",
      "11-3021.00",
      "15-2051.01",
      "17-2061.00",
      "43-9011.00",
      "49-2011.00",
    ]) {
      expect(isTechOccupation(code), code).toBe(true);
    }
    for (const code of [
      "27-1024.00",
      "25-1021.00",
      "15-2041.00",
      "17-2072.00",
      "29-1141.00",
    ]) {
      expect(isTechOccupation(code), code).toBe(false);
    }
  });
});
