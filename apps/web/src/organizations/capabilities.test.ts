import { describe, expect, it, vi } from "vitest";

import {
  EVENT_SOURCE_RECORDS,
  EVENTS_SOURCE_GENERATED_AT,
} from "@/events/bundledEvents";
import { normalizeEventRecord } from "@/events/pipeline";
import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

import {
  findPublicOrganization,
  findOrganization,
  listPublicOrganizationProjections,
  type OrganizationPublicRepository,
} from "./capabilities";
import {
  ORGANIZATION_NOW,
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizationRecord/testFixtures";
import { derivePublicOrganizations } from "./publicIndex";
import { organizationReaders } from "./publicReaders";
import { BUNDLED_JOBS, bundledEventContext } from "@/test/publishedReads";

function organizationRepositoryFixture(
  repository: OrganizationPublicRepository,
): OrganizationPublicRepository {
  return repository;
}

describe("Organization public capability", () => {
  it("keeps source-backed Organizations readable after a successful canonical miss", async () => {
    const expected = derivePublicOrganizations({
      readers: organizationReaders(BUNDLED_JOBS, bundledEventContext()),
    })[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error(
        "Expected current Jobs or Events to name an Organization",
      );
    }
    const repository: OrganizationPublicRepository = {
      get: async () => null,
      getBySlug: async () => null,
    };

    const result = await findPublicOrganization(
      { idOrSlug: expected.slug },
      repository,
      { generatedAt: ORGANIZATION_NOW },
    );

    expect(result).toMatchObject({
      found: true,
      projection: {
        organization: {
          id: expected.id,
          slug: expected.slug,
          stewardship: "unclaimed",
        },
      },
    });
  });

  it("surfaces a canonical read failure instead of bypassing publication state", async () => {
    const expected = derivePublicOrganizations({
      readers: organizationReaders(BUNDLED_JOBS, bundledEventContext()),
    })[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error(
        "Expected current Jobs or Events to name an Organization",
      );
    }
    const unavailableRepository = organizationRepositoryFixture({
      get: async () => {
        throw new Error("Firestore unavailable");
      },
      getBySlug: async () => {
        throw new Error("Firestore unavailable");
      },
    });

    await expect(
      findPublicOrganization(
        { idOrSlug: expected.slug },
        unavailableRepository,
        { generatedAt: "2026-09-02T12:00:00.000Z" },
      ),
    ).rejects.toMatchObject({
      code: "repository_error",
      details: { cause: "failed" },
      cause: new Error("Firestore unavailable"),
    });
  });

  it("surfaces a canonical read timeout instead of bypassing publication state", async () => {
    const expected = derivePublicOrganizations({
      readers: organizationReaders(BUNDLED_JOBS, bundledEventContext()),
    })[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a source-backed Organization fixture");
    }
    const never = new Promise<null>(() => undefined);
    const repository = organizationRepositoryFixture({
      get: () => never,
      getBySlug: () => never,
    });

    await expect(
      findPublicOrganization(
        { idOrSlug: expected.slug },
        repository,
        { generatedAt: "2026-09-02T12:00:00.000Z" },
        5,
      ),
    ).rejects.toMatchObject({ code: "repository_error" });
  });

  it("hydrates authored fields and connected Sources from the canonical record", async () => {
    const organization = organizationRecordFixture({
      authoredDescription: "Maintained by its steward.",
      canonicalWebsite: "https://canonical.example",
    });
    const source = organizationSourceFixture({
      organizationId: organization.id,
      sourceId: "source:canonical",
      canonicalUrl: "https://canonical.example/source",
      sourceOwnerName: "Canonical source",
    });
    const repository: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(organization),
      getBySlug: vi.fn().mockResolvedValue(organization),
      listIdentityResolutions: vi.fn().mockResolvedValue([]),
      listSourceConnections: vi.fn().mockResolvedValue([source]),
    };

    const result = await findPublicOrganization(
      { idOrSlug: organization.slug },
      repository,
      { generatedAt: ORGANIZATION_NOW },
    );

    expect(result).toMatchObject({
      found: true,
      projection: {
        organization: {
          id: organization.id,
          authoredDescription: "Maintained by its steward.",
          canonicalWebsite: "https://canonical.example",
        },
        sources: [
          {
            sourceId: "source:canonical",
            ownerName: "Canonical source",
            canonicalUrl: "https://canonical.example/source",
            status: "connected",
          },
        ],
      },
    });
    expect(repository.listIdentityResolutions).toHaveBeenCalledTimes(1);
    expect(repository.listSourceConnections).toHaveBeenCalledWith(
      organization.id,
    );
  });

  it("keeps a canonical non-public Organization hidden instead of falling back to a duplicate", async () => {
    const organization = organizationRecordFixture({
      lifecycle: "closed",
      stewardship: "unclaimed",
    });
    const repository: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(organization),
      getBySlug: vi.fn().mockResolvedValue(organization),
    };

    await expect(
      findPublicOrganization({ idOrSlug: organization.slug }, repository),
    ).resolves.toEqual({ found: false, projection: null });
  });

  it("propagates canonical child-read failures instead of changing public associations", async () => {
    const organization = organizationRecordFixture();
    const repository: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(organization),
      getBySlug: vi.fn().mockResolvedValue(organization),
      listIdentityResolutions: vi.fn().mockRejectedValue(new Error("offline")),
    };

    await expect(
      findPublicOrganization({ idOrSlug: organization.id }, repository),
    ).rejects.toMatchObject({ code: "repository_error" });
  });

  it("merges canonical public records ahead of source-derived migration records", async () => {
    const organization = organizationRecordFixture({
      authoredDescription: "The canonical description.",
    });
    const repository: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(organization),
      getBySlug: vi.fn().mockResolvedValue(organization),
      list: vi.fn().mockResolvedValue([organization]),
      listIdentityResolutions: vi.fn().mockResolvedValue([]),
      listSourceConnections: vi.fn().mockResolvedValue([]),
    };

    const projections = await listPublicOrganizationProjections(repository, {
      generatedAt: ORGANIZATION_NOW,
      readers: { listJobs: () => [], listEvents: () => [] },
    });

    expect(projections).toEqual([
      expect.objectContaining({
        organization: expect.objectContaining({
          id: organization.id,
          authoredDescription: "The canonical description.",
        }),
      }),
    ]);
  });

  it("surfaces a canonical list failure instead of restoring source-derived records", async () => {
    const repository: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(null),
      getBySlug: vi.fn().mockResolvedValue(null),
      list: vi.fn().mockRejectedValue(new Error("offline")),
    };

    await expect(
      listPublicOrganizationProjections(
        repository,
        { generatedAt: ORGANIZATION_NOW },
        5,
      ),
    ).rejects.toMatchObject({ code: "repository_error" });
  });
});

