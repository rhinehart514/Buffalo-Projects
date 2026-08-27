import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { getBuilder } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import {
  getInviteByToken,
  acceptInvite,
  declineInvite,
} from "@/services/projectInviteService";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ token: string }>;
}

function noStoreJson<T>(body: T, status?: number) {
  const init: ResponseInit = {
    headers: { "Cache-Control": "private, no-store" },
  };
  if (status !== undefined) {
    init.status = status;
  }
  return NextResponse.json(body, init);
}

const inviteDocSchema = z.object({ ownerId: z.string().optional() });
const projectDocSchema = z.object({ title: z.string().optional() });
const inviteActionSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

/**
 * GET /api/invites/[token]
 * Get invite details for the landing page. Public endpoint.
 */
export async function GET(request: Request, context: RouteContext) {
  const rl = await enforce("api.read", ipIdentifier(request));
  if (rl) {
    return rl;
  }

  try {
    const { token } = await context.params;

    const invite = await getInviteByToken(token);
    if (!invite) {
      return noStoreJson({ error: "Invite not found" }, 404);
    }

    // Look up project and inviter details for display
    const inviteDoc = await adminDb
      .collection("project_invites")
      .where("inviteToken", "==", token)
      .limit(1)
      .get();

    const ownerDoc = inviteDocSchema.safeParse(inviteDoc.docs[0]?.data());
    const ownerId = ownerDoc.success ? ownerDoc.data.ownerId : undefined;

    let projectTitle = "Unknown project";
    let inviterName = "Someone";

    if (ownerId) {
      const [projectSnap, inviter] = await Promise.all([
        adminDb
          .collection("builders")
          .doc(ownerId)
          .collection("projects")
          .doc(invite.projectId)
          .get(),
        getBuilder(invite.inviterId),
      ]);

      const project = projectDocSchema.safeParse(projectSnap.data());
      if (project.success && project.data.title) {
        projectTitle = project.data.title;
      }
      inviterName = inviter?.name || inviter?.handle || inviterName;
    }

    return noStoreJson({
      invite: {
        id: invite.id,
        role: invite.role,
        // Make the authority tier visible before acceptance. Older invite
        // documents have no kind and are collaborators by definition.
        kind: invite.kind ?? "collaborator",
        status: invite.status,
        createdAt: invite.createdAt.toISOString(),
      },
      project: {
        title: projectTitle,
      },
      inviter: {
        name: inviterName,
      },
    });
  } catch (err) {
    logger.error("Error fetching invite:", err);
    return noStoreJson({ error: "Failed to fetch invite" }, 500);
  }
}

/**
 * POST /api/invites/[token]
 * Accept or decline an invite. Authenticated endpoint.
 *
 * Body:
 * - action: "accept" | "decline"
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return noStoreJson({ error: "Unauthorized" }, 401);
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { token } = await context.params;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return noStoreJson({ error: "Invalid JSON body" }, 400);
    }

    const bodyResult = inviteActionSchema.safeParse(rawBody);
    if (!bodyResult.success) {
      return noStoreJson(
        { error: "action must be 'accept' or 'decline'" },
        400,
      );
    }
    const { action } = bodyResult.data;

    const invite = await getInviteByToken(token);
    if (!invite) {
      return noStoreJson({ error: "Invite not found" }, 404);
    }

    if (invite.status !== "pending") {
      return noStoreJson({ error: `Invite already ${invite.status}` }, 400);
    }

    // If invite was sent to a specific email, verify it matches
    if (invite.inviteeEmail && decoded.email !== invite.inviteeEmail) {
      return noStoreJson(
        { error: "This invite was sent to a different email address" },
        403,
      );
    }

    if (action === "accept") {
      const result = await acceptInvite(invite.id, decoded.uid);
      if (!result.success) {
        return noStoreJson({ error: result.error }, 400);
      }
      return noStoreJson({ success: true, action: "accepted" });
    }

    // Decline
    const result = await declineInvite(invite.id);
    if (!result.success) {
      return noStoreJson({ error: result.error }, 400);
    }

    return noStoreJson({ success: true, action: "declined" });
  } catch (err) {
    logger.error("Error responding to invite:", err);
    return noStoreJson({ error: "Failed to process invite response" }, 500);
  }
}
