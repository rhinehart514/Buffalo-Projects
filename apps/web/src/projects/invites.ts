// Resolve and honor legacy Project collaboration invites

import { createHash, randomBytes } from "crypto";

import type { ProjectCollaborator } from "@buffalo/schema";
import {
  FieldValue,
  type DocumentReference,
  type DocumentSnapshot,
  type Transaction,
} from "firebase-admin/firestore";
import { z } from "zod";

import { getBuilder } from "@/builders/service";
import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { readLegacyBuilderWebUrl } from "@/domain/builderUrlSafety";
import {
  PROJECT_INVITE_EXPIRY_DAYS,
  projectInviteSchema,
  projectInviteKindSchema,
} from "@/domain/projectContract";
import type {
  Project,
  ProjectInvite,
  ProjectInviteKind,
} from "@/domain/projectContract";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import {
  PersistedRecordError,
  requirePersistedDate,
} from "@/projects/persistence";
import {
  getProject,
  projectFromSnapshot,
  projectCollection,
} from "@/projects/repository";
import { adminDb } from "@/services/firebaseAdmin";

const INVITES_COLLECTION = "project_invites";

const persistedInviteSchema = projectInviteSchema.extend({
  kind: projectInviteKindSchema.default("collaborator"),
});

function invitesRef() {
  return adminDb.collection(INVITES_COLLECTION);
}

function projectsRef(builderId: string) {
  return projectCollection(builderId);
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
  } catch (error) {
    if (!(error instanceof PersistedRecordError)) {
      throw error;
    }
    console.error("[projects] malformed persisted invitation", {
      inviteId: doc.id,
      field: error.field,
    });
    return null;
  }

  const parsed = persistedInviteSchema.safeParse({
    id: doc.id,
    projectId: data["projectId"],
    ownerId: data["ownerId"],
    inviterId: data["inviterId"],
    inviteToken: data["inviteToken"],
    role: data["role"],
    kind: data["kind"],
    status: data["status"],
    createdAt,
    respondedAt,
  });
  return parsed.success ? parsed.data : null;
}

/** Digest stored in place of the bearer token. */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isExpired(invite: ProjectInvite): boolean {
  const expiryMs = PROJECT_INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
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

/**
 * Look up an invite by its token.
 */
export async function getInviteByToken(
  token: string,
): Promise<ProjectInvite | null> {
  if (!token || token.length > 256) {
    return null;
  }
  // Invites created here store only a SHA-256 digest of the bearer token, so a
  // database read never yields a usable link. Hand-written legacy records
  // stored the plaintext token; they keep resolving through the fallback.
  let snap = await invitesRef()
    .where("inviteTokenHash", "==", hashInviteToken(token))
    .limit(1)
    .get();
  if (snap.empty) {
    snap = await invitesRef().where("inviteToken", "==", token).limit(1).get();
  }

  if (snap.empty) {
    return null;
  }

  const invite = toInvite(snap.docs[0]!);
  if (!invite) {
    return null;
  }

  if (invite.status === "pending" && isExpired(invite)) {
    return refreshInviteExpiry(invite.id, invite.ownerId);
  }

  return invite;
}

/**
 * Accept an invite. Adds the user as a collaborator, or as a co-owner when the
 * invite says so. Co-ownership is equal edit authority, so a forwarded link
 * must not carry it: the accepting account's verified email (null when it has
 * none or it is unverified) has to be the address the invite was made for.
 * Collaborator invites stay link-based.
 */
export async function acceptInvite(
  inviteId: string,
  builderId: string,
  expectedOwnerId: string,
  verifiedEmail: string | null,
): Promise<{
  success: boolean;
  error?: string;
  code?: "invite_email_mismatch";
}> {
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
      const stored = z
        .string()
        .min(1)
        .safeParse(inviteDoc.data()?.["inviteeEmail"]);
      const inviteeEmail = stored.success ? stored.data : null;
      if (
        !inviteeEmail ||
        !verifiedEmail ||
        inviteeEmail.toLowerCase() !== verifiedEmail.toLowerCase()
      ) {
        return {
          success: false as const,
          error: "This co-owner invite was made for a different email address",
          code: "invite_email_mismatch" as const,
        };
      }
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
      // A collaborator accepting a co-owner invite is an upgrade: drop the
      // read-only membership in the same write so they hold exactly one tier.
      const existingCollaborators = project.collaborators ?? [];
      const wasCollaborator = existingCollaborators.some(
        (c) => c.builderId === builderId,
      );
      const coOwnerGrant = {
        coOwnerIds: FieldValue.arrayUnion(builderId),
        ownerPageVisible: FieldValue.arrayRemove(builderId),
        ownerPageHidden: FieldValue.arrayUnion(builderId),
      };
      transaction.update(
        projectRef,
        wasCollaborator
          ? {
              ...coOwnerGrant,
              collaborators: existingCollaborators.filter(
                (c) => c.builderId !== builderId,
              ),
              collaboratorIds: FieldValue.arrayRemove(builderId),
            }
          : coOwnerGrant,
      );
    } else {
      const collaborator: ProjectCollaborator = {
        builderId,
        role: invite.role,
        joinedAt: new Date(),
        invitedBy: invite.inviterId,
      };
      if (currentCoOwnerIds.includes(builderId)) {
        return {
          success: false as const,
          error: "Already a co-owner of this project",
        };
      }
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

/** Authority or state failure a route can map straight to an HTTP status. */
export class ProjectInviteError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404 | 409,
  ) {
    super(message);
    this.name = "ProjectInviteError";
  }
}

