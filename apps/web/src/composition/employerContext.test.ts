// @vitest-environment node
import { describe, expect, it } from "vitest";

import { employerContextFrom } from "./employerContext";

import { buildOrganizationPublicProjection } from "@/organizations/projections";
import {
  ORGANIZATION_NOW,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";

const role = (title: string) => ({
  recordType: "jobs.opening" as const,
  recordId: title,
  title,
  href: `/jobs/${title}`,
  locationLabel: "Buffalo, NY",
  sourceId: "source:diner",
  sourceUrl: null,
  observedAt: ORGANIZATION_NOW,
});
const diner = {
  ...buildOrganizationPublicProjection(
    organizationRecordFixture({
      displayName: "Lakeside Diner",
      aliases: ["Lakeside"],
      slug: "lakeside-diner",
      stewardship: "unclaimed",
      canonicalWebsite: null,
    }),
    { readers: { listJobs: () => [], listEvents: () => [] } },
  ),
  jobs: [role("Line Cook"), role("Line Cook, Weekends"), role("Host")],
};

const paid = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    title: "Line Cook",
    employer: `Employer ${index}`,
    postedPay: {
      min: 18 + index,
      max: 20 + index,
      period: "hour" as const,
      currency: "USD",
    },
  }));

describe("employerContextFrom", () => {
  it("says why an employer that posts elsewhere is not here", () => {
    const letters = [
      {
        employer: "Harbor Foundry, Inc.",
        counties: ["Erie"],
        website: "https://harborfoundry.example/",
        careersUrl: null,
        system: "paycom",
        reason: "vendor-forbids" as const,
        detail: null,
        checkedOn: "2026-12-25",
      },
    ];
    const unread = (employer: string) =>
      employerContextFrom({ employer, title: "" }, [diner], [], letters).unread;
    expect(unread("harbor foundry")).toEqual({
      why: "Its hiring system does not allow automated readers",
      website: "https://harborfoundry.example/",
    });
    // Listed already, or never heard of.
    expect(unread("Lakeside Diner")).toBeNull();
    expect(unread("Someone Else")).toBeNull();
    expect(unread("")).toBeNull();
  });

  it("finds the employer by any name it goes by, and the role it lists", () => {
    const { organization } = employerContextFrom(
      { employer: " lakeside ", title: "line cook" },
      [diner],
      [],
    );
    expect(organization).toMatchObject({
      name: "Lakeside Diner",
      domain: null,
      kept: false,
      listed: [
        { title: "Line Cook", same: true },
        { title: "Line Cook, Weekends", same: false },
      ],
    });
  });

  it("says what local postings pay only from five of them", () => {
    const asked = { employer: "", title: "Line Cook" };
    expect(employerContextFrom(asked, [], paid(4)).market).toBeNull();
    expect(employerContextFrom(asked, [], paid(5)).market).toEqual({
      period: "hour",
      low: 20,
      high: 22,
      postings: 5,
      employers: 5,
    });
  });
});
