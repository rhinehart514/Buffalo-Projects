// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT INVITE SERVICE
// Resolve and honor legacy Project collaboration invites
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { projectRoleSchema } from "@buffalo/schema";
import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import {
  PersistedRecordError,
  requirePersistedDate,
} from "@/projects/persistence";
import { getProject, projectFromSnapshot } from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";
import type {
  Project,
  ProjectInvite,
  ProjectInviteKind,
  ProjectCollaborator,
} from "@/types/domain";

// ── Constants ─────────────────────────────────────────────────────────

const INVITES_COLLECTION = "project_invites";
const INVITE_EXPIRY_DAYS = 14;

const persistedInviteSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1),
  ownerId: z.string().min(1),
  inviterId: z.string().min(1),
  inviteeEmail: z.string().optional(),
  inviteToken: z.string().min(1).optional(),
  role: projectRoleSchema,
  kind: z.enum(["collaborator", "co_owner"]).default("collaborator"),
  status: z.enum(["pending", "accepted", "declined", "expired"]),
  createdAt: z.date(),
  respondedAt: z.date().optional(),
});

// ── Helpers ───────────────────────────────────────────────────────────

function invitesRef() {
  return adminDb.collection(INVITES_COLLECTION);
}

function projectsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("projects");
}

function toInvite(doc: DocumentSnapshot): ProjectInvite | null {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  let createdAt: Date;
  let respondedAt: Date | undefined;
  try {
    createdAt = requirePersistedDate(
      data["createdAt"],
      `Project invite ${doc.id}`,
      "createdAt",
    );
    if (data["respondedAt"] !== undefined && data["respondedAt"] !== null) {
      respondedAt = requirePersistedDate(
        data["respondedAt"],
        `Project invite ${doc.id}`,
        "respondedAt",
      );
    }
  } catch {
    return null;
  }

  const parsed = persistedInviteSchema.safeParse({
    id: doc.id,
    projectId: data["projectId"],
    ownerId: data["ownerId"],
    inviterId: data["inviterId"],
    inviteeEmail: data["inviteeEmail"],
    inviteToken: data["inviteToken"],
    role: data["role"],
    kind: data["kind"],
    status: data["status"],
    createdAt,
    respondedAt,
  });
  return parsed.success ? parsed.data : null;
}

function isExpired(invite: ProjectInvite): boolean {
  const expiryMs = INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - invite.createdAt.getTime() > expiryMs;
}

export interface PendingInviteView {
  project: {
    id: string;
    title: string;
    description: string;
  };
  inviter: {
    name: string;
    avatarUrl?: string;
  };
}

/**
 * Resolve the public-safe context for a still-authorized pending invite.
 *
 * This is a presentation check only; acceptance repeats the same authority
 * checks transactionally before granting access. Keeping previews and the
 * authenticated inbox here prevents revoked delegated invites from being
 * advertised after an owner or inviter loses authority.
 */
