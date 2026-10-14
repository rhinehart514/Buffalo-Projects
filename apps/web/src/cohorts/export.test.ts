import { describe, expect, it } from "vitest";

import type { CohortInvitationV1, CohortRecordV1 } from "./contracts";
import { buildCohortExport } from "./export";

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
  nextMeeting: null,
  acceptedSpaceIds: [],
  createdAt: now,
  updatedAt: now,
  revision: 2,
};

const TOKEN_HASH = "TOKEN_HASH_SENTINEL_".padEnd(64, "0");
const invitation: CohortInvitationV1 = {
  schemaVersion: 1,
  id: "invitation:one",
  resourceType: "cohort",
  resourceId: cohort.id,
  tokenHash: TOKEN_HASH,
  invitedAddress: "invitee@example.org",
  intendedRole: "participant",
  inviterSubjectId: "person:convener",
  expiresAt: "2026-09-09T12:00:00.000Z",
  status: "pending",
  acceptedSubjectId: null,
  createdAt: now,
  acceptedAt: null,
  revokedAt: null,
  revision: 1,
};

describe("buildCohortExport", () => {
  it("never includes invitation token digests, even for a convener", () => {
    const exported = buildCohortExport({
      cohort,
      participants: [],
      meetings: [],
      grants: [],
      invitations: [invitation],
      actorSubjectId: "person:convener",
      actorRole: "convener",
      exportedAt: now,
    });

    expect(exported.data.invitations).toEqual([
      {
        id: "invitation:one",
        resourceType: "cohort",
        resourceId: cohort.id,
        invitedAddress: "invitee@example.org",
        intendedRole: "participant",
        expiresAt: "2026-09-09T12:00:00.000Z",
        status: "pending",
        accepted: false,
        createdAt: now,
        acceptedAt: null,
        revokedAt: null,
        revision: 1,
      },
    ]);
    expect(JSON.stringify(exported)).not.toContain("TOKEN_HASH_SENTINEL");
  });
});
