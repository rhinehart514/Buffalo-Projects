import type { RecordProject } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { fundingCountOf } from "./funding";

import type { FundingProgram } from "@/funding/contracts";

const quote = "Applicants must be located in Erie County, New York.";
const inErie = {
  kind: "place",
  places: ["erie"],
  line: "Only for Erie County.",
  quote,
} as const;

const program = (
  id: string,
  rules: FundingProgram["rules"],
  over: Partial<FundingProgram> = {},
): FundingProgram => ({
  id,
  name: id,
  organizer: { name: "Test Org", url: "https://test.example.org/" },
  kind: "grant",
  summary: "A test program.",
  sourceUrl: "https://test.example.org/apply",
  applyUrl: null,
  status: "rolling",
  deadline: null,
  opensAt: null,
  facts: [{ field: "eligibility", text: "Erie County only.", quote }],
  rules,
  checkedAt: "2026-12-07",
  ...over,
});

const brief = (...facts: string[]): RecordProject["brief"] => ({
  version: 1,
  boundaries: {},
  lines: facts.map((text, index) => ({
    id: `l${index}`,
    section: "company",
    text,
    by: { kind: "person", id: "jo" },
    at: "2026-12-08T12:00:00.000Z",
    state: "kept",
  })),
});

const catalog = [
  program("met", [inErie]),
  program("noted", [inErie, { kind: "note", line: "Not for retail.", quote }]),
  program("bare", []),
  program("later", [inErie], {
    status: "upcoming",
    opensAt: "2027-01-11",
    deadline: "2027-02-10",
  }),
];

describe("the count of funding beside a project's health", () => {
  it("counts only programs whose every stated rule is met", () => {
    expect(fundingCountOf(brief("place: erie"), "2026-12-24", catalog)).toEqual(
      { meets: 1, unknown: 0, open: 3 },
    );
    expect(fundingCountOf(brief(), "2026-12-24", catalog)).toEqual({
      meets: 0,
      unknown: 2,
      open: 3,
    });
  });

  it("counts an announced program from the day it opens until it closes", () => {
    const open = (day: string) =>
      fundingCountOf(brief("place: erie"), day, catalog).open;
    expect([
      open("2027-01-10"),
      open("2027-01-11"),
      open("2027-02-11"),
    ]).toEqual([3, 4, 3]);
  });
});
