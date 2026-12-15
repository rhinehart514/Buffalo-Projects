import type { JobPay } from "@buffalo/schema";
import { describe, expect, it } from "vitest";

import { getBuffaloNowProjection } from "./buffaloNow";
import { getJobCollectionProjection } from "./jobCollections";
import {
  formatPostedAmount,
  listJobRoles,
  MIN_PAY_SAMPLE,
  payByRole,
  relatedRoleLinks,
  summarizePostedPay,
} from "./jobRoles";

import { MIN_INDEXABLE_ROLE_JOBS, singularRoleName } from "@/jobs/roles";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

const SNAPSHOT_READ_AT = new Date(
  new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt).getTime() + 60 * 60 * 1_000,
);
const now = getBuffaloNowProjection(
  SNAPSHOT_READ_AT.toISOString().slice(0, 10),
  SNAPSHOT_READ_AT.toISOString(),
);

function hourly(min: number | null, max: number | null): JobPay {
  return { min, max, period: "hour", currency: "USD" };
}

describe("posted pay summaries", () => {
  it("keeps hourly and yearly pay apart and never converts between them", () => {
    const summary = summarizePostedPay([
      { employer: "A", postedPay: hourly(20, 25) },
      { employer: "B", postedPay: hourly(18, null) },
      {
        employer: "C",
        postedPay: {
          min: 60_000,
          max: 70_000,
          period: "year",
          currency: "USD",
        },
      },
      // A weekly rate, a foreign currency, and no pay are left out.
      {
        employer: "D",
        postedPay: { min: 900, max: null, period: "week", currency: "USD" },
      },
      {
        employer: "E",
        postedPay: { min: 30, max: 40, period: "hour", currency: "CAD" },
      },
      { employer: "F", postedPay: null },
    ]);
    expect(summary).toEqual([
      {
        period: "hour",
        postings: 2,
        employers: 2,
        low: 18,
        high: 25,
        medianLow: null,
        medianHigh: null,
      },
      {
        period: "year",
        postings: 1,
        employers: 1,
        low: 60_000,
        high: 70_000,
        medianLow: null,
        medianHigh: null,
      },
    ]);
  });

  it("shows a median only from enough postings", () => {
    const jobs = [16, 18, 20, 22, 24].map((low, index) => ({
      employer: index < 3 ? "A" : "B",
      postedPay: hourly(low, low + 4),
    }));
    expect(jobs).toHaveLength(MIN_PAY_SAMPLE);
    expect(summarizePostedPay(jobs)[0]).toMatchObject({
      postings: 5,
      employers: 2,
      low: 16,
      high: 28,
      medianLow: 20,
      medianHigh: 24,
    });
  });

  it("keeps a placeholder far under the role's typical pay out of its lowest posted", () => {
    // Agency nurse openings posted at the state minimum beside staff nurses.
    const jobs = [
      { employer: "Agency", postedPay: hourly(16, 16) },
      ...[43, 44, 45, 46, 47].map((low) => ({
        employer: "Hospital",
        postedPay: hourly(low, low + 15),
      })),
    ];
    expect(summarizePostedPay(jobs)[0]).toMatchObject({
      postings: 6,
      low: 43,
      high: 62,
    });
  });

  it("formats rates as posted", () => {
    expect(formatPostedAmount(19.5, "hour")).toBe("$19.50");
    expect(formatPostedAmount(74_193, "year")).toBe("$74,193");
  });
});

describe("role pages from the snapshot", () => {
  const roles = listJobRoles(now);

  it("groups coded openings by O*NET occupation with the SOC code kept", () => {
    const nurses = roles.find((role) => role.code === "29-1141.00");
    expect(nurses).toMatchObject({
      slug: "registered-nurses",
      path: "/jobs/role/registered-nurses",
      socCode: "29-1141",
      title: "Registered Nurses",
      name: "Registered Nurse",
      majorGroup: "29",
    });
    expect(roles.every((role) => role.openings > 0)).toBe(true);
    expect(
      roles.every(
        (role) => role.indexable === role.openings >= MIN_INDEXABLE_ROLE_JOBS,
      ),
    ).toBe(true);
    // The fixture has roles on both sides of the minimum.
    expect(roles.some((role) => role.indexable)).toBe(true);
    expect(roles.some((role) => !role.indexable)).toBe(true);
  });

  it("matches the collection page's openings and indexability", () => {
    for (const role of roles.slice(0, 5)) {
      const projection = getJobCollectionProjection("role", role.slug, now);
      expect(projection?.data.jobs).toHaveLength(role.openings);
      expect(projection?.data.collection.indexable).toBe(role.indexable);
      expect(
        projection?.data.relatedGroups.map((group) => group.title),
      ).toContain("Employers hiring");
    }
    const small = roles.find((role) => !role.indexable);
    expect(
      small &&
        getJobCollectionProjection("role", small.slug, now)?.data.collection
          .indexable,
    ).toBe(false);
  });

  it("links related roles in the same SOC major group only", () => {
    const nurses = roles.find((role) => role.slug === "registered-nurses")!;
    const links = relatedRoleLinks(nurses, roles);
    const bySlug = new Map(roles.map((role) => [role.path, role]));
    expect(links.length).toBeGreaterThan(0);
    expect(
      links.every((link) => {
        const role = bySlug.get(link.href);
        return role?.majorGroup === "29" && role.indexable;
      }),
    ).toBe(true);
    expect(links.some((link) => link.href === nurses.path)).toBe(false);
  });

  it("builds the pay table only from roles with enough posted pay", () => {
    const rows = payByRole(roles);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.pay.postings >= MIN_PAY_SAMPLE)).toBe(true);
    expect(rows.every((row) => row.role.indexable)).toBe(true);
    expect(
      rows.every(
        (row) =>
          row.pay.low <= row.pay.medianLow &&
          row.pay.medianLow <= row.pay.medianHigh &&
          row.pay.medianHigh <= row.pay.high,
      ),
    ).toBe(true);
  });

  it("counts only pay the employer posted", () => {
    const withPay = now.data.jobs.filter((job) => job.postedPay);
    // Every posted amount behind the table is shown on its own listing.
    expect(withPay.every((job) => job.pay !== null)).toBe(true);
  });
});

describe("role names", () => {
  it("reads one person in the role", () => {
    expect(singularRoleName("43-3071.00", "Tellers")).toBe("Teller");
    expect(singularRoleName("15-1252.00", "Software Developers")).toBe(
      "Software Developer",
    );
    expect(singularRoleName("31-1131.00", "Nursing Assistants")).toBe(
      "Nursing Assistant",
    );
    expect(
      singularRoleName("19-1029.00", "Biochemists and Biophysicists"),
    ).toBe("Biochemists and Biophysicists");
    expect(
      singularRoleName("33-3051.00", "Police and Sheriff's Patrol Officers"),
    ).toBe("Police Officer");
  });
});
