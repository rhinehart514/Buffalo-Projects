import { describe, expect, it } from "vitest";

import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { createPublicReader } from "@/networkMcp/publicReader";
import { createFirestoreFixture } from "@/test/firestoreFixture";

function setup(visibility: "private" | "public-summary") {
  const fixture = createFirestoreFixture();
  fixture.seed("cohortsV2/cohort:one", {
    schemaVersion: 1,
    id: "cohort:one",
    slug: "one-cohort",
    name: "One Cohort",
    lifecycle: "active",
    visibility,
    convenerOrganizationId: null,
    purpose: "Continue useful work together.",
    cadence: null,
    nextMeeting: null,
    acceptedSpaceIds: [],
    createdAt: "2026-09-02T12:00:00.000Z",
    updatedAt: "2026-09-02T12:00:00.000Z",
    revision: 1,
  });
  return createPublicReader({
    cohortRepository: createFirestoreCohortRepository(fixture.db),
  });
}

describe("public Cohort route handoffs", () => {
  it("uses the owner-published summary as the correction handoff for both ID and slug lookups", async () => {
    const reader = setup("public-summary");
    for (const idOrSlug of ["cohort:one", "one-cohort"]) {
      const identity = await reader.resolveCanonicalIdentity({
        kind: "cohort",
        idOrSlug,
      });
      expect(identity).toEqual({
        canonical: { kind: "cohort", id: "cohort:one" },
        detailsUrl: "https://buffaloprojects.com/cohorts/one-cohort",
        correctionUrl: "https://buffaloprojects.com/cohorts/one-cohort",
      });
    }
  });

  it("withholds canonical identity and route handoffs for a private Cohort", async () => {
    const reader = setup("private");
    expect(
      await reader.resolveCanonicalIdentity({
        kind: "cohort",
        idOrSlug: "one-cohort",
      }),
    ).toEqual({
      canonical: null,
      detailsUrl: null,
      correctionUrl: null,
    });
  });
});
