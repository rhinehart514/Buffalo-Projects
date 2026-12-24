import { describe, expect, it } from "vitest";

import {
  answersOfCompanyLines,
  bringHref,
  companyLinesOf,
  factsWord,
  headingOf,
  readFacts,
} from "./routeLink";

describe("the bring link's heading and answers", () => {
  it("reads back what it wrote, and drops what it doesn't know", () => {
    const answers = readFacts(
      "place:buffalo-city;sector:software;team:up-to-5;raised:none;mwbe:no;color:blue;place:mars",
    );
    expect(answers).toEqual({
      place: "buffalo-city",
      sector: "software",
      team: "up-to-5",
      raised: "none",
      mwbeCertified: false,
    });
    expect(readFacts(factsWord(answers))).toEqual(answers);
  });

  it("takes only the four headings", () => {
    expect(headingOf("money")).toBe("money");
    expect(headingOf("customers")).toBeNull();
  });

  it("carries the heading and answers so the route survives sign-in", () => {
    expect(bringHref(["you/app"], "money", { place: "erie" })).toBe(
      "/projects?bring=you%2Fapp&heading=money&facts=place%3Aerie",
    );
    expect(bringHref(["you/app"], null, {})).toBe("/projects?bring=you%2Fapp");
  });

  it("saves only answers with an exact form as company facts", () => {
    expect(
      companyLinesOf({
        place: "erie",
        sector: "software",
        team: "up-to-5",
        raised: "none",
        mwbeCertified: true,
      }),
    ).toEqual([
      "place: erie",
      "sector: software",
      "raised: 0",
      "certifications: mwbe",
    ]);
    expect(companyLinesOf({ raised: "under-2m" })).toEqual([]);
    expect(companyLinesOf({ age: "under-6m" })).toEqual([]);
  });

  it("brings back every saved answer it could keep, 'not operating yet' included", () => {
    const answers = {
      place: "buffalo-city",
      sector: "software",
      age: "not-started",
      raised: "none",
      mwbeCertified: false,
    } as const;
    expect(
      answersOfCompanyLines(companyLinesOf(answers), "2026-12-24"),
    ).toEqual(answers);
    // A later line wins, and a line that isn't a fact is passed over.
    expect(
      answersOfCompanyLines(
        ["place: erie", "we moved", "place: buffalo-city"],
        "2026-12-24",
      ),
    ).toEqual({ place: "buffalo-city" });
  });
});