export async function resolvePendingInviteView(
  invite: ProjectInvite,
): Promise<PendingInviteView | null> {
  const inviteDoc = await invitesRef().doc(invite.id).get();
  if (!inviteDoc.exists) {
    return null;
  }

  const currentInvite = toInvite(inviteDoc);
  // The caller resolved this bearer token immediately before asking for its
  // presentation. If its storage owner changed between reads, treat it as a
  // different authority record instead of following the changed path.
  if (!currentInvite || currentInvite.ownerId !== invite.ownerId) {
    return null;
  }

  const ownerId = currentInvite.ownerId;
  const inviterId = currentInvite?.inviterId;
  if (
    currentInvite.status !== "pending" ||
    isExpired(currentInvite) ||
    !inviterId ||
    !currentInvite.projectId
  ) {
    return null;
  }

  const ownerRef = adminDb.collection("builders").doc(ownerId);
  const inviterRef = adminDb.collection("builders").doc(inviterId);
  const [project, ownerDoc, inviterDoc] = await Promise.all([
    getProject(ownerId, currentInvite.projectId),
    ownerRef.get(),
    inviterRef.get(),
  ]);
  if (!project || !ownerDoc.exists || !inviterDoc.exists) {
    return null;
  }

  const ownerData = ownerDoc.data() ?? {};
  const inviterData = inviterDoc.data() ?? {};
  const inviterAvatarUrl = readLegacyBuilderWebUrl(inviterData["avatarUrl"]);
  const coOwnerIds = project.coOwnerIds ?? [];
  if (
    isBuilderAccountDisabled(ownerData) ||
    isBuilderAccountDisabled(inviterData) ||
    (inviterId !== ownerId && !coOwnerIds.includes(inviterId))
  ) {
    return null;
  }

  return {
    project: {
      id: currentInvite.projectId,
      title: project.title,
      description: project.description,
    },
    inviter: {
      name:
        (typeof inviterData["displayName"] === "string" &&
          inviterData["displayName"]) ||
        (typeof inviterData["name"] === "string" && inviterData["name"]) ||
        (typeof inviterData["handle"] === "string" && inviterData["handle"]) ||
        "Someone",
      ...(inviterAvatarUrl ? { avatarUrl: inviterAvatarUrl } : {}),
    },
  };
}

async function refreshInviteExpiry(
  inviteId: string,
  expectedOwnerId: string,
): Promise<ProjectInvite | null> {
  const inviteRef = invitesRef().doc(inviteId);
  return adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);
    if (!inviteDoc.exists) {
      return null;
    }

    const invite = toInvite(inviteDoc);
    if (!invite || invite.ownerId !== expectedOwnerId) {
      return null;
    }
    if (invite.status !== "pending" || !isExpired(invite)) {
      return invite;
    }

    transaction.update(inviteRef, { status: "expired" });
    return { ...invite, status: "expired" };
  });
}

// ── Public API ────────────────────────────────────────────────────────

/**
 * Look up an invite by its token.
 */
export async function getInviteByToken(
  token: string,
): Promise<ProjectInvite | null> {
  const snap = await invitesRef()
    .where("inviteToken", "==", token)
    .limit(1)
    .get();

  if (snap.empty) {
    return null;
  }

  const invite = toInvite(snap.docs[0]!);
  if (!invite) {
    return null;
  }

  // Auto-expire
  if (invite.status === "pending" && isExpired(invite)) {
    return refreshInviteExpiry(invite.id, invite.ownerId);
  }

  return invite;
}

/**
 * Accept an invite. Adds the user as a collaborator on the project.
 */
