import { describe, expect, it } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

import { createFirestoreFixture } from "../test/firestoreFixture";
import type { OrganizationRecordV1 } from "./contracts";
import {
  ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION,
  ORGANIZATION_INVITATIONS_SUBCOLLECTION,
  ORGANIZATION_REVISIONS_SUBCOLLECTION,
  ORGANIZATION_SLUG_CLAIMS_COLLECTION,
  ORGANIZATION_SOURCES_SUBCOLLECTION,
  ORGANIZATIONS_COLLECTION,
} from "@/organizations/storagePaths";
import {
  createOrganizationRepository,
  FirestoreOrganizationRepository,
  organizationDocumentData,
  organizationFromSnapshot,
  type OrganizationRepositoryMutationOptions,
  OrganizationAlreadyExistsError,
  OrganizationNotFoundError,
  OrganizationRepositoryError,
  OrganizationRevisionConflictError,
} from "./repository";
import {
  ORGANIZATION_ACTOR,
  ORGANIZATION_LATER,
  ORGANIZATION_NOW,
  organizationGrantFixture,
  organizationInvitationFixture,
  organizationRecordFixture,
  organizationResolutionFixture,
  organizationSourceFixture,
} from "./testFixtures";

function command(
  expectedRevision: number,
  overrides: Partial<OrganizationRepositoryMutationOptions> = {},
): OrganizationRepositoryMutationOptions {
  return {
    actorId: ORGANIZATION_ACTOR,
    expectedRevision,
    reason: "Maintain organization record",
    changedFields: ["displayName"],
    ...overrides,
  };
}

function organizationPath(id: string): string {
  return `${ORGANIZATIONS_COLLECTION}/${id}`;
}

function seedOrganization(
  fixture: ReturnType<typeof createFirestoreFixture>,
  record: OrganizationRecordV1 = organizationRecordFixture({ revision: 1 }),
): void {
  fixture.seed(organizationPath(record.id), organizationDocumentData(record));
}

