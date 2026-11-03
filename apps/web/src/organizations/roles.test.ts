import { describe, expect, it } from "vitest";

import { groupRoles, type OrganizationJob } from "./roles";

const job = (
  recordId: string,
  title: string,
  locationLabel: string,
): OrganizationJob => ({
  recordType: "jobs.opening",
  recordId,
  title,
  href: `/jobs/${recordId}`,
  locationLabel,
  sourceId: "s",
  sourceUrl: null,
  observedAt: "2026-10-29T11:17:00.000Z",
});

describe("groupRoles", () => {
  const jobs = [
    job("1", "Acct Rec Biller Collections", "Buffalo, NY"),
    job("2", "acct rec  biller collections", "Buffalo, NY"),
    job("3", "Acct Rec Biller Collections", "Williamsville, NY"),
    job("4", "Activities Assistant", "North Tonawanda, NY"),
    job("5", "Administrative Assistant", "Buffalo, NY"),
    job("6", "Administrative Assistant", "Buffalo, NY"),
  ];

  it("counts repeats once and keeps every posting", () => {
    const groups = groupRoles(jobs);
    expect(groups.map((group) => [group.title, group.jobs.length])).toEqual([
      ["Acct Rec Biller Collections", 3],
      ["Administrative Assistant", 2],
      ["Activities Assistant", 1],
    ]);
    expect(groups.flatMap((group) => group.jobs)).toHaveLength(jobs.length);
  });

  it("lists each place once", () => {
    expect(groupRoles(jobs)[0]?.places).toEqual([
      "Buffalo, NY",
      "Williamsville, NY",
    ]);
    expect(groupRoles(jobs)[1]?.places).toEqual(["Buffalo, NY"]);
  });

  it("counts new postings per group", () => {
    const groups = groupRoles(
      jobs,
      (candidate) => candidate.recordId === "3" || candidate.recordId === "4",
    );
    expect(
      groups.find((group) => group.title === "Acct Rec Biller Collections")
        ?.newCount,
    ).toBe(1);
    expect(
      groups.find((group) => group.title === "Activities Assistant")?.newCount,
    ).toBe(1);
  });

  it("returns nothing for no jobs", () => {
    expect(groupRoles([])).toEqual([]);
  });
});