export async function acceptInvite(
  inviteId: string,
  builderId: string,
  expectedOwnerId: string,
): Promise<{ success: boolean; error?: string }> {
  const inviteRef = invitesRef().doc(inviteId);
  const result = await adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);

    if (!inviteDoc.exists) {
      return { success: false as const, error: "Invite not found" };
    }

    const invite = toInvite(inviteDoc);
    if (!invite || invite.ownerId !== expectedOwnerId) {
      return { success: false as const, error: "Project unavailable" };
    }
    if (invite.status !== "pending") {
      return {
        success: false as const,
        error: `Invite already ${invite.status}`,
      };
    }

    if (isExpired(invite)) {
      transaction.update(inviteRef, { status: "expired" });
      return { success: false as const, error: "Invite has expired" };
    }

    const ownerId = invite.ownerId;
    const inviterId = invite.inviterId;
    if (!inviterId) {
      return { success: false as const, error: "Project unavailable" };
    }

    // An owner already has complete authority over their Project. Accepting
    // their own invite would create a misleading second permission record.
    if (builderId === ownerId) {
      return {
        success: false as const,
        error: "Cannot join your own project",
      };
    }

    // Invite tokens are delegated authority from the storage owner. Check the
    // owner inside this transaction so suspending, disabling, or soft-deleting
    // their account immediately prevents any pending bearer token from adding
    // a collaborator or equal co-owner. Legacy builders with no status remain
    // enabled; a missing Builder record fails closed.
    const ownerRef = adminDb.collection("builders").doc(ownerId);
    const ownerSnap = await transaction.get(ownerRef);
    if (!ownerSnap.exists || isBuilderAccountDisabled(ownerSnap.data() ?? {})) {
      return { success: false as const, error: "Project unavailable" };
    }

    const inviterSnap =
      inviterId === ownerId
        ? ownerSnap
        : await transaction.get(adminDb.collection("builders").doc(inviterId));
    if (
      !inviterSnap.exists ||
      isBuilderAccountDisabled(inviterSnap.data() ?? {})
    ) {
      return { success: false as const, error: "Project unavailable" };
    }

    // The recipient is becoming part of the Project aggregate, so their
    // account lifecycle is an authority input too. Reading it inside this
    // transaction makes a concurrent beginAccountDeletion status write retry
    // this acceptance against the revoked state instead of granting access
    // after deletion cleanup has already taken its ownership snapshot.
    const accepterSnap =
      builderId === inviterId
        ? inviterSnap
        : await transaction.get(adminDb.collection("builders").doc(builderId));
    if (
      !accepterSnap.exists ||
      isBuilderAccountDisabled(accepterSnap.data() ?? {})
    ) {
      return { success: false as const, error: "Project unavailable" };
    }

    const projectRef = projectsRef(ownerId).doc(invite.projectId);
    const projectSnap = await transaction.get(projectRef);

    if (!projectSnap.exists) {
      return { success: false as const, error: "Project not found" };
    }

    let project: Project;
    try {
      project = projectFromSnapshot(projectSnap, ownerId);
    } catch (error) {
      if (error instanceof PersistedRecordError) {
        return { success: false as const, error: "Project unavailable" };
      }
      throw error;
    }

    const currentCoOwnerIds = project.coOwnerIds ?? [];
    if (inviterId !== ownerId && !currentCoOwnerIds.includes(inviterId)) {
      return { success: false as const, error: "Project unavailable" };
    }

    const kind: ProjectInviteKind = invite.kind ?? "collaborator";
    if (kind === "co_owner") {
      // Co-ownership grants equal edit rights. Public page presence is a
      // separate explicit opt-in and starts hidden. The denormalized
      // coOwnerIds array drives both the Firestore co-owner read/write rule and
      // the collectionGroup query that surfaces the project on their page.
      const existingCoOwners = currentCoOwnerIds;
      if (existingCoOwners.includes(builderId)) {
        return {
          success: false as const,
          error: "Already a co-owner of this project",
        };
      }
      transaction.update(projectRef, {
        coOwnerIds: FieldValue.arrayUnion(builderId),
        ownerPageVisible: FieldValue.arrayRemove(builderId),
        ownerPageHidden: FieldValue.arrayUnion(builderId),
      });
    } else {
      const collaborator: ProjectCollaborator = {
        builderId,
        role: invite.role,
        joinedAt: new Date(),
        invitedBy: invite.inviterId,
      };
      const existingCollaborators = project.collaborators ?? [];
      if (existingCollaborators.some((c) => c.builderId === builderId)) {
        return {
          success: false as const,
          error: "Already a collaborator on this project",
        };
      }
      // `collaboratorIds` is the denormalized index the authenticated server
      // read model checks. Keep it in the same transaction as the full
      // collaborator record so access can never be granted only halfway.
      // Collaborators cannot read raw Project documents because those may
      // contain the link-sharing credential.
      transaction.update(projectRef, {
        collaborators: [...existingCollaborators, collaborator],
        collaboratorIds: FieldValue.arrayUnion(builderId),
      });
    }

    transaction.update(inviteRef, {
      status: "accepted",
      respondedAt: FieldValue.serverTimestamp(),
      acceptedBy: builderId,
    });

    return { success: true as const, invite };
  });

  if (!result.success) {
    return result;
  }

  return { success: true };
}

