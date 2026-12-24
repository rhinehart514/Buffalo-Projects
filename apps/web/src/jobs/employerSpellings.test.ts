import { describe, expect, it } from "vitest";

import { employerNameKey } from "@/publicData/employerNames";

import { mergeEmployerSpellings } from "./employerSpellings";

const jobs = (...names: (string | null)[]) =>
  names.map((employer, index) => ({ id: String(index), employer }));

describe("mergeEmployerSpellings", () => {
  it("reads one employer spelled two ways as one, in its most used spelling", () => {
    const merged = mergeEmployerSpellings(
      jobs(
        "Aspire of WNY",
        "Aspire of WNY",
        "Aspire of Western New York",
        "Calspan LLC",
        "Calspan",
        "Calspan",
      ),
    );
    expect(merged.map((job) => job.employer)).toEqual([
      "Aspire of WNY",
      "Aspire of WNY",
      "Aspire of WNY",
      "Calspan",
      "Calspan",
      "Calspan",
    ]);
  });

  it("never merges organizations that only sound alike", () => {
    const names = [
      "Wyoming County",
      "Wyoming County Community Health System",
      "Erie 1 BOCES",
      "Erie 2 BOCES",
      "Catholic Health",
      "Catholic Charities of Buffalo",
      null,
    ];
    expect(
      mergeEmployerSpellings(jobs(...names)).map((job) => job.employer),
    ).toEqual(names);
  });

  it("allows only case, punctuation, & and WNY to differ", () => {
    expect(employerNameKey("M&T Bank")).toBe(employerNameKey("M and T Bank"));
    expect(employerNameKey("Aspire of WNY")).toBe(
      employerNameKey("ASPIRE OF WESTERN NEW YORK, INC."),
    );
    expect(employerNameKey("Aspire of WNY")).not.toBe(
      employerNameKey("Aspire"),
    );
  });
});