describe("slug-shaped organization IDs", () => {
  it.each([findPublicOrganization, findOrganization])(
    "resolves a requested organization by its canonical ID after a slug miss",
    async (find) => {
      const organization = organizationRecordFixture({
        id: "requested-0123456789abcdef01234567",
      });
      const repository: OrganizationPublicRepository = {
        get: vi.fn().mockResolvedValue(organization),
        getBySlug: vi.fn().mockResolvedValue(null),
      };
      const result = await find({ idOrSlug: organization.id }, repository);
      expect(result).toMatchObject({
        found: true,
        projection: { organization: { id: organization.id } },
      });
      expect(repository.get).toHaveBeenCalledWith(organization.id);
    },
  );
  it("keeps an inactive canonical requested record private", async () => {
    const organization = organizationRecordFixture({
      id: "requested-0123456789abcdef01234567",
      lifecycle: "inactive",
    });
    expect(
      await findPublicOrganization(
        { idOrSlug: organization.id },
        {
          get: async () => organization,
          getBySlug: async () => null,
        },
      ),
    ).toEqual({ found: false, projection: null });
  });
});

describe("listing every public Organization", () => {
  const events = EVENT_SOURCE_RECORDS.map((record) =>
    normalizeEventRecord(record, EVENTS_SOURCE_GENERATED_AT),
  );
  const jobs = PUBLISHED_JOBS_SNAPSHOT.jobs.slice(0, 400);
  const emptyStore: OrganizationPublicRepository = {
    get: async () => null,
    getBySlug: async () => null,
    list: async () => [],
    listIdentityResolutions: async () => [],
  };

  it("reads the published jobs and events once, not once per Organization", async () => {
    const listJobs = vi.fn(() => [...jobs]);
    const listEvents = vi.fn(() => [...events]);

    const projections = await listPublicOrganizationProjections(emptyStore, {
      generatedAt: ORGANIZATION_NOW,
      readers: { listJobs, listEvents },
    });

    expect(projections.length).toBeGreaterThan(10);
    expect(listJobs).toHaveBeenCalledTimes(1);
    expect(listEvents).toHaveBeenCalledTimes(1);
  });

  it("gives each Organization the same roles and events as reading it alone", async () => {
    const readers = {
      listJobs: () => [...jobs],
      listEvents: () => [...events],
    };
    const projections = await listPublicOrganizationProjections(emptyStore, {
      generatedAt: ORGANIZATION_NOW,
      readers,
    });

    expect(projections.some((projection) => projection.jobs.length > 0)).toBe(
      true,
    );
    expect(projections.some((projection) => projection.events.length > 0)).toBe(
      true,
    );
    for (const projection of projections) {
      const alone = await findPublicOrganization(
        { idOrSlug: projection.organization.slug },
        { get: async () => null, getBySlug: async () => null },
        { generatedAt: ORGANIZATION_NOW, readers },
      );
      expect(alone.projection).toEqual(projection);
    }
  });
});
