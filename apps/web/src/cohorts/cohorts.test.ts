import { describe, expect, it, vi } from "vitest";

import type { CohortCapabilityError } from "./capabilities";
import { getPrivateCohort } from "./capabilities";
import type {
  CohortGrantV1,
  CohortParticipantV1,
  CohortRecordV1,
} from "./contracts";
import {
  cohortScopesForRole,
  hasIntentionalContinuation,
  isPublicCohortSummary,
} from "./policy";
import { projectPublicCohortSummary } from "./projections";
import type { CohortRepository } from "./repository";

const now = "2026-09-02T12:00:00.000Z";
const cohort: CohortRecordV1 = {
  schemaVersion: 1,
  id: "cohort:one",
  slug: "one-cohort",
  name: "One Cohort",
  lifecycle: "active",
  visibility: "public-summary",
  convenerOrganizationId: null,
  purpose: "Continue useful work together.",
  cadence: "Every other week",
  nextMeeting: {
    startsAt: "2026-09-10T16:00:00.000Z",
    endsAt: "2026-09-10T17:00:00.000Z",
  },
  acceptedSpaceIds: [],
  createdAt: now,
  updatedAt: now,
  revision: 2,
};

function participant(
  id: string,
  subjectId: string,
  role: CohortParticipantV1["role"],
): CohortParticipantV1 {
  return {
    schemaVersion: 1,
    id,
    cohortId: cohort.id,
    subjectId,
    role,
    status: "active",
    notificationPermission: "updates",
    publicDisplay: { enabled: false, name: null },
    joinedAt: now,
    updatedAt: now,
    leftAt: null,
    revision: 1,
  };
}

function grant(
  subjectId: string,
  role: CohortGrantV1["role"] = "participant",
): CohortGrantV1 {
  return {
    schemaVersion: 1,
    id: `grant:${subjectId}`,
    resourceType: "cohort",
    resourceId: cohort.id,
    subjectType: "person",
    subjectId,
    role,
    scope: [...cohortScopesForRole(role)],
    issuerSubjectId: "person:convener",
    status: "active",
    effectiveAt: "2026-09-01T12:00:00.000Z",
    expiresAt: null,
    revokedAt: null,
    createdAt: now,
    updatedAt: now,
    revision: 1,
  };
}

function cohortRepositoryFixture(
  overrides: Partial<CohortRepository>,
): CohortRepository {
  // SAFETY: Each test supplies every repository method its exercised capability path can call.
  return overrides as CohortRepository;
}

describe("Cohort boundaries", () => {
  it("requires at least two active people including a convener to continue", () => {
    expect(
      hasIntentionalContinuation([
        participant("participant:convener", "person:convener", "convener"),
      ]),
    ).toBe(false);
    expect(
      hasIntentionalContinuation([
        participant("participant:convener", "person:convener", "convener"),
        participant("participant:other", "person:other", "participant"),
      ]),
    ).toBe(true);
  });

  it("publishes only an explicit active public summary", () => {
    expect(isPublicCohortSummary(cohort)).toBe(true);
    const projection = projectPublicCohortSummary(cohort, { generatedAt: now });
    expect(projection).toMatchObject({
      kind: "cohort-public-summary",
      id: cohort.id,
      visibility: "public-summary",
    });
    expect(JSON.stringify(projection)).not.toMatch(
      /subjectId|meetingUrl|invitation|token|email/i,
    );
    expect(
      projectPublicCohortSummary({ ...cohort, visibility: "private" }),
    ).toBeNull();
  });

  it("makes missing and unauthorized private Cohorts indistinguishable", async () => {
    const missingRepository = cohortRepositoryFixture({
      getCohort: vi.fn(async () => null),
    });
    const unauthorizedRepository = cohortRepositoryFixture({
      getCohort: vi.fn(async () => cohort),
      listGrants: vi.fn(async () => [grant("person:someone-else")]),
    });

    const missing = getPrivateCohort(
      { repository: missingRepository, subjectId: "person:one", now },
      cohort.id,
    );
    const unauthorized = getPrivateCohort(
      { repository: unauthorizedRepository, subjectId: "person:one", now },
      cohort.id,
    );

    await expect(missing).rejects.toMatchObject({
      code: "unavailable",
      message: "Cohort is unavailable",
    } satisfies Partial<CohortCapabilityError>);
    await expect(unauthorized).rejects.toMatchObject({
      code: "unavailable",
      message: "Cohort is unavailable",
    } satisfies Partial<CohortCapabilityError>);
  });

  it("shows participants only their own redacted roster entry", async () => {
    const repository = cohortRepositoryFixture({
      getCohort: vi.fn(async () => cohort),
      listGrants: vi.fn(async () => [grant("person:one")]),
      listParticipants: vi.fn(async () => [
        participant("participant:one", "person:one", "participant"),
        participant("participant:other", "person:other", "participant"),
      ]),
      listMeetings: vi.fn(async () => []),
      listSpaceRequests: vi.fn(async () => []),
    });

    const projection = await getPrivateCohort(
      { repository, subjectId: "person:one", now },
      cohort.id,
    );

    expect(projection.participants).toHaveLength(1);
    expect(projection.participants[0]?.id).toBe("participant:one");
    expect(JSON.stringify(projection.participants)).not.toContain("subjectId");
  });

  it("rejects a grant whose scope does not exactly match its role", async () => {
    const malformedGrant = { ...grant("person:one"), scope: ["read-private"] };
    const repository = cohortRepositoryFixture({
      getCohort: vi.fn(async () => cohort),
      listGrants: vi.fn(async () => [malformedGrant]),
    });

    await expect(
      getPrivateCohort({ repository, subjectId: "person:one", now }, cohort.id),
    ).rejects.toMatchObject({ code: "unavailable" });
  });
});
