// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT INVITE SERVICE
// Create, accept, decline project collaboration invites
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { nanoid } from "nanoid";

import { adminDb } from "@/services/firebaseAdmin";
import { trackInviteEvent } from "@/services/inviteAnalyticsService";
import { EMAIL_THEME as EMAIL } from "@/tokens/email";
import type {
  ProjectInvite,
  ProjectInviteKind,
  ProjectInviteStatus,
  ProjectRole,
  ProjectCollaborator,
} from "@/types/domain";
import { getEmailConfig, getSiteUrl, isEmailConfigured } from "@/utils/env";
import { logger } from "@/utils/logger";

// ── Constants ─────────────────────────────────────────────────────────

const INVITES_COLLECTION = "project_invites";
const INVITE_EXPIRY_DAYS = 14;

// ── Helpers ───────────────────────────────────────────────────────────

function invitesRef() {
  return adminDb.collection(INVITES_COLLECTION);
}

function projectsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("projects");
}

function toInvite(doc: DocumentSnapshot): ProjectInvite {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    projectId: (data["projectId"] as string) ?? "",
    inviterId: (data["inviterId"] as string) ?? "",
    inviteeEmail: data["inviteeEmail"] as string | undefined,
    inviteToken: data["inviteToken"] as string | undefined,
    role: (data["role"] as ProjectRole) ?? "other",
    kind: (data["kind"] as ProjectInviteKind) ?? "collaborator",
    status: (data["status"] as ProjectInviteStatus) ?? "pending",
    createdAt:
      (data["createdAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    respondedAt: (
      data["respondedAt"] as { toDate?: () => Date } | undefined
    )?.toDate?.(),
  };
}

function isExpired(invite: ProjectInvite): boolean {
  const expiryMs = INVITE_EXPIRY_DAYS * 24 * 60 * 60 * 1000;
  return Date.now() - invite.createdAt.getTime() > expiryMs;
}

async function refreshInviteExpiry(
  inviteId: string,
): Promise<ProjectInvite | null> {
  const inviteRef = invitesRef().doc(inviteId);
  return adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);
    if (!inviteDoc.exists) {
      return null;
    }

    const invite = toInvite(inviteDoc);
    if (invite.status !== "pending" || !isExpired(invite)) {
      return invite;
    }

    transaction.update(inviteRef, { status: "expired" });
    return { ...invite, status: "expired" };
  });
}

// ── Email ─────────────────────────────────────────────────────────────

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function buildInviteEmailHtml(params: {
  inviterName: string;
  projectTitle: string;
  role: ProjectRole;
  inviteUrl: string;
}): string {
  const { inviterName, projectTitle, role, inviteUrl } = params;
  const roleName = role === "other" ? "contributor" : role;

  return `
    <div style="font-family: 'Geist Sans', system-ui, -apple-system, sans-serif; color: ${EMAIL.text.primary}; line-height: 1.6;">
      <p>Hi,</p>
      <p><strong>${escapeHtml(inviterName)}</strong> invited you to join <strong>${escapeHtml(projectTitle)}</strong> as a ${escapeHtml(roleName)}.</p>
      <p>
        <a href="${escapeHtml(inviteUrl)}" style="display: inline-block; padding: 10px 18px; background: ${EMAIL.primary}; color: ${EMAIL.text.onPrimary}; border-radius: 12px; text-decoration: none;">View Invite &rarr;</a>
      </p>
      <p style="margin-top: 24px; font-size: 13px; color: ${EMAIL.text.tertiary};">
        This invite expires in ${INVITE_EXPIRY_DAYS} days.
      </p>
    </div>
  `;
}

