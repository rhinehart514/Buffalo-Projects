import { describe, expect, it } from "vitest";

import type { OrganizationChanges } from "./changes";
import type { OrganizationPublicProjectionV1 } from "./contracts";
import { organizationPulse, type OrganizationPulseInput } from "./pulse";

const NOW = Date.parse("2026-10-31T16:00:00.000Z");

function projection(
  overrides: Partial<OrganizationPublicProjectionV1> & {
    stewardship?: "unclaimed" | "stewarded";
  } = {},
): OrganizationPublicProjectionV1 {
  const { stewardship = "unclaimed", ...rest } = overrides;
  return {
    schemaVersion: "1",
    projectionVersion: "1.0.0",
    generatedAt: "2026-10-29T11:17:00.000Z",
    organization: {
      id: "organization:kaleida",
      slug: "kaleida-health",
      displayName: "Kaleida Health",
      aliases: [],
      identityState: "reviewed",
      lifecycle: "active",
      stewardship,
      canonicalWebsite: null,
      authoredDescription: null,
      authoredLinks: [],
      revision: 0,
    },
    jobs: Array.from({ length: 5 }, (_, i) => ({
      recordType: "jobs.opening" as const,
      recordId: `j${i}`,
      title: `Role ${i}`,
      href: `/jobs/j${i}`,
      locationLabel: "Buffalo, NY",
      sourceId: "s",
      sourceUrl: null,
      observedAt: "2026-10-29T11:17:00.000Z",
    })),
    events: [],
    sources: [
      {
        sourceId: "s",
        ownerName: "Source owner",
        canonicalUrl: "https://kaleida.org/careers",
        observedAt: "2026-10-29T11:17:00.000Z",
        status: "observed",
      },
    ],
    observedLocations: [],
    corrections: {
      href: "/organizations/kaleida-health/corrections",
      note: "",
    },
    ...rest,
  } as OrganizationPublicProjectionV1;
}

const changes: OrganizationChanges = {
  asOf: "2026-10-23T11:17:00.000Z",
  week: {
    days: 7,
    from: "2026-10-17",
    to: "2026-10-23",
    opened: 18,
    reopened: 2,
    closed: 6,
  },
  month: null,
  activeDays: [],
  daysListed: { days: 36, postings: 120, since: "2026-08-10" },
};

const input = (
  overrides: Partial<OrganizationPulseInput> = {},
): OrganizationPulseInput => ({
  projection: projection(),
  offerings: [],
  changes,
  pay: { listed: 4, total: 5, othersShare: 0.93 },
  newRoleCount: 0,
  nowMs: NOW,
  ...overrides,
});

describe("organizationPulse", () => {
  it("says what is true now, with evidence", () => {
    const [hiring] = organizationPulse(input()).lines;
    expect(hiring).toMatchObject({
      key: "hiring",
      lead: "Hiring for 5 roles.",
      href: "#organization-jobs",
    });
    expect(hiring?.detail).toBe(
      "18 opened and 6 closed in the week to Oct 23. Pay posted on 4 of 5 roles; other Buffalo employers post it on 93% of theirs. Postings stay up a median of 36 days.",
    );
  });

  it("does not claim a quiet week when it could not see the week", () => {
    const [hiring] = organizationPulse(
      input({
        changes: { ...changes, week: null, daysListed: null },
        pay: null,
      }),
    ).lines;
    expect(hiring?.detail).toBe("");
  });

  it("says a quiet week was quiet", () => {
    const [hiring] = organizationPulse(
      input({
        changes: {
          ...changes,
          week: { ...changes.week!, opened: 0, closed: 0, reopened: 0 },
          daysListed: null,
        },
        pay: null,
      }),
    ).lines;
    expect(hiring?.detail).toBe("Nothing opened or closed in the last week.");
  });

  it("falls back to the first-seen ledger when the history is silent", () => {
    const [hiring] = organizationPulse(
      input({ changes: null, pay: null, newRoleCount: 3 }),
    ).lines;
    expect(hiring?.detail).toBe("3 roles new this week.");
  });

  it("names events and what the organization is asking for", () => {
    const pulse = organizationPulse(
      input({
        projection: projection({
          jobs: [],
          events: [
            {
              recordType: "events.event",
              recordId: "e1",
              name: "Pitch night",
              href: "/events/e1",
              occurrenceDates: ["2026-11-04"],
              venueLabel: null,
              sourceId: "s",
              sourceUrl: null,
              observedAt: "2026-10-29T11:17:00.000Z",
            },
          ],
        }),
        offerings: [
          { kind: "project", title: "Rebuild our volunteer sign-up" },
          { kind: "volunteer", title: "Saturday crew" },
        ],
      }),
    );
    expect(pulse.lines.map((line) => line.key)).toEqual(["hosting", "asking"]);
    expect(pulse.lines[0]?.detail).toBe("Next: Pitch night, Wed, Nov 4.");
    expect(pulse.lines[1]).toMatchObject({
      lead: "Looking for builders and volunteers.",
      href: "#organization-offerings",
    });
  });

  it("is honest about an empty organization and about who stands behind the page", () => {
    const empty = organizationPulse(
      input({ projection: projection({ jobs: [] }), changes: null, pay: null }),
    );
    expect(empty.lines).toEqual([
      expect.objectContaining({
        key: "quiet",
        lead: "Nothing listed right now.",
      }),
    ]);
    expect(empty.standsBehind).toBe(
      "Built from public listings. Kaleida Health has not confirmed this page yet.",
    );
    expect(
      organizationPulse(
        input({ projection: projection({ stewardship: "stewarded" }) }),
      ).standsBehind,
    ).toBe("Managed by the Kaleida Health team.");
  });

  it("reports how old the newest read is", () => {
    expect(organizationPulse(input()).checked).toMatchObject({
      ago: "2 days ago",
      date: "Oct 29",
    });
  });
});