/** Pending invite as shown to the Project's owners. Never carries the token. */
export interface PendingInviteSummary {
  id: string;
  kind: ProjectInviteKind;
  role: ProjectInvite["role"];
  inviteeEmail: string | null;
  inviterId: string;
  createdAt: string;
  expiresAt: string;
}

const MAX_PENDING_INVITES_PER_PROJECT = 50;

function expiresAtFor(createdAt: Date): Date {
  return new Date(
    createdAt.getTime() + PROJECT_INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000,
  );
}

function readInviteeEmail(doc: DocumentSnapshot): string | null {
  const parsed = z.string().min(1).safeParse(doc.get("inviteeEmail"));
  return parsed.success ? parsed.data : null;
}

function toSummary(
  invite: ProjectInvite,
  inviteeEmail: string | null,
): PendingInviteSummary {
  return {
    id: invite.id,
    kind: invite.kind ?? "collaborator",
    role: invite.role,
    inviteeEmail,
    inviterId: invite.inviterId,
    createdAt: invite.createdAt.toISOString(),
    expiresAt: expiresAtFor(invite.createdAt).toISOString(),
  };
}

/**
 * Read the actor and Project inside a transaction and require that the actor
 * is the storage owner or a current co-owner with an enabled account.
 */
async function requireProjectManager(
  transaction: Transaction,
  storageOwnerId: string,
  projectId: string,
  actorUid: string,
): Promise<{ project: Project; projectRef: DocumentReference }> {
  const actorSnap = await transaction.get(
    adminDb.collection("builders").doc(actorUid),
  );
  if (!actorSnap.exists || isBuilderAccountDisabled(actorSnap.data() ?? {})) {
    throw new ProjectInviteError("Project not found", 404);
  }
  const projectRef = projectsRef(storageOwnerId).doc(projectId);
  const projectSnap = await transaction.get(projectRef);
  if (!projectSnap.exists) {
    throw new ProjectInviteError("Project not found", 404);
  }
  let project: Project;
  try {
    project = projectFromSnapshot(projectSnap, storageOwnerId);
  } catch (error) {
    if (error instanceof PersistedRecordError) {
      throw new ProjectInviteError("Project not found", 404);
    }
    throw error;
  }
  const isManager =
    actorUid === storageOwnerId ||
    (project.coOwnerIds ?? []).includes(actorUid);
  if (!isManager) {
    throw new ProjectInviteError(
      "Only the project's owners can manage people",
      403,
    );
  }
  return { project, projectRef };
}

