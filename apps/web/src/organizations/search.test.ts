import { describe, expect, it } from "vitest";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import {
  isIndexableOrganization,
  organizationLastModified,
  organizationTitle,
} from "./search";
import { organizationDescription } from "./summary";

function job(title: string, observedAt = "2026-09-01T12:00:00.000Z") {
  return {
    recordType: "jobs.opening",
    recordId: title,
    title,
    href: `/jobs/${title}`,
    locationLabel: "Buffalo, NY",
    sourceId: "source",
    sourceUrl: null,
    observedAt,
  } as const;
}

function projection(
  overrides: Partial<OrganizationPublicProjectionV1> = {},
  organization: Partial<OrganizationPublicProjectionV1["organization"]> = {},
): OrganizationPublicProjectionV1 {
  return {
    schemaVersion: 1,
    projectionVersion: "1.0.0",
    generatedAt: "2026-09-25T12:00:00.000Z",
    organization: {
      id: "organization:acme",
      slug: "acme",
      displayName: "Acme",
      aliases: [],
      identityState: "provisional",
      lifecycle: "active",
      stewardship: "unclaimed",
      canonicalWebsite: null,
      authoredDescription: null,
      authoredLinks: [],
      revision: 1,
      ...organization,
    },
    jobs: [],
    events: [],
    sources: [],
    observedLocations: [],
    corrections: { href: "/organizations/acme/corrections", note: "" },
    ...overrides,
  };
}

describe("organization search helpers", () => {
  it("indexes only pages with something beyond the name", () => {
    expect(isIndexableOrganization(projection())).toBe(false);
    expect(isIndexableOrganization(projection({ jobs: [job("Nurse")] }))).toBe(
      true,
    );
    expect(
      isIndexableOrganization(projection({}, { authoredDescription: "We" })),
    ).toBe(true);
    expect(
      isIndexableOrganization(projection({}, { stewardship: "stewarded" })),
    ).toBe(true);
  });

  it("dates the page by its newest checked listing", () => {
    expect(organizationLastModified(projection())).toBeUndefined();
    expect(
      organizationLastModified(
        projection({
          jobs: [
            job("Nurse", "2026-09-01T12:00:00.000Z"),
            job("Engineer", "2026-09-20T12:00:00.000Z"),
          ],
        }),
      ),
    ).toBe("2026-09-20T12:00:00.000Z");
  });

  it("dates the page by its newest listing's first appearance with the ledger", () => {
    const page = projection({
      jobs: [
        job("Nurse", "2026-10-30T11:00:00.000Z"),
        job("Engineer", "2026-10-30T11:00:00.000Z"),
      ],
      sources: [
        {
          sourceId: "source",
          ownerName: "Acme",
          canonicalUrl: "https://acme.example",
          observedAt: "2026-10-30T11:00:00.000Z",
          status: "observed",
        },
      ],
    });
    const ledger = {
      jobs: {
        Nurse: { firstSeenAt: "2026-10-02T12:00:00.000Z" },
        Engineer: { firstSeenAt: "2026-10-12T12:00:00.000Z" },
      },
      events: {},
    };
    // The refresh's check time no longer dates the page.
    expect(organizationLastModified(page, ledger)).toBe(
      "2026-10-12T12:00:00.000Z",
    );
    // A listing the ledger has not folded in yet counts from its check.
    expect(organizationLastModified(page, { jobs: {}, events: {} })).toBe(
      "2026-10-30T11:00:00.000Z",
    );
    expect(organizationLastModified(projection(), ledger)).toBeUndefined();
  });

  it("titles the page by what it lists", () => {
    expect(organizationTitle(projection())).toBe("Acme in Buffalo");
    expect(organizationTitle(projection({ jobs: [job("Nurse")] }))).toBe(
      "Acme in Buffalo: open roles",
    );
  });

  it("drops qualifiers that would push a long name past 60 characters", () => {
    const named = (displayName: string) =>
      projection({ jobs: [job("Nurse")] }, { displayName });
    expect(
      organizationTitle(named("Roswell Park Comprehensive Cancer Center")),
    ).toBe("Roswell Park Comprehensive Cancer Center in Buffalo");
    const longName =
      "UB Alumni Lifelong Learning and Center for Entrepreneurial Leadership";
    expect(organizationTitle(named(longName))).toBe(longName);
  });

  it("names distinct roles and counts the rest", () => {
    expect(
      organizationDescription(
        projection({
          jobs: [job("Nurse"), job("Nurse"), job("Engineer"), job("Analyst")],
        }),
      ),
    ).toBe("Acme is hiring for Nurse, Engineer, and 1 more role.");
    expect(organizationDescription(projection({ jobs: [job("Nurse")] }))).toBe(
      "Acme is hiring for Nurse.",
    );
  });
});