async function sendInviteEmail(params: {
  toEmail: string;
  inviterName: string;
  projectTitle: string;
  role: ProjectRole;
  inviteUrl: string;
}): Promise<boolean> {
  if (!isEmailConfigured()) {
    logger.info("Email not configured, skipping invite email");
    return false;
  }

  const config = getEmailConfig();
  if (config.provider !== "resend") {
    logger.info(
      `Email provider "${config.provider}" is not configured for invites`,
    );
    return false;
  }

  const subject = `You're invited to join ${params.projectTitle} on Buffalo`;
  const html = buildInviteEmailHtml(params);

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromEmail}>`,
        to: [params.toEmail],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      logger.warn("Resend invite email failed", detail);
      return false;
    }

    return true;
  } catch (error) {
    logger.error("Failed to send invite email", error);
    return false;
  }
}

// ── Public API ────────────────────────────────────────────────────────

/**
 * Create an invite by email. Sends email notification if configured.
 */
export async function createEmailInvite(
  projectId: string,
  ownerId: string,
  inviterId: string,
  role: ProjectRole,
  email: string,
  kind: ProjectInviteKind = "collaborator",
): Promise<ProjectInvite> {
  const token = nanoid(21);
  const ref = invitesRef().doc();
  const now = FieldValue.serverTimestamp();

  await ref.set({
    projectId,
    ownerId,
    inviterId,
    inviteeEmail: email.toLowerCase().trim(),
    inviteToken: token,
    role,
    kind,
    status: "pending",
    createdAt: now,
  });

  const invite: ProjectInvite = {
    id: ref.id,
    projectId,
    inviterId,
    inviteeEmail: email.toLowerCase().trim(),
    inviteToken: token,
    role,
    kind,
    status: "pending",
    createdAt: new Date(),
  };

  // Track invite sent
  void trackInviteEvent({
    event: "invite_sent",
    projectId,
    inviteId: ref.id,
    role,
    source: "email",
    timestamp: new Date(),
    inviterId,
  });

  // Fire-and-forget email send
  const siteUrl = getSiteUrl();
  const inviteUrl = `${siteUrl}/invite/${token}`;

  // Look up inviter and project details for email
  void (async () => {
    try {
      const [inviterSnap, projectSnap] = await Promise.all([
        adminDb.collection("builders").doc(inviterId).get(),
        adminDb
          .collectionGroup("projects")
          .where("__name__", "==", `builders/${ownerId}/projects/${projectId}`)
          .limit(1)
          .get(),
      ]);

      const inviterName =
        (inviterSnap.data()?.["displayName"] as string) ||
        (inviterSnap.data()?.["handle"] as string) ||
        "Someone";
      const projectTitle =
        (projectSnap.docs[0]?.data()?.["title"] as string) || "a project";

      await sendInviteEmail({
        toEmail: email,
        inviterName,
        projectTitle,
        role,
        inviteUrl,
      });
    } catch (error) {
      logger.error("Failed to send invite email", error);
    }
  })();

  return invite;
}

/**
 * Create a shareable link invite (no email, anyone with token can accept).
 */
export async function createLinkInvite(
  projectId: string,
  ownerId: string,
  inviterId: string,
  role: ProjectRole,
  kind: ProjectInviteKind = "collaborator",
): Promise<{ invite: ProjectInvite; inviteUrl: string }> {
  const token = nanoid(21);
  const ref = invitesRef().doc();
  const now = FieldValue.serverTimestamp();

  await ref.set({
    projectId,
    ownerId,
    inviterId,
    inviteToken: token,
    role,
    kind,
    status: "pending",
    createdAt: now,
  });

  const invite: ProjectInvite = {
    id: ref.id,
    projectId,
    inviterId,
    inviteToken: token,
    role,
    kind,
    status: "pending",
    createdAt: new Date(),
  };

  const siteUrl = getSiteUrl();
  const inviteUrl = `${siteUrl}/invite/${token}`;

  // Track invite sent
  void trackInviteEvent({
    event: "invite_sent",
    projectId,
    inviteId: ref.id,
    role,
    source: "link",
    timestamp: new Date(),
    inviterId,
  });

  return { invite, inviteUrl };
}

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

  // Auto-expire
  if (invite.status === "pending" && isExpired(invite)) {
    return refreshInviteExpiry(invite.id);
  }

  return invite;
}

/**
 * Get an invite by ID.
 */
export async function getInviteById(
  inviteId: string,
): Promise<ProjectInvite | null> {
  const doc = await invitesRef().doc(inviteId).get();
  if (!doc.exists) {
    return null;
  }
  return toInvite(doc);
}

/**
 * Accept an invite. Adds the user as a collaborator on the project.
 */
export async function acceptInvite(
  inviteId: string,
  builderId: string,
): Promise<{ success: boolean; error?: string }> {
  const inviteRef = invitesRef().doc(inviteId);
  const result = await adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);

    if (!inviteDoc.exists) {
      return { success: false as const, error: "Invite not found" };
    }

    const invite = toInvite(inviteDoc);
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

    const ownerId = inviteDoc.data()?.["ownerId"] as string | undefined;
    if (!ownerId) {
      return { success: false as const, error: "Project owner not found" };
    }

    // An owner already has complete authority over their Project. Accepting
    // their own invite would create a misleading second permission record.
    if (builderId === ownerId) {
      return {
        success: false as const,
        error: "Cannot join your own project",
      };
    }

    const projectRef = projectsRef(ownerId).doc(invite.projectId);
    const projectSnap = await transaction.get(projectRef);

    if (!projectSnap.exists) {
      return { success: false as const, error: "Project not found" };
    }

    const kind: ProjectInviteKind = invite.kind ?? "collaborator";
    if (kind === "co_owner") {
      // Co-ownership grants equal edit rights. Public page presence is a
      // separate explicit opt-in and starts hidden. The denormalized
      // coOwnerIds array drives both the Firestore co-owner read/write rule and
      // the collectionGroup query that surfaces the project on their page.
      const existingCoOwners =
        (projectSnap.data()?.["coOwnerIds"] as string[]) || [];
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
      const existingCollaborators =
        (projectSnap.data()?.["collaborators"] as ProjectCollaborator[]) || [];
      if (existingCollaborators.some((c) => c.builderId === builderId)) {
        return {
          success: false as const,
          error: "Already a collaborator on this project",
        };
      }
      // `collaboratorIds` is the denormalized array the Firestore read rule
      // checks. Keep it in the same transaction as the full collaborator
      // record so access can never be granted only halfway.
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

  const { invite } = result;

  // Track invite accepted
  void trackInviteEvent({
    event: "invite_accepted",
    projectId: invite.projectId,
    inviteId,
    role: invite.role,
    source: invite.inviteeEmail ? "email" : "link",
    timestamp: new Date(),
    inviterId: invite.inviterId,
    inviteeId: builderId,
  });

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
  targetUid: string,
): Promise<void> {
  await projectsRef(storageOwnerId)
    .doc(projectId)
    .update({
      coOwnerIds: FieldValue.arrayRemove(targetUid),
      ownerPageVisible: FieldValue.arrayRemove(targetUid),
      ownerPageHidden: FieldValue.arrayRemove(targetUid),
      [`ownerContributions.${targetUid}`]: FieldValue.delete(),
    });
}

/**
 * Decline an invite.
 */
export async function declineInvite(
  inviteId: string,
): Promise<{ success: boolean; error?: string }> {
  const inviteRef = invitesRef().doc(inviteId);
  const result = await adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);
    if (!inviteDoc.exists) {
      return { success: false as const, error: "Invite not found" };
    }

    const invite = toInvite(inviteDoc);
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

  const { invite } = result;

  // Track invite declined
  void trackInviteEvent({
    event: "invite_declined",
    projectId: invite.projectId,
    inviteId,
    role: invite.role,
    source: invite.inviteeEmail ? "email" : "link",
    timestamp: new Date(),
    inviterId: invite.inviterId,
  });

  return { success: true };
}

/**
 * List all invites for a project (owner view).
 */
export async function listProjectInvites(
  projectId: string,
): Promise<ProjectInvite[]> {
  const snap = await invitesRef()
    .where("projectId", "==", projectId)
    .orderBy("createdAt", "desc")
    .get();

  return snap.docs.map(toInvite);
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

  const invites = snap.docs.map(toInvite);

  // Filter out expired invites (and update them)
  const valid: ProjectInvite[] = [];
  for (const invite of invites) {
    if (isExpired(invite)) {
      const currentInvite = await refreshInviteExpiry(invite.id);
      if (currentInvite?.status === "pending") {
        valid.push(currentInvite);
      }
    } else {
      valid.push(invite);
    }
  }

  return valid;
}

/**
 * Revoke (delete) a pending invite.
 */
export async function revokeInvite(
  inviteId: string,
  requesterId: string,
): Promise<{ success: boolean; error?: string }> {
  const inviteRef = invitesRef().doc(inviteId);
  const result = await adminDb.runTransaction(async (transaction) => {
    const inviteDoc = await transaction.get(inviteRef);
    if (!inviteDoc.exists) {
      return { success: false as const, error: "Invite not found" };
    }

    const data = inviteDoc.data() ?? {};
    const ownerId = data["ownerId"] as string;
    const inviterId = data["inviterId"] as string;
    const status = data["status"] as string;

    // Only owner or inviter can revoke.
    if (requesterId !== ownerId && requesterId !== inviterId) {
      return {
        success: false as const,
        error: "Not authorized to revoke this invite",
      };
    }

    if (status !== "pending") {
      return {
        success: false as const,
        error: `Cannot revoke ${status} invite`,
      };
    }

    transaction.delete(inviteRef);
    return {
      success: true as const,
      inviteData: data as {
        projectId?: string;
        role?: ProjectRole;
        inviteeEmail?: string;
        inviterId?: string;
      },
    };
  });

  if (!result.success) {
    return result;
  }

  const { inviteData } = result;

  // Track invite revoked
  if (inviteData.projectId) {
    void trackInviteEvent({
      event: "invite_revoked",
      projectId: inviteData.projectId,
      inviteId,
      role: inviteData.role ?? "other",
      source: inviteData.inviteeEmail ? "email" : "link",
      timestamp: new Date(),
      inviterId: inviteData.inviterId,
    });
  }

  return { success: true };
}
