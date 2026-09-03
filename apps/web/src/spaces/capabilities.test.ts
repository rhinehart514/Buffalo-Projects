import { describe, expect, it, vi } from "vitest";

import type {
  SpaceGrantV1,
  SpaceRecordV1,
  SpaceUseRequestV1,
} from "./contracts";
import {
  createSpace,
  decideSpaceUseRequest,
  findOperatorSpaceProjection,
  findPublishedSpace,
  findPublicSpace,
  findSpaceAtPlace,
  findSpaceRecord,
  listReadableSpaceRequests,
  listSpaceUseRequestsForCohort,
  publishSpace,
  readSpace,
  requestSpaceUse,
  requestSpaceUseFromCohort,
  updateSpace,
  withdrawSpace,
  withdrawSpaceUseRequestForCohort,
} from "./capabilities";
import type { SpaceCapabilityError } from "./capabilities";
import { SpaceRepositoryError, type SpaceRepository } from "./repository";
import {
  SPACE_ACTOR as ACTOR,
  SPACE_NOW as NOW,
  SPACE_OPERATOR as OPERATOR,
  spaceGrantFixture,
  spaceRecordFixture,
  spaceRequestFixture,
} from "./testFixtures";

function space(
  lifecycle: SpaceRecordV1["lifecycle"] = "active",
): SpaceRecordV1 {
  return spaceRecordFixture({
    lifecycle,
    operatorAcceptances: [
      { organizationId: OPERATOR.id, acceptedBy: OPERATOR, acceptedAt: NOW },
    ],
    fieldAttributions: [
      { field: "displayName", author: OPERATOR, effectiveAt: NOW },
      { field: "authoredDescription", author: OPERATOR, effectiveAt: NOW },
      { field: "canonicalWebsite", author: OPERATOR, effectiveAt: NOW },
      { field: "publicAccessSummary", author: OPERATOR, effectiveAt: NOW },
    ],
  });
}

function grant(
  role: SpaceGrantV1["role"] = "manager",
  subjectId = ACTOR.id,
  overrides: Partial<SpaceGrantV1> = {},
): SpaceGrantV1 {
  return spaceGrantFixture({
    id: `grant:${role}`,
    role,
    subjectId,
    ...overrides,
  });
}

const request = spaceRequestFixture;

function repository(overrides: Partial<SpaceRepository> = {}): SpaceRepository {
  const current = space();
  return {
    get: vi.fn().mockResolvedValue(current),
    getBySlug: vi.fn().mockResolvedValue(current),
    list: vi.fn().mockResolvedValue([current]),
    create: vi.fn().mockImplementation(async (value) => value),
    update: vi
      .fn()
      .mockImplementation(async (_id, patch) => ({ ...current, ...patch })),
    saveRequest: vi.fn().mockImplementation(async (value) => value),
    createRequest: vi.fn().mockImplementation(async (value) => value),
    listRequests: vi.fn().mockResolvedValue([request()]),
    listRequestsForRequester: vi.fn().mockResolvedValue([request()]),
    decideRequest: vi
      .fn()
      .mockImplementation(async (_spaceId, _requestId, _expected, decide) =>
        decide(request()),
      ),
    ...overrides,
  } satisfies SpaceRepository;
}

function context(overrides: Partial<Parameters<typeof readSpace>[1]> = {}) {
  return {
    subjectId: ACTOR.id,
    grants: [grant()],
    actor: ACTOR,
    now: NOW,
    ...overrides,
  };
}

type CapabilityResult =
  | SpaceRecordV1
  | SpaceUseRequestV1
  | readonly SpaceUseRequestV1[];

async function rejectsWithCode(
  operation: Promise<CapabilityResult>,
  code: SpaceCapabilityError["code"],
) {
  await expect(operation).rejects.toMatchObject({ code });
}

describe("Space public capability adapters", () => {
  it("keeps public and migration lookups bounded to known identities", () => {
    expect(findPublicSpace(" ")).toBeNull();
    expect(findPublicSpace("469-franklin")).toMatchObject({
      slug: "469-franklin",
    });
    expect(findPublishedSpace(null)).toEqual({ found: false, space: null });
    expect(findPublishedSpace({ idOrSlug: " " })).toEqual({
      found: false,
      space: null,
    });
    expect(findPublishedSpace({ idOrSlug: "469-franklin" })).toMatchObject({
      found: true,
      space: { slug: "469-franklin" },
    });
    expect(findPublishedSpace({ idOrSlug: 4 })).toEqual({
      found: false,
      space: null,
    });
    expect(findOperatorSpaceProjection("469-franklin")).toBeNull();
    expect(findSpaceAtPlace("missing-place")).toBeNull();
    expect(findSpaceRecord("space:469-franklin")).toMatchObject({
      lifecycle: "draft",
    });
    expect(findSpaceRecord(" missing ")).toBeNull();
  });
});