export interface CreateInviteInput {
  storageOwnerId: string;
  projectId: string;
  actorUid: string;
  kind: ProjectInviteKind;
  role: ProjectInvite["role"] | null;
  email: string | null;
}

/**
 * Create a pending invite. The returned `token` is the only copy of the bearer
 * credential: Firestore keeps its SHA-256 digest, so the link must be shown or
 * emailed now and cannot be recovered later (revoke and re-invite instead).
 */
export async function createInvite(input: CreateInviteInput): Promise<{
  invite: PendingInviteSummary;
  token: string;
  projectTitle: string;
}> {
  const token = randomBytes(32).toString("base64url");
  const inviteRef = invitesRef().doc();
  const createdAt = new Date();
  const role = input.role ?? "other";
  const inviteeEmail = input.email?.trim().toLowerCase() || null;
  if (input.kind === "co_owner" && !inviteeEmail) {
    throw new ProjectInviteError(
      "A co-owner invite needs the email of the person it is for.",
      400,
    );
  }

  const pending = await invitesRef()
    .where("projectId", "==", input.projectId)
    .where("status", "==", "pending")
    .get();
  const pendingForProject = pending.docs.filter(
    (doc) => doc.get("ownerId") === input.storageOwnerId,
  );
  if (pendingForProject.length >= MAX_PENDING_INVITES_PER_PROJECT) {
    throw new ProjectInviteError(
      "Too many pending invites. Revoke some before sending more.",
      409,
    );
  }

  const projectTitle = await adminDb.runTransaction(async (transaction) => {
    const { project } = await requireProjectManager(
      transaction,
      input.storageOwnerId,
      input.projectId,
      input.actorUid,
    );
    transaction.set(inviteRef, {
      projectId: input.projectId,
      ownerId: input.storageOwnerId,
      inviterId: input.actorUid,
      inviteTokenHash: hashInviteToken(token),
      role,
      kind: input.kind,
      status: "pending",
      createdAt,
      expiresAt: expiresAtFor(createdAt),
      inviteeEmail,
    });
    return project.title;
  });

  return {
    token,
    projectTitle,
    invite: toSummary(
      {
        id: inviteRef.id,
        projectId: input.projectId,
        ownerId: input.storageOwnerId,
        inviterId: input.actorUid,
        role,
        kind: input.kind,
        status: "pending",
        createdAt,
      },
      inviteeEmail,
    ),
  };
}

/** Pending, unexpired invites for one Project, newest first. */
export async function listInvites(
  storageOwnerId: string,
  projectId: string,
): Promise<PendingInviteSummary[]> {
  const snap = await invitesRef()
    .where("projectId", "==", projectId)
    .where("status", "==", "pending")
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.flatMap((doc) => {
    const invite = toInvite(doc);
    if (
      !invite ||
      invite.ownerId !== storageOwnerId ||
      invite.projectId !== projectId ||
      isExpired(invite)
    ) {
      return [];
    }
    return [toSummary(invite, readInviteeEmail(doc))];
  });
}

/** Withdraw a pending invite so its link stops working. */
export async function revokeInvite(
  storageOwnerId: string,
  projectId: string,
  inviteId: string,
  actorUid: string,
): Promise<void> {
  const inviteRef = invitesRef().doc(inviteId);
  await adminDb.runTransaction(async (transaction) => {
    const inviteSnap = await transaction.get(inviteRef);
    const invite = inviteSnap.exists ? toInvite(inviteSnap) : null;
    if (
      !invite ||
      invite.ownerId !== storageOwnerId ||
      invite.projectId !== projectId
    ) {
      throw new ProjectInviteError("Invite not found", 404);
    }
    await requireProjectManager(
      transaction,
      storageOwnerId,
      projectId,
      actorUid,
    );
    if (invite.status !== "pending") {
      throw new ProjectInviteError(`Invite already ${invite.status}`, 409);
    }
    transaction.update(inviteRef, {
      status: "revoked",
      respondedAt: FieldValue.serverTimestamp(),
      revokedBy: actorUid,
    });
  });
}

