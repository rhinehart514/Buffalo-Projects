import type {
  SpaceAuthor,
  SpaceGrantV1,
  SpaceRecordV1,
  SpaceUseRequestV1,
} from "./contracts";

export const SPACE_NOW = "2026-09-02T12:00:00.000Z";
export const SPACE_OPERATOR: SpaceAuthor = {
  kind: "organization",
  id: "organization:operator",
  label: "Operator",
};
export const SPACE_ACTOR: SpaceAuthor = {
  kind: "person",
  id: "person:manager",
  label: "Manager",
};

export function spaceRecordFixture(
  overrides: Partial<SpaceRecordV1> = {},
): SpaceRecordV1 {
  return {
    schemaVersion: 1,
    id: "space:one",
    slug: "one-space",
    displayName: "One Space",
    placeId: "place:one",
    lifecycle: "active",
    operatorOrganizationIds: [SPACE_OPERATOR.id],
    authoredDescription: "A room managed by its operator.",
    canonicalWebsite: "https://space.example",
    publicAccessSummary: "Request access from the operator.",
    publicCapabilities: [
      {
        id: "capability:desk",
        name: "Working desks",
        description: "Desk space for active Projects.",
        author: SPACE_OPERATOR,
        effectiveAt: SPACE_NOW,
      },
    ],
    publicAvailability: null,
    cohortRequests: "open",
    allowedEmbedOrigins: [],
    createdAt: SPACE_NOW,
    updatedAt: SPACE_NOW,
    revision: 1,
    operatorAcceptances: [],
    fieldAttributions: [],
    ...overrides,
  };
}

export function spaceGrantFixture(
  overrides: Partial<SpaceGrantV1> = {},
): SpaceGrantV1 {
  return {
    schemaVersion: 1,
    id: "grant:manager",
    spaceId: "space:one",
    subjectId: SPACE_ACTOR.id,
    subjectKind: "person",
    role: "manager",
    status: "active",
    issuedBy: SPACE_OPERATOR,
    createdAt: SPACE_NOW,
    updatedAt: SPACE_NOW,
    expiresAt: null,
    revokedAt: null,
    ...overrides,
  };
}

export function spaceRequestFixture(
  overrides: Partial<SpaceUseRequestV1> = {},
): SpaceUseRequestV1 {
  return {
    schemaVersion: 1,
    id: "request:one",
    spaceId: "space:one",
    requesterId: "cohort:one",
    requesterKind: "cohort",
    requestedStartsAt: "2030-01-01T10:00:00.000Z",
    requestedEndsAt: "2030-01-01T12:00:00.000Z",
    approximateGroupSize: 8,
    purposeSummary: "Continue working together",
    accessNeeds: null,
    equipmentNeeds: null,
    contact: "cohort convener",
    status: "requested",
    createdAt: SPACE_NOW,
    updatedAt: SPACE_NOW,
    expiresAt: null,
    operatorResponse: null,
    conditions: null,
    ...overrides,
  };
}
