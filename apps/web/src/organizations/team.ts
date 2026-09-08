import "server-only";

import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  parseOrganizationGrant,
  parseOrganizationInvitation,
} from "./contracts";
import {
  authorizeOrganizationOperation,
  isOrganizationGrantActive,
} from "./policy";
import {
  organizationFromSnapshot,
  parseGrantSnapshot,
  parseInvitationSnapshot,
  ORGANIZATIONS_COLLECTION,
} from "./repository";

import type { NetworkSubject } from "@/lib/networkAuth";
import { adminDb } from "@/services/firebaseAdmin";

const roleSchema = z.enum(["owner", "steward", "viewer"]);
export const teamCommandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("invite"),
      email: z.string().trim().email().max(320),
      role: roleSchema,
      expectedRevision: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("revoke-invitation"),
      invitationId: z
        .string()
        .min(1)
        .max(200)
        .regex(/^[^/]+$/),
      expectedRevision: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("change-role"),
      grantId: z
        .string()
        .min(1)
        .max(200)
        .regex(/^[^/]+$/),
      role: roleSchema,
      expectedRevision: z.number().int().nonnegative(),
    })
    .strict(),
  z
    .object({
      action: z.literal("remove"),
      grantId: z
        .string()
        .min(1)
        .max(200)
        .regex(/^[^/]+$/),
      expectedRevision: z.number().int().nonnegative(),
    })
    .strict(),
]);
export class OrganizationTeamError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function redactOrganizationInvitation(
  invitation: ReturnType<typeof parseOrganizationInvitation>,
) {
  const { tokenHash: _tokenHash, ...safe } = invitation;
  return {
    ...safe,
    state:
      safe.state === "pending" && Date.parse(safe.expiresAt) <= Date.now()
        ? ("expired" as const)
        : safe.state,
  };
}
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
function matchesToken(token: string, hash: string) {
  const a = Buffer.from(digest(token));
  const b = Buffer.from(hash);
  return a.length === b.length && timingSafeEqual(a, b);
}
function requireVerified(subject: NetworkSubject) {
  if (!subject.emailVerified || !subject.email) {
    throw new OrganizationTeamError(
      "Verify your email before managing organization access.",
      403,
    );
  }
}

