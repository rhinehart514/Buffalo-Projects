import { describe, expect, it } from "vitest";

import type { BuffaloNowJob } from "./buffaloNow";
import { employerRoles, employerRolesSentence } from "./employerRoles";

function job(
  title: string,
  code: string,
  pay: readonly [number, number] | null,
): BuffaloNowJob {
  return {
    id: title,
    title,
    description: null,
    employer: "Catholic Health",
    organizationId: "catholic-health",
    location: "Buffalo, NY, US",
    city: "Buffalo",
    pay: null,
    postedPay: pay && {
      min: pay[0],
      max: pay[1],
      period: "hour",
      currency: "USD",
    },
    occupation: { code, socCode: code.slice(0, 7), title },
    deadline: null,
    applicationUrl: "https://example.org/job",
    sourceId: "catholic-health",
    sourceUrl: "https://example.org/jobs",
    sourceName: "Catholic Health",
    checkedAt: "2027-01-01T12:00:00.000Z",
    detailPath: "/jobs/example",
    image: null,
    employerPath: "/jobs/employer/catholic-health",
    locationPath: "/jobs/location/buffalo",
    sectorPath: "/jobs/sector/healthcare",
    sector: "healthcare",
    employmentType: "full_time",
  };
}

const NURSES = [
  job("Registered Nurses", "29-1141.00", [43.04, 59.36]),
  job("Registered Nurses", "29-1141.00", [43.15, 59.72]),
  job("Registered Nurses", "29-1141.00", null),
];
const AIDES = [
  job("Nursing Assistants", "31-1131.00", [18.54, 23.13]),
  job("Nursing Assistants", "31-1131.00", [17.84, 22.68]),
];
const COOKS = [
  job("Cooks, Restaurant", "35-2014.00", null),
  job("Cooks, Restaurant", "35-2014.00", null),
];
const CLEANERS = [
  job("Janitors and Cleaners", "37-2011.00", [18, 18]),
  job("Janitors and Cleaners", "37-2011.00", [18, 18]),
];

describe("employerRoles", () => {
  it("sums each kind of work with the pay the employer posts for it", () => {
    const summary = employerRoles([
      ...CLEANERS,
      ...NURSES,
      ...AIDES,
      ...COOKS,
      job("Chefs and Head Cooks", "35-1011.00", [30, 40]),
    ]);
    expect(
      summary.map(({ role, pay }) => [role.title, role.openings, pay]),
    ).toEqual([
      ["Registered Nurses", 3, "$43.04–$59.72/hr"],
      ["Cooks, Restaurant", 2, null],
      ["Janitors and Cleaners", 2, "$18.00/hr"],
      ["Nursing Assistants", 2, "$17.84–$23.13/hr"],
    ]);
  });

  it("says nothing when there is too little to sum up", () => {
    expect(employerRoles([...NURSES, ...AIDES, ...COOKS])).toEqual([]);
  });

  it("leads the search description with its most common work", () => {
    const jobs = [...CLEANERS, ...NURSES, ...AIDES, ...COOKS];
    expect(employerRolesSentence("Catholic Health", jobs)).toBe(
      "Catholic Health has 9 openings, including Registered Nurses (3), Janitors and Cleaners (2) and Nursing Assistants (2). See the pay it posts.",
    );
    expect(employerRolesSentence("Catholic Health", NURSES)).toBeNull();
  });
});
