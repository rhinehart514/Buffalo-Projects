import { describe, expect, it, vi } from "vitest";

import {
  findPublicOrganization,
  listPublicOrganizationProjections,
  type OrganizationPublicRepository,
} from "./capabilities";
import {
  loadOrganizationPublicSnapshot,
  organizationSnapshotReads,
} from "./publicSnapshot";
import {
  ORGANIZATION_NOW,
  organizationRecordFixture,
  organizationSourceFixture,
} from "@/organizationRecord/testFixtures";

const options = {
  generatedAt: ORGANIZATION_NOW,
  readers: { listJobs: () => [], listEvents: () => [] },
};

describe("Organization public snapshot", () => {
  it("projects the same public Organization as the direct repository", async () => {
    const organization = organizationRecordFixture();
    const source = organizationSourceFixture();
    const direct: OrganizationPublicRepository = {
      get: vi.fn().mockResolvedValue(organization),
      getBySlug: vi.fn().mockResolvedValue(organization),
      list: vi.fn().mockResolvedValue([organization]),
      listIdentityResolutions: vi.fn().mockResolvedValue([]),
      listSourceConnections: vi.fn().mockResolvedValue([source]),
    };
    const snapshot = organizationSnapshotReads({
      records: [organization],
      resolutions: [],
      sources: { [organization.id]: [source] },
      malformedSourceOrganizationIds: [],
    });

    for (const identifier of [organization.id, organization.slug]) {
      const [fromDirect, fromSnapshot] = await Promise.all([
        findPublicOrganization({ idOrSlug: identifier }, direct, options),
        findPublicOrganization({ idOrSlug: identifier }, snapshot, options),
      ]);
      expect(fromSnapshot).toEqual(fromDirect);
      expect(fromSnapshot.found).toBe(true);
    }
    expect(await listPublicOrganizationProjections(snapshot, options)).toEqual(
      await listPublicOrganizationProjections(direct, options),
    );
  });

  it("keeps a withdrawn Organization hidden", async () => {
    const organization = organizationRecordFixture({ lifecycle: "closed" });
    const snapshot = organizationSnapshotReads({
      records: [organization],
      resolutions: [],
      sources: {},
      malformedSourceOrganizationIds: [],
    });

    await expect(
      findPublicOrganization(
        { idOrSlug: organization.slug },
        snapshot,
        options,
      ),
    ).resolves.toEqual({ found: false, projection: null });
    await expect(
      listPublicOrganizationProjections(snapshot, options),
    ).resolves.toEqual([]);
  });

  it("fails reads the direct repository would fail", async () => {
    const first = organizationRecordFixture();
    const duplicate = organizationRecordFixture({ id: "other-organization" });
    const snapshot = organizationSnapshotReads({
      records: [first, duplicate],
      resolutions: [],
      sources: {},
      malformedSourceOrganizationIds: [first.id],
    });

    await expect(snapshot.getBySlug(first.slug)).rejects.toMatchObject({
      code: "duplicate_slug",
    });
    await expect(
      snapshot.listSourceConnections(first.id),
    ).rejects.toMatchObject({ code: "invalid_source" });
    await expect(snapshot.listSourceConnections(duplicate.id)).resolves.toEqual(
      [],
    );
  });

  it("reads sources once when the repository can batch them", async () => {
    const organization = organizationRecordFixture();
    const repository = {
      list: vi.fn().mockResolvedValue([organization]),
      listIdentityResolutions: vi.fn().mockResolvedValue([]),
      listSourceConnections: vi.fn(),
      listAllSourceConnections: vi.fn().mockResolvedValue({
        sources: { [organization.id]: [] },
        malformedOrganizationIds: [],
      }),
    };

    const snapshot = await loadOrganizationPublicSnapshot(repository);

    expect(snapshot.records).toEqual([organization]);
    expect(repository.listAllSourceConnections).toHaveBeenCalledTimes(1);
    expect(repository.listSourceConnections).not.toHaveBeenCalled();
  });
});
