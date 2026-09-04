import { describe, expect, it, vi } from "vitest";

import type {
  CohortCapabilityError,
  CohortReadRepository,
} from "./capabilities";
import {
  cancelSpaceRequest,
  getPrivateCohort,
  listCohortSpaceRequests,
  requestSpace,
} from "./capabilities";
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
import type { CohortSpaceRequest, SpaceRequests } from "./spaceRequests";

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

const spaceRequest: CohortSpaceRequest = {
  id: "cohort-request:one",
  spaceId: "space:469",
  requestedStartsAt: "2026-10-01T16:00:00.000Z",
  requestedEndsAt: "2026-10-01T19:00:00.000Z",
  approximateGroupSize: 8,
  purposeSummary: "Continue working together.",
  accessNeeds: "desks",
  equipmentNeeds: null,
  status: "requested",
  updatedAt: now,
  expiresAt: null,
  operatorResponse: null,
  conditions: null,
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
  overrides: Partial<CohortReadRepository>,
): CohortReadRepository {
  return {
    getCohort: async () => null,
    listGrants: async () => [],
    listParticipants: async () => [],
    listMeetings: async () => [],
    ...overrides,
  };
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

  it("authorizes once and delegates Space request state to the injected seam", async () => {
    const repository = cohortRepositoryFixture({
      getCohort: vi.fn(async () => cohort),
      listGrants: vi.fn(async () => [grant("person:convener", "convener")]),
    });
    const create = vi.fn(async () => spaceRequest);
    const list = vi.fn(async () => [spaceRequest]);
    const withdraw = vi.fn(async () => ({
      ...spaceRequest,
      status: "cancelled" as const,
    }));
    const spaceRequests = { create, list, withdraw } satisfies SpaceRequests;
    const context = {
      repository,
      spaceRequests,
      subjectId: "person:convener",
      expectedRevision: cohort.revision,
      requestId: "request:one",
      now,
    };
    const command = {
      schemaVersion: 1 as const,
      spaceId: "space:469",
      requestedWindow: {
        startsAt: spaceRequest.requestedStartsAt,
        endsAt: spaceRequest.requestedEndsAt,
      },
      approximateGroupSize: 8,
      requiredAccessOrEquipment: ["desks"],
      purposeSummary: spaceRequest.purposeSummary,
      contact: { name: "Convener", address: "convener@example.com" },
      expiresAt: null,
    };

    await expect(requestSpace(context, cohort.id, command)).resolves.toEqual(
      spaceRequest,
    );
    await expect(listCohortSpaceRequests(context, cohort.id)).resolves.toEqual([
      spaceRequest,
    ]);
    await expect(
      cancelSpaceRequest(context, cohort.id, spaceRequest.id, {
        spaceId: spaceRequest.spaceId,
        expectedUpdatedAt: spaceRequest.updatedAt,
      }),
    ).resolves.toMatchObject({ status: "cancelled" });

    expect(create).toHaveBeenCalledWith({
      cohortId: cohort.id,
      subjectId: context.subjectId,
      sourceRef: context.requestId,
      requestedAt: now,
      request: command,
    });
    expect(list).toHaveBeenCalledWith(cohort.id, context.subjectId);
    expect(withdraw).toHaveBeenCalledWith({
      cohortId: cohort.id,
      subjectId: context.subjectId,
      spaceId: spaceRequest.spaceId,
      requestId: spaceRequest.id,
      expectedUpdatedAt: spaceRequest.updatedAt,
      withdrawnAt: now,
    });
  });
});