/** Membership changes and authorization share a transaction, including the last-owner check. */
export function createOrganizationTeam(db: Firestore = adminDb) {
  function orgRef(id: string) {
    if (!id || id.includes("/") || id.length > 240) {
      throw new OrganizationTeamError("Organization unavailable.", 404);
    }
    return db.collection(ORGANIZATIONS_COLLECTION).doc(id);
  }
  async function read(organizationId: string, subject: NetworkSubject) {
    requireVerified(subject);
    const ref = orgRef(organizationId);
    return db.runTransaction(async (tx) => {
      const snapshot = await tx.get(ref);
      const organization = organizationFromSnapshot(snapshot);
      const grantSnapshots = await tx.get(ref.collection("grants"));
      const grants = grantSnapshots.docs
        .map((s) => parseGrantSnapshot(s, organizationId))
        .filter((g) => g !== null);
      const decision = authorizeOrganizationOperation({
        actor: { subjectId: subject.uid, kind: "person" },
        organizationId,
        grants,
        operation: "read",
      });
      if (!organization || !decision.allowed) {
        throw new OrganizationTeamError("Organization unavailable.", 404);
      }
      const canManage = authorizeOrganizationOperation({
        actor: { subjectId: subject.uid, kind: "person" },
        organizationId,
        grants,
        operation: "manage-grants",
      }).allowed;
      const invitations = canManage
        ? (await tx.get(ref.collection("invitations"))).docs.map((s) =>
            redactOrganizationInvitation(
              parseInvitationSnapshot(s, organizationId)!,
            ),
          )
        : [];
      return {
        organization,
        grants: grants.filter((g) => isOrganizationGrantActive(g)),
        invitations,
        canManage,
      };
    });
  }
  async function mutate(
    organizationId: string,
    subject: NetworkSubject,
    command: z.infer<typeof teamCommandSchema>,
  ) {
    requireVerified(subject);
    const ref = orgRef(organizationId);
    const token = randomBytes(32).toString("base64url");
    const invitationId = randomUUID();
    return db.runTransaction(async (tx) => {
      const organization = organizationFromSnapshot(await tx.get(ref));
      const grantSnapshots = await tx.get(ref.collection("grants"));
      const grants = grantSnapshots.docs
        .map((s) => parseGrantSnapshot(s, organizationId))
        .filter((g) => g !== null);
      if (
        !organization ||
        !authorizeOrganizationOperation({
          actor: { subjectId: subject.uid, kind: "person" },
          organizationId,
          grants,
          operation: "manage-grants",
        }).allowed
      ) {
        throw new OrganizationTeamError("Organization unavailable.", 404);
      }
      if (organization.revision !== command.expectedRevision) {
        throw new OrganizationTeamError(
          "Your team changed. Reload before trying again.",
          409,
        );
      }
      const now = new Date().toISOString();
      let invitation;
      if (command.action === "invite") {
        if (command.email.toLowerCase() === subject.email) {
          throw new OrganizationTeamError(
            "You already belong to this organization.",
            400,
          );
        }
        const pending = await tx.get(ref.collection("invitations"));
        if (
          pending.docs.some((s) => {
            const i = parseInvitationSnapshot(s, organizationId);
            return (
              i &&
              i.invitedAddress.toLowerCase() === command.email.toLowerCase() &&
              i.state === "pending" &&
              Date.parse(i.expiresAt) > Date.now()
            );
          })
        ) {
          throw new OrganizationTeamError(
            "An invitation for this email is already pending. Cancel it before creating another.",
            409,
          );
        }
        invitation = parseOrganizationInvitation({
          schemaVersion: 1,
          id: invitationId,
          organizationId,
          intendedRole: command.role,
          invitedAddress: command.email.toLowerCase(),
          inviterId: subject.uid,
          tokenHash: digest(token),
          expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
          acceptedSubjectId: null,
          state: "pending",
          createdAt: now,
          updatedAt: now,
          revision: 1,
        });
        tx.create(ref.collection("invitations").doc(invitationId), invitation);
      } else if (command.action === "revoke-invitation") {
        const invitationRef = ref
          .collection("invitations")
          .doc(command.invitationId);
        const snapshot = await tx.get(invitationRef);
        if (!snapshot.exists) {
          throw new OrganizationTeamError("Invitation unavailable.", 404);
        }
        const current = parseInvitationSnapshot(snapshot, organizationId);
        if (!current) {
          throw new OrganizationTeamError("Invitation unavailable.", 404);
        }
        if (current.state !== "pending") {
          throw new OrganizationTeamError(
            "This invitation is no longer pending.",
            409,
          );
        }
        tx.update(invitationRef, {
          state: "revoked",
          updatedAt: now,
          revision: current.revision + 1,
        });
      } else {
        const grant = grants.find(
          (g) => g.id === command.grantId && isOrganizationGrantActive(g),
        );
        if (!grant) {
          throw new OrganizationTeamError("Member unavailable.", 404);
        }
        if (
          grant.role === "owner" &&
          (command.action === "remove" || command.role !== "owner") &&
          !grants.some(
            (g) =>
              g.id !== grant.id &&
              g.subjectKind === "person" &&
              g.role === "owner" &&
              isOrganizationGrantActive(g),
          )
        ) {
          throw new OrganizationTeamError(
            "Add another owner before removing or changing the last owner.",
            409,
          );
        }
        tx.update(ref.collection("grants").doc(grant.id), {
          ...(command.action === "remove"
            ? { status: "revoked", revokedAt: now }
            : { role: command.role }),
          updatedAt: now,
          revision: grant.revision + 1,
        });
      }
      tx.update(ref, { revision: organization.revision + 1, updatedAt: now });
      tx.set(
        ref.collection("revisions").doc(`team-${organization.revision + 1}`),
        {
          schemaVersion: 1,
          id: `team-${organization.revision + 1}`,
          organizationId,
          aggregateRevision: organization.revision + 1,
          actorId: subject.uid,
          reason: command.action,
          changedFields: ["team"],
          requestId: null,
          sourceReferences: [],
          occurredAt: now,
        },
      );
      return {
        revision: organization.revision + 1,
        ...(invitation
          ? { invitation: redactOrganizationInvitation(invitation), token }
          : {}),
      };
    });
  }
  async function invitation(
    organizationId: string,
    invitationId: string,
    token: string,
    subject: NetworkSubject,
    accept: boolean,
  ) {
    requireVerified(subject);
    if (
      !/^[a-zA-Z0-9_-]{43}$/.test(token) ||
      !invitationId ||
      invitationId.includes("/")
    ) {
      throw new OrganizationTeamError("Invitation unavailable.", 404);
    }
    const ref = orgRef(organizationId);
    return db.runTransaction(async (tx) => {
      const organization = organizationFromSnapshot(await tx.get(ref));
      const invitationRef = ref.collection("invitations").doc(invitationId);
      const snapshot = await tx.get(invitationRef);
      if (!organization || !snapshot.exists) {
        throw new OrganizationTeamError("Invitation unavailable.", 404);
      }
      const current = parseInvitationSnapshot(snapshot, organizationId);
      if (!current) {
        throw new OrganizationTeamError("Invitation unavailable.", 404);
      }
      if (!matchesToken(token, current.tokenHash)) {
        throw new OrganizationTeamError("Invitation unavailable.", 404);
      }
      if (current.invitedAddress.toLowerCase() !== subject.email) {
        throw new OrganizationTeamError(
          "Sign in with the email address this invitation was created for.",
          403,
        );
      }
      if (
        current.state === "accepted" &&
        current.acceptedSubjectId === subject.uid
      ) {
        const active = (await tx.get(ref.collection("grants"))).docs
          .map((snapshot) => parseGrantSnapshot(snapshot, organizationId))
          .find(
            (grant) =>
              grant &&
              grant.subjectId === subject.uid &&
              grant.subjectKind === "person" &&
              isOrganizationGrantActive(grant),
          );
        if (!active) {
          throw new OrganizationTeamError(
            "Your access has ended. Ask an owner for a new invitation.",
            410,
          );
        }
        return {
          organizationName: organization.displayName,
          role: active.role,
          accepted: true,
        };
      }
      if (
        current.state !== "pending" ||
        Date.parse(current.expiresAt) <= Date.now()
      ) {
        throw new OrganizationTeamError(
          "This invitation has expired or was cancelled. Ask an owner for a new one.",
          410,
        );
      }
      if (!accept) {
        return {
          organizationName: organization.displayName,
          role: current.intendedRole,
          accepted: false,
        };
      }
      const grants = (await tx.get(ref.collection("grants"))).docs
        .map((s) => parseGrantSnapshot(s, organizationId))
        .filter((g) => g !== null);
      if (
        !authorizeOrganizationOperation({
          actor: { subjectId: current.inviterId, kind: "person" },
          organizationId,
          grants,
          operation: "manage-grants",
        }).allowed
      ) {
        throw new OrganizationTeamError(
          "The person who invited you no longer manages access. Ask a current owner for an invitation.",
          410,
        );
      }
      const existing = grants.find(
        (g) => g.subjectId === subject.uid && g.subjectKind === "person",
      );
      const now = new Date().toISOString();
      // Accepting a stale invitation never changes an existing active member's role.
      if (!existing || !isOrganizationGrantActive(existing)) {
        const id =
          existing?.id ??
          `person-${createHash("sha256").update(subject.uid).digest("hex")}`;
        const grant = parseOrganizationGrant({
          schemaVersion: 1,
          id,
          organizationId,
          subjectId: subject.uid,
          subjectKind: "person",
          role: current.intendedRole,
          issuerId: current.inviterId,
          status: "active",
          effectiveAt: now,
          expiresAt: null,
          revokedAt: null,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          revision: (existing?.revision ?? 0) + 1,
        });
        tx.set(ref.collection("grants").doc(id), grant);
      }
      tx.update(invitationRef, {
        state: "accepted",
        acceptedSubjectId: subject.uid,
        updatedAt: now,
        revision: current.revision + 1,
      });
      tx.update(ref, { revision: organization.revision + 1, updatedAt: now });
      tx.set(
        ref.collection("revisions").doc(`team-${organization.revision + 1}`),
        {
          schemaVersion: 1,
          id: `team-${organization.revision + 1}`,
          organizationId,
          aggregateRevision: organization.revision + 1,
          actorId: subject.uid,
          reason: "Accepted team invitation",
          changedFields: ["team"],
          requestId: null,
          sourceReferences: [],
          occurredAt: now,
        },
      );
      return {
        organizationName: organization.displayName,
        role:
          existing && isOrganizationGrantActive(existing)
            ? existing.role
            : current.intendedRole,
        accepted: true,
      };
    });
  }
  return { read, mutate, invitation };
}