describe("Space owner capabilities", () => {
  it("reads, creates, updates, publishes, and withdraws through an injected repository", async () => {
    const repo = repository({
      get: vi
        .fn()
        .mockResolvedValueOnce(space())
        .mockResolvedValueOnce(space("draft"))
        .mockResolvedValue(space()),
      update: vi
        .fn()
        .mockImplementation(async (_id, patch) => ({ ...space(), ...patch })),
    });

    await expect(
      readSpace("space:one", context(), { repository: repo }),
    ).resolves.toEqual(space());
    await expect(
      createSpace(
        space("draft"),
        { actor: OPERATOR, now: NOW },
        { repository: repo },
      ),
    ).resolves.toMatchObject({ id: "space:one" });
    await expect(
      updateSpace("space:one", { displayName: "Renamed" }, context(), {
        repository: repo,
      }),
    ).resolves.toMatchObject({ displayName: "Renamed" });

    await expect(
      publishSpace(
        "space:one",
        { ...context(), grants: [grant("manager")] },
        {
          repository: repo,
          placeExists: true,
        },
      ),
    ).resolves.toMatchObject({ lifecycle: "active" });
    await expect(
      withdrawSpace("space:one", context({ grants: [grant("owner")] }), {
        repository: repo,
      }),
    ).resolves.toMatchObject({ lifecycle: "closed" });
  });

  it("fails closed for missing authority and normalizes repository errors", async () => {
    const missing = repository({ get: vi.fn().mockResolvedValue(null) });
    await rejectsWithCode(
      readSpace("space:one", context(), { repository: missing }),
      "not-found",
    );

    const unauthorized = repository();
    await rejectsWithCode(
      readSpace(
        "space:one",
        context({ subjectId: "person:outsider", grants: [] }),
        {
          repository: unauthorized,
        },
      ),
      "unauthorized",
    );
    await rejectsWithCode(
      createSpace(
        space("draft"),
        { actor: ACTOR, now: NOW },
        { repository: unauthorized },
      ),
      "unauthorized",
    );

    const conflict = repository({
      update: vi
        .fn()
        .mockRejectedValue(
          new SpaceRepositoryError("revision-conflict", "changed"),
        ),
    });
    await rejectsWithCode(
      updateSpace("space:one", { displayName: "Renamed" }, context(), {
        repository: conflict,
      }),
      "conflict",
    );
  });
});

describe("Space participation capabilities", () => {
  it("submits and reads direct requests, including policy and ownership failures", async () => {
    const repo = repository();
    await expect(
      requestSpaceUse(request({ requesterId: ACTOR.id }), context(), {
        repository: repo,
      }),
    ).resolves.toMatchObject({ id: "request:one" });
    await rejectsWithCode(
      requestSpaceUse(request(), context(), { repository: repo }),
      "unauthorized",
    );

    const closed = repository({
      get: vi.fn().mockResolvedValue(space("paused")),
    });
    await rejectsWithCode(
      requestSpaceUse(request({ requesterId: ACTOR.id }), context(), {
        repository: closed,
      }),
      "policy",
    );

    const fromCohort = await requestSpaceUseFromCohort(
      {
        sourceRef: "cohort-request:one",
        cohortId: "cohort:one",
        spaceId: "space:one",
        requestedWindow: {
          startsAt: "2030-01-01T10:00:00.000Z",
          endsAt: "2030-01-01T12:00:00.000Z",
        },
        approximateGroupSize: 4,
        requiredAccessOrEquipment: [],
        purposeSummary: "Work together",
        contact: { name: "Convener", address: "convener@example.com" },
        expiresAt: null,
      },
      { subjectId: ACTOR.id, actor: ACTOR, now: NOW },
      {
        repository: repo,
        authorizeCohortRequester: vi.fn().mockResolvedValue(true),
      },
    );
    expect(fromCohort).toMatchObject({
      requesterId: "cohort:one",
      status: "requested",
    });

    const requests = await listSpaceUseRequestsForCohort(
      "cohort:one",
      { subjectId: ACTOR.id },
      {
        repository: repo,
        authorizeCohortRequester: vi.fn().mockResolvedValue(true),
      },
    );
    expect(requests).toHaveLength(1);
    await rejectsWithCode(
      listSpaceUseRequestsForCohort(
        " ",
        { subjectId: ACTOR.id },
        {
          repository: repo,
          authorizeCohortRequester: vi.fn().mockResolvedValue(true),
        },
      ),
      "unauthorized",
    );
  });

  it("withdraws cohort requests and limits operator decisions to authorized reviewers", async () => {
    const repo = repository();
    const options = {
      repository: repo,
      authorizeCohortRequester: vi.fn().mockResolvedValue(true),
    };
    await expect(
      withdrawSpaceUseRequestForCohort(
        "space:one",
        "request:one",
        "cohort:one",
        NOW,
        { subjectId: ACTOR.id, now: NOW },
        options,
      ),
    ).resolves.toMatchObject({ status: "cancelled" });

    const wrongCohortRepo = repository({
      decideRequest: vi
        .fn()
        .mockImplementation(async (_spaceId, _requestId, _expected, decide) =>
          decide(request({ requesterId: "cohort:other" })),
        ),
    });
    await rejectsWithCode(
      withdrawSpaceUseRequestForCohort(
        "space:one",
        "request:one",
        "cohort:one",
        NOW,
        { subjectId: ACTOR.id, now: NOW },
        { ...options, repository: wrongCohortRepo },
      ),
      "unauthorized",
    );

    await expect(
      decideSpaceUseRequest(
        "space:one",
        "request:one",
        "accepted",
        { ...context(), expectedRequestUpdatedAt: NOW, response: "Welcome" },
        { repository: repo },
      ),
    ).resolves.toMatchObject({
      status: "accepted",
      operatorResponse: "Welcome",
    });
    await expect(
      listReadableSpaceRequests("space:one", context(), { repository: repo }),
    ).resolves.toHaveLength(1);
  });
});
