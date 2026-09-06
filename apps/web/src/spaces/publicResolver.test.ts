import { describe, expect, it, vi } from "vitest";

import type { SpaceGrantV1, SpaceRecordV1 } from "./contracts";
import {
  listPublicSpaceProjections,
  resolvePublicSpaceProjection,
} from "./publicResolver";

const now = "2026-09-02T12:00:00.000Z";
const operator = {
  kind: "organization" as const,
  id: "organization:operator",
  label: "Operator",
};
const record: SpaceRecordV1 = {
  schemaVersion: 1,
  id: "space:river-room",
  slug: "river-room",
  displayName: "River Room",
  placeId: "place:river-room",
  lifecycle: "active",
  operatorOrganizationIds: [operator.id],
  authoredDescription: "A room managed by its operator.",
  canonicalWebsite: null,
  publicAccessSummary: "Request access from the operator.",
  publicCapabilities: [],
  publicAvailability: null,
  cohortRequests: "open",
  allowedEmbedOrigins: ["https://operator.example"],
  createdAt: now,
  updatedAt: now,
  revision: 4,
  operatorAcceptances: [
    { organizationId: operator.id, acceptedBy: operator, acceptedAt: now },
  ],
  fieldAttributions: [
    { field: "displayName", author: operator, effectiveAt: now },
    { field: "authoredDescription", author: operator, effectiveAt: now },
    { field: "publicAccessSummary", author: operator, effectiveAt: now },
  ],
};
const grant: SpaceGrantV1 = {
  schemaVersion: 1,
  id: "space-grant:operator-manager",
  spaceId: record.id,
  subjectId: "person:manager",
  subjectKind: "person",
  role: "manager",
  status: "active",
  issuedBy: operator,
  createdAt: now,
  updatedAt: now,
  expiresAt: null,
};

function repository(value: SpaceRecordV1 | null) {
  return {
    get: vi.fn().mockResolvedValue(value),
    getBySlug: vi.fn().mockResolvedValue(value),
    list: vi.fn().mockResolvedValue(value ? [value] : []),
    listGrants: vi.fn().mockResolvedValue([grant]),
  };
}

describe("persisted public Space resolver", () => {
  it("publishes an active persisted Space only through its Place and operator evidence", async () => {
    const projection = await resolvePublicSpaceProjection(record.slug, {
      repository: repository(record),
      resolvePlace: async () => ({ id: record.placeId, label: "River Room" }),
      resolveOrganization: async () => ({
        id: operator.id,
        name: operator.label,
      }),
    });

    expect(projection).toMatchObject({
      id: record.id,
      slug: record.slug,
      lifecycle: "active",
      place: { id: record.placeId },
      operatorOrganizations: [{ id: operator.id }],
    });
  });

  it("hydrates the operator through the canonical Organization read by default", async () => {
    const organization = {
      schemaVersion: 1 as const,
      id: operator.id,
      slug: "operator",
      displayName: "Canonical Operator",
      aliases: [],
      identityState: "reviewed" as const,
      lifecycle: "active" as const,
      stewardship: "stewarded" as const,
      canonicalWebsite: "https://operator.example",
      authoredDescription: "The operator record.",
      authoredLinks: [],
      createdAt: now,
      updatedAt: now,
      revision: 1,
    };
    const projection = await resolvePublicSpaceProjection(record.slug, {
      repository: repository(record),
      organizationRepository: {
        get: async () => organization,
        getBySlug: async () => organization,
      },
      resolvePlace: async () => ({ id: record.placeId, label: "River Room" }),
    });

    expect(projection?.operatorOrganizations).toEqual([
      { id: operator.id, name: "Canonical Operator" },
    ]);
  });

  it("does not expose a persisted draft through any public read", async () => {
    const draft = { ...record, lifecycle: "draft" as const };
    const projection = await resolvePublicSpaceProjection(draft.id, {
      repository: repository(draft),
      resolvePlace: async () => ({ id: draft.placeId, label: "River Room" }),
      resolveOrganization: async () => ({
        id: operator.id,
        name: operator.label,
      }),
    });

    expect(projection).toBeNull();
  });

  it("fails closed when a persisted Space names an unsupported Place", async () => {
    const projection = await resolvePublicSpaceProjection(record.id, {
      repository: repository(record),
      resolvePlace: async () => null,
      resolveOrganization: async () => ({
        id: operator.id,
        name: operator.label,
      }),
    });

    expect(projection).toBeNull();
  });

  it("returns the checked-in fallback when a list read never settles", async () => {
    const never = new Promise<readonly SpaceRecordV1[]>(() => undefined);
    const projections = await listPublicSpaceProjections({
      repository: {
        ...repository(null),
        list: vi.fn(() => never),
      },
      readDeadlineMs: 5,
    });

    expect(projections).toEqual([]);
  });

  it("returns without hanging when record or grant reads never settle", async () => {
    const neverRecord = new Promise<SpaceRecordV1 | null>(() => undefined);
    const missing = await resolvePublicSpaceProjection("missing-space", {
      repository: {
        ...repository(null),
        get: vi.fn(() => neverRecord),
      },
      readDeadlineMs: 5,
    });
    const neverGrants = new Promise<readonly SpaceGrantV1[]>(() => undefined);
    const unpublished = await resolvePublicSpaceProjection(record.slug, {
      repository: {
        ...repository(record),
        listGrants: vi.fn(() => neverGrants),
      },
      resolvePlace: async () => ({ id: record.placeId, label: "River Room" }),
      resolveOrganization: async () => ({
        id: operator.id,
        name: operator.label,
      }),
      readDeadlineMs: 5,
    });

    expect(missing).toBeNull();
    expect(unpublished).toBeNull();
  });

  it("bounds operator evidence reads before failing closed", async () => {
    const neverOperator = new Promise<null>(() => undefined);
    const projection = await resolvePublicSpaceProjection(record.slug, {
      repository: repository(record),
      resolvePlace: async () => ({ id: record.placeId, label: "River Room" }),
      resolveOrganization: async () => neverOperator,
      readDeadlineMs: 5,
    });

    expect(projection).toBeNull();
  });
});
