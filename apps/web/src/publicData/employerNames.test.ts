import { describe, expect, it } from "vitest";

import jobs from "@/test/snapshots/jobs-snapshot.json";

import { employerNameKey } from "./employerNames";

describe("employerNameKey", () => {
  it.each([
    ["Calspan LLC", "Calspan"],
    ["RPCI ONCOLOGY, PC", "RPCI Oncology"],
    ["HURWITZ FINE P.C.", "Hurwitz Fine"],
    ["Prestolite Electric Incorporated", "Prestolite Electric"],
    ["Lowe's", "Lowes"],
    ["M&T Bank", "M and T Bank"],
    ["Aspire of WNY", "ASPIRE OF WESTERN NEW YORK, INC."],
    ["Érie Community College", "Erie Community College"],
  ])("reads %s and %s as one employer", (left, right) => {
    expect(employerNameKey(left)).toBe(employerNameKey(right));
  });

  it("keeps a legal word that is part of the name", () => {
    expect(employerNameKey("The Company Store")).not.toBe(
      employerNameKey("The Store"),
    );
  });

  it("gives every employer in the sample its own key", () => {
    const names = new Set(
      jobs.jobs.flatMap(({ employer }) => (employer ? [employer] : [])),
    );
    const byKey = Map.groupBy(names, employerNameKey);
    expect(
      [...byKey.values()].filter((spellings) => spellings.length > 1),
    ).toEqual([]);
  });
});