describe("FirestoreOrganizationRepository", () => {
  it("creates, reads, lists, and enforces identity and slug ownership", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture();

    await expect(repository.get("organization:missing")).resolves.toBeNull();
    await expect(repository.getBySlug(" ")).rejects.toMatchObject({
      code: "invalid_record",
    });
    await expect(repository.get(" ")).rejects.toMatchObject({
      code: "invalid_record",
    });

    const created = await repository.create(organization, {
      actorId: ORGANIZATION_ACTOR,
      reason: "Establish source-backed organization",
      requestId: "request/create organization",
      sourceReferences: ["source:one"],
      now: ORGANIZATION_LATER,
    });
    expect(created).toMatchObject({
      id: organization.id,
      revision: 1,
      createdAt: ORGANIZATION_NOW,
      updatedAt: ORGANIZATION_LATER,
    });
    expect(Object.isFrozen(created)).toBe(true);
    expect(fixture.values.get(organizationPath(created.id))).toMatchObject({
      revision: 1,
    });
    expect(
      fixture.values.get(
        `${ORGANIZATION_SLUG_CLAIMS_COLLECTION}/${created.slug}`,
      ),
    ).toMatchObject({ organizationId: created.id });

    await expect(repository.get(created.id)).resolves.toEqual(created);
    await expect(repository.getBySlug(created.slug)).resolves.toEqual(created);
    await expect(repository.list()).resolves.toEqual([created]);
    await expect(
      repository.create(organization, {
        actorId: ORGANIZATION_ACTOR,
        reason: "Retry organization creation",
        now: ORGANIZATION_LATER,
      }),
    ).rejects.toBeInstanceOf(OrganizationAlreadyExistsError);
    await expect(
      repository.create(
        organizationRecordFixture({ id: "organization:other" }),
        {
          actorId: ORGANIZATION_ACTOR,
          reason: "Conflicting slug",
          now: ORGANIZATION_LATER,
        },
      ),
    ).rejects.toMatchObject({ code: "duplicate_slug" });

    const earlier = organizationRecordFixture({
      id: "organization:earlier",
      slug: "earlier-organization",
      displayName: "Earlier Organization",
      revision: 0,
    });
    const earlierCreated = await repository.create(earlier, {
      actorId: ORGANIZATION_ACTOR,
      now: ORGANIZATION_NOW,
    });
    await expect(repository.list()).resolves.toEqual([earlierCreated, created]);

    fixture.seed(
      organizationPath("organization:duplicate"),
      organizationDocumentData(
        organizationRecordFixture({
          id: "organization:duplicate",
          slug: created.slug,
          displayName: "Duplicate Organization",
          revision: 1,
        }),
      ),
    );
    await expect(repository.getBySlug(created.slug)).rejects.toMatchObject({
      code: "duplicate_slug",
    });
  });

  it("normalizes persisted dates and fails closed on malformed records", async () => {
    const fixture = createFirestoreFixture();
    const repository = createOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    fixture.seed(organizationPath(organization.id), {
      ...organizationDocumentData(organization),
      createdAt: new Date(ORGANIZATION_NOW),
      updatedAt: Timestamp.fromDate(new Date(ORGANIZATION_LATER)),
    });

    await expect(repository.get(organization.id)).resolves.toMatchObject({
      createdAt: ORGANIZATION_NOW,
      updatedAt: ORGANIZATION_LATER,
    });

    const missingSnapshot = await fixture.db
      .collection(ORGANIZATIONS_COLLECTION)
      .doc("organization:missing")
      .get();
    expect(organizationFromSnapshot(missingSnapshot)).toBeNull();

    fixture.seed(organizationPath("organization:bad"), {
      ...organizationDocumentData(organization),
      updatedAt: { toDate: () => "not a date" },
    });
    await expect(repository.get("organization:bad")).rejects.toMatchObject({
      code: "invalid_record",
    });

    fixture.seed(organizationPath("organization:malformed"), {
      id: "organization:malformed",
      slug: "malformed-organization",
    });
    await expect(
      repository.get("organization:malformed"),
    ).rejects.toBeInstanceOf(OrganizationRepositoryError);
    await expect(
      repository.get("organization:malformed"),
    ).rejects.toMatchObject({ code: "invalid_record" });
  });

  it("rejects invalid creation inputs and invalid mutation commands", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);

    await expect(
      repository.create(
        organizationRecordFixture({ aliases: ["One Org", "one org"] }),
        { actorId: ORGANIZATION_ACTOR, reason: "Invalid aliases" },
      ),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.create(organizationRecordFixture(), {
        actorId: ORGANIZATION_ACTOR,
        reason: "Invalid timestamp",
        now: "not-a-timestamp",
      }),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.create(organizationRecordFixture(), {
        actorId: " ",
        reason: "Invalid actor",
      }),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.create(organizationRecordFixture(), {
        actorId: ORGANIZATION_ACTOR,
        reason: " ",
      }),
    ).resolves.toMatchObject({ revision: 1 });

    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);
    await expect(
      repository.save(organization, command(-1)),
    ).rejects.toMatchObject({ code: "revision_conflict" });
    await expect(
      repository.save(organization, command(1, { reason: " " })),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.save(organization, command(1, { changedFields: [] })),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.save(
        organizationRecordFixture({
          ...organization,
          revision: 2,
          displayName: "Actor validation",
        }),
        command(1, { actorId: " " }),
      ),
    ).rejects.toMatchObject({ code: "invalid_record" });
    await expect(
      repository.save(
        organizationRecordFixture({ revision: 3 }),
        command(1, { requestId: "request:wrong-revision" }),
      ),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);
  });

  it("saves revisions, handles idempotent retries, and claims changed slugs", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);

    const renamed = organizationRecordFixture({
      ...organization,
      slug: "renamed-organization",
      displayName: "Renamed Organization",
      revision: 2,
      updatedAt: ORGANIZATION_LATER,
    });
    const saved = await repository.save(
      renamed,
      command(1, {
        reason: "Rename organization",
        changedFields: ["displayName", "slug"],
        requestId: "request:rename",
        sourceReferences: ["source:one"],
        now: ORGANIZATION_LATER,
      }),
    );
    expect(saved).toEqual(renamed);
    await expect(repository.getBySlug(organization.slug)).resolves.toBeNull();
    await expect(repository.getBySlug(renamed.slug)).resolves.toEqual(renamed);
    expect(
      fixture.values.has(
        `${ORGANIZATION_SLUG_CLAIMS_COLLECTION}/${organization.slug}`,
      ),
    ).toBe(false);
    await expect(repository.listRevisions(organization.id)).resolves.toEqual([
      expect.objectContaining({
        aggregateRevision: 2,
        requestId: "request:rename",
      }),
    ]);

    await expect(
      repository.save(
        renamed,
        command(1, {
          reason: "Retry rename",
          changedFields: ["displayName", "slug"],
          requestId: "request:rename",
          now: ORGANIZATION_LATER,
        }),
      ),
    ).resolves.toEqual(renamed);
    await expect(
      repository.save(
        organizationRecordFixture({ ...renamed, revision: 3 }),
        command(1, { requestId: "request:different" }),
      ),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);

    const conflicting = organizationRecordFixture({
      id: "organization:two",
      slug: "two-organization",
      displayName: "Two Organization",
      revision: 1,
    });
    seedOrganization(fixture, conflicting);
    fixture.seed(`${ORGANIZATION_SLUG_CLAIMS_COLLECTION}/${conflicting.slug}`, {
      organizationId: conflicting.id,
      claimedAt: ORGANIZATION_NOW,
    });
    await expect(
      repository.save(
        organizationRecordFixture({
          ...renamed,
          slug: conflicting.slug,
          revision: 3,
        }),
        command(2, { requestId: "request:conflict" }),
      ),
    ).rejects.toMatchObject({ code: "duplicate_slug" });
  });

  it("updates authored fields with policy and revision protections", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);

    const updated = await repository.updateAuthoredFields(
      organization.id,
      {
        displayName: "Maintained Organization",
        authoredDescription: null,
      },
      command(1, {
        changedFields: ["authoredDescription", "displayName"],
        now: ORGANIZATION_LATER,
        requestId: "request:fields",
      }),
    );
    expect(updated).toMatchObject({
      displayName: "Maintained Organization",
      authoredDescription: null,
      revision: 2,
      updatedAt: ORGANIZATION_LATER,
    });

    await expect(
      repository.updateAuthoredFields(
        organization.id,
        { displayName: "Retry should be idempotent" },
        command(1, { requestId: "request:fields", now: ORGANIZATION_LATER }),
      ),
    ).resolves.toEqual(updated);
    await expect(
      repository.updateAuthoredFields(
        organization.id,
        { displayName: "Stale" },
        command(1, { requestId: "request:other" }),
      ),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);
    await expect(
      repository.updateAuthoredFields(
        "organization:missing",
        { displayName: "Missing" },
        command(0),
      ),
    ).rejects.toBeInstanceOf(OrganizationNotFoundError);

    await expect(
      repository.updateAuthoredFields(
        organization.id,
        { aliases: ["Maintained Organization"] },
        command(2, { now: ORGANIZATION_LATER }),
      ),
    ).rejects.toMatchObject({ code: "invalid_record" });
  });

  it("persists grants, orders them, and records authority changes", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);
    const owner = organizationGrantFixture();
    const steward = organizationGrantFixture({
      id: "grant:steward",
      subjectId: "person:alpha",
      role: "steward",
    });

    await expect(
      repository.getGrant(organization.id, owner.id),
    ).resolves.toBeNull();
    await expect(repository.listGrants(organization.id)).resolves.toEqual([]);
    await expect(
      repository.upsertGrant(owner, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: -1,
        reason: "Invalid grant command",
      }),
    ).rejects.toMatchObject({ code: "revision_conflict" });
    await expect(
      repository.upsertGrant(owner, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 1,
        reason: " ",
      }),
    ).rejects.toMatchObject({ code: "invalid_record" });
    const first = await repository.upsertGrant(owner, {
      actorId: ORGANIZATION_ACTOR,
      expectedRevision: 1,
      reason: "Grant ownership",
      now: ORGANIZATION_LATER,
    });
    expect(first.grant).toMatchObject({ revision: 1, status: "active" });
    expect(first.organization.revision).toBe(2);
    const second = await repository.upsertGrant(steward, {
      actorId: ORGANIZATION_ACTOR,
      expectedRevision: 2,
      reason: "Grant stewardship",
      changedFields: ["grants"],
      now: ORGANIZATION_LATER,
    });
    expect(second.organization.revision).toBe(3);
    await expect(repository.listGrants(organization.id)).resolves.toEqual([
      expect.objectContaining({
        id: steward.id,
        revision: 1,
        updatedAt: ORGANIZATION_LATER,
      }),
      expect.objectContaining({ id: owner.id, revision: 1 }),
    ]);
    await expect(
      repository.getGrant(organization.id, owner.id),
    ).resolves.toMatchObject({ id: owner.id, organizationId: organization.id });
    await expect(
      repository.upsertGrant(owner, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 1,
        reason: "Stale grant",
      }),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);

    const revoked = await repository.revokeGrant(organization.id, owner.id, {
      actorId: ORGANIZATION_ACTOR,
      expectedRevision: 3,
      reason: "Revoke ownership",
      now: ORGANIZATION_LATER,
    });
    expect(revoked.grant).toMatchObject({
      id: owner.id,
      status: "revoked",
      revokedAt: ORGANIZATION_LATER,
      revision: 2,
    });
    await expect(
      repository.revokeGrant(organization.id, "grant:missing", {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 4,
        reason: "Missing grant",
      }),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      repository.revokeGrant(organization.id, owner.id, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 3,
        reason: "Stale revoke",
      }),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);
  });

  it("normalizes and validates child collections at their persistence boundary", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);

    const source = organizationSourceFixture();
    const sourceResult = await repository.saveSourceConnection(source, {
      actorId: ORGANIZATION_ACTOR,
      expectedRevision: 1,
      reason: "Connect source",
      now: ORGANIZATION_LATER,
    });
    expect(sourceResult).toMatchObject({
      organization: { revision: 2 },
      connection: { id: source.id, revision: 1 },
    });
    await expect(
      repository.listSourceConnections(organization.id),
    ).resolves.toEqual([
      expect.objectContaining({ id: source.id, sourceId: source.sourceId }),
    ]);
    await expect(
      repository.saveSourceConnection(source, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 1,
        reason: "Stale source",
      }),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);

    const invitation = organizationInvitationFixture();
    await expect(
      repository.saveInvitation(invitation, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 2,
        reason: "Invite steward",
        now: ORGANIZATION_LATER,
      }),
    ).resolves.toMatchObject({ id: invitation.id, revision: 1 });
    await expect(repository.listInvitations(organization.id)).resolves.toEqual([
      expect.objectContaining({ id: invitation.id }),
    ]);
    await expect(
      repository.saveInvitation(invitation, {
        actorId: ORGANIZATION_ACTOR,
        expectedRevision: 1,
        reason: "Stale invitation",
      }),
    ).rejects.toBeInstanceOf(OrganizationRevisionConflictError);

    fixture.seed(
      `${ORGANIZATIONS_COLLECTION}/${organization.id}/${ORGANIZATION_SOURCES_SUBCOLLECTION}/source:bad`,
      { id: "source:bad", organizationId: organization.id },
    );
    await expect(
      repository.listSourceConnections(organization.id),
    ).rejects.toMatchObject({ code: "invalid_source" });
    fixture.seed(
      `${ORGANIZATIONS_COLLECTION}/${organization.id}/${ORGANIZATION_INVITATIONS_SUBCOLLECTION}/invitation:bad`,
      { id: "invitation:bad", organizationId: organization.id },
    );
    await expect(
      repository.listInvitations(organization.id),
    ).rejects.toMatchObject({ code: "invalid_invitation" });
  });

  it("persists identity resolutions and preserves public projection inputs", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const resolution = organizationResolutionFixture();

    await expect(
      repository.getIdentityResolution(resolution.id),
    ).resolves.toBeNull();
    await expect(repository.listIdentityResolutions()).resolves.toEqual([]);
    await expect(
      repository.saveIdentityResolution(resolution),
    ).resolves.toEqual(resolution);
    await expect(
      repository.getIdentityResolution(resolution.id),
    ).resolves.toEqual(resolution);
    await expect(repository.listIdentityResolutions()).resolves.toEqual([
      resolution,
    ]);

    fixture.seed(
      `${ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION}/resolution:dates`,
      {
        ...resolution,
        id: "resolution:dates",
        evidence: [
          {
            ...resolution.evidence[0],
            observedAt: new Date(ORGANIZATION_LATER),
          },
        ],
        reviewedAt: new Date(ORGANIZATION_LATER),
      },
    );
    await expect(
      repository.getIdentityResolution("resolution:dates"),
    ).resolves.toMatchObject({
      reviewedAt: ORGANIZATION_LATER,
      evidence: [{ observedAt: ORGANIZATION_LATER }],
    });

    fixture.seed(
      `${ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION}/resolution:bad`,
      { id: "resolution:bad", evidence: [] },
    );
    await expect(
      repository.getIdentityResolution("resolution:bad"),
    ).rejects.toMatchObject({ code: "invalid_resolution" });
    fixture.seed(
      `${ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION}/resolution:primitive`,
      {
        ...resolution,
        id: "resolution:primitive",
        evidence: [null],
      },
    );
    await expect(
      repository.getIdentityResolution("resolution:primitive"),
    ).rejects.toMatchObject({ code: "invalid_resolution" });
    fixture.seed(
      `${ORGANIZATION_IDENTITY_RESOLUTIONS_COLLECTION}/resolution:not-array`,
      {
        ...resolution,
        id: "resolution:not-array",
        evidence: "not-an-array",
      },
    );
    await expect(
      repository.getIdentityResolution("resolution:not-array"),
    ).rejects.toMatchObject({ code: "invalid_resolution" });
    await expect(
      repository.saveIdentityResolution({
        ...resolution,
        evidence: [],
      }),
    ).rejects.toThrow();
  });

  it("sorts revisions and rejects malformed revision documents", async () => {
    const fixture = createFirestoreFixture();
    const repository = new FirestoreOrganizationRepository(fixture.db);
    const organization = organizationRecordFixture({ revision: 1 });
    seedOrganization(fixture, organization);
    await repository.save(
      organizationRecordFixture({
        ...organization,
        revision: 2,
        displayName: "Revised Organization",
        updatedAt: ORGANIZATION_LATER,
      }),
      command(1, { now: ORGANIZATION_LATER, requestId: "request:revision" }),
    );
    await expect(repository.listRevisions(organization.id)).resolves.toEqual([
      expect.objectContaining({ aggregateRevision: 2 }),
    ]);

    fixture.seed(
      `${ORGANIZATIONS_COLLECTION}/${organization.id}/${ORGANIZATION_REVISIONS_SUBCOLLECTION}/revision:bad`,
      { id: "revision:bad", organizationId: organization.id },
    );
    await expect(
      repository.listRevisions(organization.id),
    ).rejects.toMatchObject({ code: "invalid_record" });
  });
});
