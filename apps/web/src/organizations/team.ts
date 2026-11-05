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
  sendOrganizationInvitationEmail,
  type InvitationEmailDelivery,
} from "./invitationEmail";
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

import type { NetworkSubject } from "@/lib/http/networkAuth";
import { checkRateLimit } from "@/lib/http/rateLimit";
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
      action: z.literal("resend-invitation"),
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
export function requireVerified(subject: NetworkSubject) {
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
      const managesGrants = authorizeOrganizationOperation({
        actor: { subjectId: subject.uid, kind: "person" },
        organizationId,
        grants,
        operation: "manage-grants",
      }).allowed;
      const canManage =
        managesGrants && subject.emailVerified && Boolean(subject.email);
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
  ): Promise<{
    revision: number;
    invitation?: ReturnType<typeof redactOrganizationInvitation>;
    token?: string;
    emailDelivery?: InvitationEmailDelivery;
  }> {
    requireVerified(subject);
    const ref = orgRef(organizationId);
    const createsInvitation =
      command.action === "invite" || command.action === "resend-invitation";
    if (createsInvitation) {
      const limit = await checkRateLimit(
        "api.organization-invite",
        `${subject.uid}:${organizationId}`,
      );
      if (!limit.allowed) {
        throw new OrganizationTeamError(
          limit.unavailable
            ? "Invitation protection is temporarily unavailable. Try again later."
            : "Too many invitations. Try again later.",
          limit.unavailable ? 503 : 429,
        );
      }
    }
    const token = createsInvitation
      ? randomBytes(32).toString("base64url")
      : "";
    const invitationId = randomUUID();
    const committed = await db.runTransaction(async (tx) => {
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
      if (
        command.action === "invite" ||
        command.action === "resend-invitation"
      ) {
        // Read everything before any writes: resend rotates both records atomically.
        const pending = await tx.get(ref.collection("invitations"));
        const invitations = pending.docs
          .map((s) => parseInvitationSnapshot(s, organizationId))
          .filter((i) => i !== null);
        const previous =
          command.action === "resend-invitation"
            ? invitations.find((i) => i.id === command.invitationId)
            : null;
        if (command.action === "resend-invitation") {
          if (!previous) {
            throw new OrganizationTeamError("Invitation unavailable.", 404);
          }
          if (
            previous.state !== "pending" ||
            Date.parse(previous.expiresAt) <= Date.now()
          ) {
            throw new OrganizationTeamError(
              "This invitation is no longer pending.",
              409,
            );
          }
        }
        const email = (
          command.action === "invite" ? command.email : previous!.invitedAddress
        ).toLowerCase();
        const role =
          command.action === "invite" ? command.role : previous!.intendedRole;
        if (email === subject.email!.toLowerCase()) {
          throw new OrganizationTeamError(
            "You already belong to this organization.",
            400,
          );
        }
        if (
          invitations.some(
            (i) =>
              i.id !== previous?.id &&
              i.invitedAddress.toLowerCase() === email &&
              i.state === "pending" &&
              Date.parse(i.expiresAt) > Date.now(),
          )
        ) {
          throw new OrganizationTeamError(
            "An invitation for this email is already pending. Cancel it before creating another.",
            409,
          );
        }
        if (previous) {
          tx.update(ref.collection("invitations").doc(previous.id), {
            state: "revoked",
            updatedAt: now,
            revision: previous.revision + 1,
          });
        }
        invitation = parseOrganizationInvitation({
          schemaVersion: 1,
          id: invitationId,
          organizationId,
          intendedRole: role,
          invitedAddress: email,
          inviterId: subject.uid,
          tokenHash: digest(token),
          expiresAt: new Date(Date.parse(now) + 7 * 86400000).toISOString(),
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
        organizationName: organization.displayName,
        revision: organization.revision + 1,
        ...(invitation
          ? { invitation: redactOrganizationInvitation(invitation), token }
          : {}),
      };
    });
    const { organizationName, ...result } = committed;
    // Firestore may retry the callback. Send exactly once, after the commit.
    if (result.invitation && result.token) {
      const emailDelivery = await sendOrganizationInvitationEmail({
        organizationName,
        invitation: result.invitation,
        token: result.token,
        inviterEmail: subject.email!,
      });
      return { ...result, emailDelivery };
    }
    return result;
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