/**
 * Remove a co-owner from a shared project, clearing their contribution and
 * page-presence entries too. Authority is enforced by the caller: a co-owner
 * may remove only THEMSELVES (leave); removing another co-owner is storage-home
 * only. `storageOwnerId` is the project's storage-home path owner.
 */
export async function removeCoOwner(
  storageOwnerId: string,
  projectId: string,
  actorUid: string,
  targetUid: string,
): Promise<void> {
  const actorRef = adminDb.collection("builders").doc(actorUid);
  const projectRef = projectsRef(storageOwnerId).doc(projectId);
  await adminDb.runTransaction(async (transaction) => {
    const actor = await transaction.get(actorRef);
    if (!actor.exists || isBuilderAccountDisabled(actor.data() ?? {})) {
      throw new Error("Project not found or caller lacks edit authority");
    }

    const projectSnapshot = await transaction.get(projectRef);
    if (!projectSnapshot.exists) {
      throw new Error("Project not found or caller lacks edit authority");
    }
    const project = projectFromSnapshot(projectSnapshot, storageOwnerId);
    const currentCoOwners = project.coOwnerIds ?? [];
    const actorIsStorageOwner = actorUid === storageOwnerId;
    if (!actorIsStorageOwner && !currentCoOwners.includes(actorUid)) {
      throw new Error("Project not found or caller lacks edit authority");
    }
    if (targetUid === storageOwnerId) {
      throw new Error("The Project storage owner cannot be removed");
    }
    if (!actorIsStorageOwner && targetUid !== actorUid) {
      throw new Error("Only the storage owner can remove another co-owner");
    }

    transaction.update(projectRef, {
      coOwnerIds: FieldValue.arrayRemove(targetUid),
      ownerPageVisible: FieldValue.arrayRemove(targetUid),
      ownerPageHidden: FieldValue.arrayRemove(targetUid),
      [`ownerContributions.${targetUid}`]: FieldValue.delete(),
    });
  });
}

/**
 * Decline an invite.
 */
export async function declineInvite(
  inviteId: string,
  expectedOwnerId: string,
): Promise<{ success: boolean; error?: string }> {
  const inviteRef = invitesRef().doc(inviteId);
  const result = await adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);
    if (!inviteDoc.exists) {
      return { success: false as const, error: "Invite not found" };
    }

    const invite = toInvite(inviteDoc);
    if (!invite || invite.ownerId !== expectedOwnerId) {
      return { success: false as const, error: "Project unavailable" };
    }
    if (invite.status !== "pending") {
      return {
        success: false as const,
        error: `Invite already ${invite.status}`,
      };
    }

    transaction.update(inviteRef, {
      status: "declined",
      respondedAt: FieldValue.serverTimestamp(),
    });
    return { success: true as const, invite };
  });

  if (!result.success) {
    return result;
  }

  return { success: true };
}

/**
 * List pending invites sent to an email address.
 */
export async function listPendingInvitesForUser(
  email: string,
): Promise<ProjectInvite[]> {
  const snap = await invitesRef()
    .where("inviteeEmail", "==", email.toLowerCase().trim())
    .where("status", "==", "pending")
    .orderBy("createdAt", "desc")
    .get();

  const invites = snap.docs.flatMap((doc) => {
    const invite = toInvite(doc);
    return invite ? [invite] : [];
  });

  // Filter out expired invites (and update them)
  const valid: ProjectInvite[] = [];
  for (const invite of invites) {
    if (isExpired(invite)) {
      const currentInvite = await refreshInviteExpiry(
        invite.id,
        invite.ownerId,
      );
      if (currentInvite?.status === "pending") {
        valid.push(currentInvite);
      }
    } else {
      valid.push(invite);
    }
  }

  return valid;
}