/**
 * Remove a collaborator. Owners and co-owners may remove anyone with
 * collaborator access; a collaborator may remove only themselves (leave).
 */
export async function removeCollaborator(
  storageOwnerId: string,
  projectId: string,
  actorUid: string,
  targetUid: string,
): Promise<void> {
  const projectRef = projectsRef(storageOwnerId).doc(projectId);
  await adminDb.runTransaction(async (transaction) => {
    let project: Project;
    if (actorUid === targetUid) {
      const projectSnap = await transaction.get(projectRef);
      if (!projectSnap.exists) {
        throw new ProjectInviteError("Project not found", 404);
      }
      project = projectFromSnapshot(projectSnap, storageOwnerId);
    } else {
      ({ project } = await requireProjectManager(
        transaction,
        storageOwnerId,
        projectId,
        actorUid,
      ));
    }
    const collaborators = project.collaborators ?? [];
    if (!collaborators.some((c) => c.builderId === targetUid)) {
      throw new ProjectInviteError("Not a collaborator on this project", 404);
    }
    transaction.update(projectRef, {
      collaborators: collaborators.filter((c) => c.builderId !== targetUid),
      collaboratorIds: FieldValue.arrayRemove(targetUid),
    });
  });
}

export type ProjectMemberTier = "owner" | "co_owner" | "collaborator";

export interface ProjectMember {
  uid: string;
  name: string;
  avatarUrl: string | null;
  tier: ProjectMemberTier;
  /** Collaborator role label source; null for owners. */
  role: ProjectInvite["role"] | null;
  /** `/b/handle` only when that member's profile is public. */
  profileHref: string | null;
}

/**
 * Everyone with access to a Project, for its owners' People panel. Names are
 * shown to fellow members; the profile link follows the public-credit rule in
 * getProjectOwnerCredits (enabled account with a public profile).
 */
export async function listProjectMembers(
  project: Pick<Project, "builderId" | "coOwnerIds" | "collaborators">,
): Promise<ProjectMember[]> {
  const entries: {
    uid: string;
    tier: ProjectMemberTier;
    role: ProjectInvite["role"] | null;
  }[] = [
    { uid: project.builderId, tier: "owner", role: null },
    ...(project.coOwnerIds ?? []).map((uid) => ({
      uid,
      tier: "co_owner" as const,
      role: null,
    })),
    ...(project.collaborators ?? [])
      .filter((c) => !(project.coOwnerIds ?? []).includes(c.builderId))
      .map((c) => ({
        uid: c.builderId,
        tier: "collaborator" as const,
        role: c.role,
      })),
  ];
  const builders = await Promise.all(
    entries.map(({ uid }) => getBuilder(uid).catch(() => null)),
  );
  return entries.flatMap((entry, index) => {
    const builder = builders[index];
    if (!builder || isBuilderAccountDisabled(builder)) {
      return [];
    }
    const isPublic =
      publicProfilesOpen() &&
      resolveBuilderPrivacy(builder.privacy) === "public" &&
      !!builder.handle;
    return [
      {
        uid: entry.uid,
        name: builder.name || builder.handle || "Builder",
        avatarUrl: builder.avatarUrl || null,
        tier: entry.tier,
        role: entry.role,
        profileHref: isPublic
          ? `/b/${encodeURIComponent(builder.handle)}`
          : null,
      },
    ];
  });
}
