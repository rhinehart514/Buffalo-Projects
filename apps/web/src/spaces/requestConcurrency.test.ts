import { describe, expect, it, vi } from "vitest";

import type { SpaceCapabilityError } from "./capabilities";
import { decideSpaceUseRequest } from "./capabilities";
import { SpaceRequestConflictError, type SpaceRepository } from "./repository";

const space = {
  id: "space:studio",
  slug: "studio",
  lifecycle: "active",
} as never;

const grant = {
  schemaVersion: 1,
  id: "grant:manager",
  spaceId: "space:studio",
  subjectId: "person-1",
  subjectKind: "person",
  role: "manager",
  status: "active",
  issuedBy: {
    kind: "organization",
    id: "organization:operator",
    label: "Operator",
  },
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  expiresAt: null,
} as never;

const request = {
  schemaVersion: 1,
  id: "request-1",
  spaceId: "space:studio",
  requesterId: "person-2",
  requesterKind: "person",
  requestedStartsAt: "2030-01-01T10:00:00.000Z",
  requestedEndsAt: "2030-01-01T11:00:00.000Z",
  approximateGroupSize: 3,
  purposeSummary: "Build together",
  accessNeeds: null,
  equipmentNeeds: null,
  contact: "person@example.com",
  status: "requested",
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T01:00:00.000Z",
  expiresAt: "2030-01-02T00:00:00.000Z",
  operatorResponse: null,
  conditions: null,
} as never;

function spaceRepositoryFixture(
  overrides: Partial<SpaceRepository>,
): SpaceRepository {
  // SAFETY: Each test supplies every repository method its exercised capability path can call.
  return overrides as SpaceRepository;
}

function repository(): SpaceRepository {
  let current = request;
  return spaceRepositoryFixture({
    get: vi.fn().mockResolvedValue(space),
    decideRequest: vi
      .fn()
      .mockImplementation(async (_spaceId, _requestId, expected, decide) => {
        if (current.updatedAt !== expected) {
          throw new SpaceRequestConflictError();
        }
        current = decide(current);
        return current;
      }),
  });
}

const context = {
  subjectId: "person-1",
  grants: [grant],
  actor: { kind: "person", id: "person-1", label: "Operator" },
  now: "2026-09-02T00:00:00.000Z",
};

describe("Space request decision concurrency", () => {
  it("rejects a request changed after the operator loaded it", async () => {
    await expect(
      decideSpaceUseRequest(
        "space:studio",
        "request-1",
        "accepted",
        {
          ...context,
          expectedRequestUpdatedAt: "2026-09-01T00:00:00.000Z",
        },
        { repository: repository() },
      ),
    ).rejects.toMatchObject<Partial<SpaceCapabilityError>>({
      code: "conflict",
    });
  });

  it("saves a decision when the request updatedAt precondition still matches", async () => {
    const repo = repository();
    const result = await decideSpaceUseRequest(
      "space:studio",
      "request-1",
      "declined",
      {
        ...context,
        expectedRequestUpdatedAt: "2026-09-01T01:00:00.000Z",
      },
      { repository: repo },
    );

    expect(result.status).toBe("declined");
    expect(repo.decideRequest).toHaveBeenCalledWith(
      "space:studio",
      "request-1",
      "2026-09-01T01:00:00.000Z",
      expect.any(Function),
    );
    expect(result).toEqual(expect.objectContaining({ status: "declined" }));
  });

  it("allows only one decision from two reviewers holding the same version", async () => {
    const repo = repository();
    const decisions = await Promise.allSettled([
      decideSpaceUseRequest(
        "space:studio",
        "request-1",
        "accepted",
        {
          ...context,
          expectedRequestUpdatedAt: request.updatedAt,
        },
        { repository: repo },
      ),
      decideSpaceUseRequest(
        "space:studio",
        "request-1",
        "declined",
        {
          ...context,
          expectedRequestUpdatedAt: request.updatedAt,
        },
        { repository: repo },
      ),
    ]);

    expect(
      decisions.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);
    expect(
      decisions.filter((result) => result.status === "rejected"),
    ).toHaveLength(1);
  });
});
