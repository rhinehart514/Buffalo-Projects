import { describe, expect, it, vi } from "vitest";

import type { SpaceCapabilityError } from "./capabilities";
import {
  requestSpaceUseFromCohort,
  withdrawSpaceUseRequestForCohort,
} from "./capabilities";
import {
  createSpaceRepository,
  spaceDocument,
  spaceRequestCollection,
  type SpaceRepository,
} from "./repository";
import { spaceRecordFixture, spaceRequestFixture } from "./testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const command = {
  sourceRef: "cohort-request:one",
  cohortId: "cohort:builders",
  spaceId: "space:studio",
  requestedWindow: {
    startsAt: "2030-01-01T10:00:00.000Z",
    endsAt: "2030-01-01T12:00:00.000Z",
  },
  approximateGroupSize: 8,
  requiredAccessOrEquipment: ["Step-free entry", "Projector"],
  purposeSummary: "A Cohort work session",
  contact: { name: "Convener", address: "convener@example.com" },
  expiresAt: null,
};

function spaceRepositoryFixture(
  overrides: Partial<SpaceRepository>,
): SpaceRepository {
  // SAFETY: Each test supplies every repository method its exercised capability path can call.
  return overrides as SpaceRepository;
}

function repository() {
  const saved = new Map<string, unknown>();
  return {
    repository: spaceRepositoryFixture({
      get: vi.fn().mockResolvedValue({
        id: command.spaceId,
        lifecycle: "active",
        cohortRequests: "open",
      }),
      createRequest: vi.fn().mockImplementation(async (request) => {
        const existing = saved.get(request.id);
        if (existing) {
          return existing;
        }
        saved.set(request.id, request);
        return request;
      }),
    }),
  };
}

describe("Cohort to Space request bridge", () => {
  it("uses one stable Space-owned request for retries", async () => {
    const { repository: spaceRepository } = repository();
    const options = {
      repository: spaceRepository,
      authorizeCohortRequester: vi.fn().mockResolvedValue(true),
    };
    const context = {
      subjectId: "person:convener",
      actor: {
        kind: "person" as const,
        id: "person:convener",
        label: "Convener",
      },
      now: "2026-09-02T00:00:00.000Z",
    };

    const first = await requestSpaceUseFromCohort(command, context, options);
    const retry = await requestSpaceUseFromCohort(command, context, options);

    expect(first.id).toBe(retry.id);
    expect(first).toMatchObject({
      spaceId: command.spaceId,
      requesterId: command.cohortId,
      requesterKind: "cohort",
      status: "requested",
    });
    expect(spaceRepository.createRequest).toHaveBeenCalledTimes(2);
  });

  it("fails closed unless the Cohort module authorizes the exact subject", async () => {
    const { repository: spaceRepository } = repository();
    await expect(
      requestSpaceUseFromCohort(
        command,
        {
          subjectId: "person:outsider",
          actor: { kind: "person", id: "person:outsider", label: "Outsider" },
        },
        {
          repository: spaceRepository,
          authorizeCohortRequester: vi.fn().mockResolvedValue(false),
        },
      ),
    ).rejects.toMatchObject<Partial<SpaceCapabilityError>>({
      code: "unauthorized",
    });
    expect(spaceRepository.createRequest).not.toHaveBeenCalled();
  });

  it("withdraws only the exact Cohort's still-pending request under a version check", async () => {
    const pending = {
      schemaVersion: 1,
      id: "cohort-request",
      spaceId: command.spaceId,
      requesterId: command.cohortId,
      requesterKind: "cohort",
      status: "requested",
      updatedAt: "2026-09-02T00:00:00.000Z",
    } as never;
    const decideRequest = vi
      .fn()
      .mockImplementation(async (_spaceId, _requestId, expected, decide) => {
        expect(expected).toBe(pending.updatedAt);
        return decide(pending);
      });
    const result = await withdrawSpaceUseRequestForCohort(
      command.spaceId,
      pending.id,
      command.cohortId,
      pending.updatedAt,
      { subjectId: "person:convener", now: "2026-09-02T01:00:00.000Z" },
      {
        repository: spaceRepositoryFixture({ decideRequest }),
        authorizeCohortRequester: vi.fn().mockResolvedValue(true),
      },
    );

    expect(result).toMatchObject({
      requesterId: command.cohortId,
      status: "cancelled",
      updatedAt: "2026-09-02T01:00:00.000Z",
    });
  });
});

describe("Cohort authority at the Space commit", () => {
  it("rechecks Cohort authority inside the create transaction and leaves no request after revocation", async () => {
    const fixture = createFirestoreFixture();
    const record = spaceRecordFixture({
      id: command.spaceId,
      lifecycle: "active",
      cohortRequests: "open",
    });
    fixture.seed(spaceDocument(record.id, fixture.db).path, record);
    const repository = createSpaceRepository({ db: fixture.db });
    const checks: boolean[] = [];
    await expect(
      requestSpaceUseFromCohort(
        command,
        {
          subjectId: "person:convener",
          actor: { kind: "person", id: "person:convener", label: "Convener" },
        },
        {
          repository,
          authorizeCohortRequester: async (
            _cohortId,
            _subjectId,
            transaction,
          ) => {
            checks.push(Boolean(transaction));
            return !transaction;
          },
        },
      ),
    ).rejects.toMatchObject({ code: "unauthorized" });
    expect(checks).toEqual([false, true]);
    expect([...fixture.values.keys()]).toEqual([
      spaceDocument(record.id, fixture.db).path,
    ]);
  });

  it("does not withdraw a pending request after its Cohort authority was revoked", async () => {
    const fixture = createFirestoreFixture();
    const request = spaceRequestFixture({
      id: "request",
      spaceId: command.spaceId,
      requesterKind: "cohort",
      requesterId: command.cohortId,
      status: "requested",
    });
    const ref = spaceRequestCollection(command.spaceId, fixture.db).doc(
      request.id,
    );
    fixture.seed(ref.path, request);
    await expect(
      withdrawSpaceUseRequestForCohort(
        command.spaceId,
        request.id,
        command.cohortId,
        request.updatedAt,
        { subjectId: "person:convener" },
        {
          repository: createSpaceRepository({ db: fixture.db }),
          authorizeCohortRequester: async (
            _cohortId,
            _subjectId,
            transaction,
          ) => !transaction,
        },
      ),
    ).rejects.toMatchObject({ code: "unauthorized" });
    expect(fixture.values.get(ref.path)).toEqual(request);
  });
});
