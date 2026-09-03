import { describe, expect, it } from "vitest";

import type {
  SpaceAuthor,
  SpaceGrantV1,
  SpaceRecordV1,
  SpaceUseRequestV1,
} from "./contracts";
import {
  assessSpacePublication,
  assessSpaceUseRequest,
  transitionSpaceLifecycle,
} from "./policy";

const now = "2026-09-02T12:00:00.000Z";
const operator: SpaceAuthor = {
  kind: "organization",
  id: "organization:operator",
  label: "Independent Operator",
};
const manager: SpaceAuthor = {
  kind: "person",
  id: "person:manager",
  label: "Space Manager",
};
const record: SpaceRecordV1 = {
  schemaVersion: 1,
  id: "space:one",
  slug: "one",
  displayName: "One Space",
  placeId: "place:one",
  lifecycle: "draft",
  operatorOrganizationIds: [operator.id],
  authoredDescription: null,
  canonicalWebsite: null,
  publicAccessSummary: null,
  publicCapabilities: [],
  publicAvailability: null,
  cohortRequests: "open",
  allowedEmbedOrigins: [],
  createdAt: now,
  updatedAt: now,
  revision: 1,
  operatorAcceptances: [
    { organizationId: operator.id, acceptedBy: operator, acceptedAt: now },
  ],
  fieldAttributions: [
    { field: "displayName", author: operator, effectiveAt: now },
  ],
};
const grant: SpaceGrantV1 = {
  schemaVersion: 1,
  id: "grant:manager",
  spaceId: record.id,
  subjectId: manager.id,
  subjectKind: "person",
  role: "manager",
  status: "active",
  issuedBy: operator,
  createdAt: now,
  updatedAt: now,
  expiresAt: null,
  revokedAt: null,
};

const request: SpaceUseRequestV1 = {
  schemaVersion: 1,
  id: "request:one",
  spaceId: record.id,
  requesterId: "cohort:one",
  requesterKind: "cohort",
  requestedStartsAt: "2026-09-10T12:00:00.000Z",
  requestedEndsAt: "2026-09-10T14:00:00.000Z",
  approximateGroupSize: 8,
  purposeSummary: "Continue working together",
  accessNeeds: null,
  equipmentNeeds: null,
  contact: "cohort convener",
  status: "requested",
  createdAt: now,
  updatedAt: now,
  expiresAt: null,
  operatorResponse: null,
  conditions: null,
};

describe("Space authority policy", () => {
  it("cannot publish without a resolved canonical Place", () => {
    expect(
      assessSpacePublication(record, { grants: [grant], now }),
    ).toMatchObject({
      ready: false,
      missing: expect.arrayContaining(["canonical Place"]),
    });
    expect(() =>
      transitionSpaceLifecycle(record, "active", { grants: [grant], now }),
    ).toThrow(/canonical Place/);
  });

  it("publishes only after Place, operator acceptance, authorship, and manager authority", () => {
    expect(
      assessSpacePublication(record, {
        placeExists: true,
        grants: [grant],
        now,
      }),
    ).toEqual({ ready: true, missing: [], reasons: [] });
  });

  it("requires an operator invitation when requests are invite-only", () => {
    const active = {
      ...record,
      lifecycle: "active" as const,
      cohortRequests: "invited" as const,
    };
    expect(assessSpaceUseRequest(active, request, { now })).toMatchObject({
      allowed: false,
      missing: expect.arrayContaining(["operator invitation"]),
    });
    expect(
      assessSpaceUseRequest(active, request, { now, invited: true }),
    ).toEqual({ allowed: true, missing: [] });
  });
});
