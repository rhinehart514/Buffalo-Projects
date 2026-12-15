import { describe, expect, it, vi } from "vitest";

import {
  NetworkIdentityDeletionOwnershipError,
  preflightNetworkIdentityDeletion,
  revokeAndLeaveNetworkIdentities,
  type NetworkGrantIdentity,
  type NetworkIdentityDeletionPlan,
  type NetworkIdentityDeletionStore,
  type NetworkParticipantIdentity,
} from "@/publicData/networkIdentityDeletion";

const NOW = "2026-09-02T12:00:00.000Z";

function grant(
  resourceType: NetworkGrantIdentity["resourceType"],
  resourceId: string,
  subjectId: string,
  role: string,
  overrides: Partial<NetworkGrantIdentity> = {},
): NetworkGrantIdentity {
  const grantId = `${subjectId}-${role}`;
  return {
    resourceType,
    resourceId,
    grantId,
    ref: {
      path: `${resourceType}sV2/${resourceId}/grants/${grantId}`,
    } as NetworkGrantIdentity["ref"],
    subjectId,
    role,
    status: "active",
    effectiveAt: "2026-01-01T00:00:00.000Z",
    expiresAt: null,
    revision: resourceType === "space" ? null : 1,
    ...overrides,
  };
}

function participant(): NetworkParticipantIdentity {
  return {
    resourceId: "cohort-1",
    participantId: "participant-1",
    ref: {
      path: "cohortsV2/cohort-1/participants/participant-1",
    } as NetworkParticipantIdentity["ref"],
    subjectId: "person-1",
    role: "participant",
    status: "active",
    revision: 1,
  };
}

function storeFor(
  subjectGrants: NetworkGrantIdentity[],
  resourceGrants: NetworkGrantIdentity[] = subjectGrants,
  participants: NetworkParticipantIdentity[] = [],
) {
  const forgetHistory = vi.fn(async () => 3);
  const apply = vi.fn(async (plan: NetworkIdentityDeletionPlan) => ({
    grantsDeleted: plan.grants.length,
    participantsDeleted: plan.participants.length,
    aggregatesRevised: new Set([
      ...plan.grants.map((item) => `${item.resourceType}:${item.resourceId}`),
      ...plan.participants.map((item) => `cohort:${item.resourceId}`),
    ]).size,
  }));
  const store: NetworkIdentityDeletionStore = {
    async listGrants() {
      return subjectGrants;
    },
    async listParticipants() {
      return participants;
    },
    async listResourceGrants(type, id) {
      return resourceGrants.filter(
        (item) => item.resourceType === type && item.resourceId === id,
      );
    },
    forgetHistory,
    apply,
  };
  return { store, apply, forgetHistory };
}

describe("network identity deletion authority gate", () => {
  it.each([
    ["organization", "owner", "organization-owner-transfer-required", "owner"],
    ["space", "owner", "space-operator-transfer-required", "owner-or-manager"],
    [
      "space",
      "manager",
      "space-operator-transfer-required",
      "owner-or-manager",
    ],
    ["cohort", "convener", "cohort-convener-transfer-required", "convener"],
  ] as const)(
    "blocks deletion of the last %s %s before any mutation",
    async (resourceType, role, code, requiredRole) => {
      const ownGrant = grant(
        resourceType,
        `${resourceType}-1`,
        "person-1",
        role,
      );
      const { store, apply } = storeFor([ownGrant]);

      const error = await preflightNetworkIdentityDeletion("person-1", {
        store,
        now: NOW,
      }).catch((cause: unknown) => cause);

      expect(error).toBeInstanceOf(NetworkIdentityDeletionOwnershipError);
      expect((error as NetworkIdentityDeletionOwnershipError).blockers).toEqual(
        [
          {
            code,
            resourceType,
            resourceId: `${resourceType}-1`,
            currentRole: role,
            requiredRole,
          },
        ],
      );
      expect(apply).not.toHaveBeenCalled();
    },
  );

  it("requires another active qualified authority, not merely another grant", async () => {
    const owner = grant("organization", "org-1", "person-1", "owner");
    const steward = grant("organization", "org-1", "person-2", "steward");
    const { store } = storeFor([owner], [owner, steward]);
    await expect(
      preflightNetworkIdentityDeletion("person-1", { store, now: NOW }),
    ).rejects.toBeInstanceOf(NetworkIdentityDeletionOwnershipError);
  });

  it("does not count revoked, expired, or not-yet-effective authorities", async () => {
    const manager = grant("space", "space-1", "person-1", "manager");
    const alternatives = [
      grant("space", "space-1", "person-2", "owner", { status: "revoked" }),
      grant("space", "space-1", "person-3", "manager", { expiresAt: NOW }),
      grant("space", "space-1", "person-4", "owner", {
        effectiveAt: "2027-01-01T00:00:00.000Z",
      }),
    ];
    const { store } = storeFor([manager], [manager, ...alternatives]);
    await expect(
      preflightNetworkIdentityDeletion("person-1", { store, now: NOW }),
    ).rejects.toBeInstanceOf(NetworkIdentityDeletionOwnershipError);
  });

  it("allows transfer to another qualified authority and applies one checked plan", async () => {
    const owner = grant("organization", "org-1", "person-1", "owner");
    const successor = grant("organization", "org-1", "person-2", "owner");
    const { store, apply, forgetHistory } = storeFor(
      [owner],
      [owner, successor],
      [participant()],
    );

    await expect(
      revokeAndLeaveNetworkIdentities("person-1", { store, now: NOW }),
    ).resolves.toEqual({
      grantsDeleted: 1,
      participantsDeleted: 1,
      aggregatesRevised: 2,
      entriesAnonymized: 3,
    });
    expect(apply).toHaveBeenCalledOnce();
    // History is cleaned while the grants it is found through still exist.
    expect(forgetHistory).toHaveBeenCalledWith("person-1", ["org-1"]);
    expect(forgetHistory.mock.invocationCallOrder[0]).toBeLessThan(
      apply.mock.invocationCallOrder[0]!,
    );
    expect(apply.mock.calls[0]?.[0]).toMatchObject({
      subjectId: "person-1",
      checkedAt: NOW,
    });
  });

  it("rejects a plan belonging to a different subject without applying it", async () => {
    const { store, apply } = storeFor([]);
    await expect(
      revokeAndLeaveNetworkIdentities("person-1", {
        store,
        plan: {
          subjectId: "person-2",
          checkedAt: NOW,
          grants: [],
          participants: [],
        },
      }),
    ).rejects.toThrow("different subject");
    expect(apply).not.toHaveBeenCalled();
  });
});
