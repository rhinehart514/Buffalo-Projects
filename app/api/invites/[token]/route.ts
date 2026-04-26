import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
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
      return NextResponse.json({ error: "Invite not found" }, { status: 404 });
    }

    // Look up project and inviter details for display
    const inviteDoc = await adminDb
      .collection("project_invites")
      .where("inviteToken", "==", token)
      .limit(1)
      .get();

    const ownerId = inviteDoc.docs[0]?.data()?.["ownerId"] as string;

    let projectTitle = "Unknown project";
    let inviterName = "Someone";

    if (ownerId) {
      const [projectSnap, inviterSnap] = await Promise.all([
        adminDb
          .collection("builders")
          .doc(ownerId)
          .collection("projects")
          .doc(invite.projectId)
          .get(),
        adminDb.collection("builders").doc(invite.inviterId).get(),
      ]);

      projectTitle = (projectSnap.data()?.["title"] as string) || projectTitle;
      inviterName =
        (inviterSnap.data()?.["displayName"] as string) ||
        (inviterSnap.data()?.["handle"] as string) ||
        inviterName;
    }

    return NextResponse.json({
      invite: {
        id: invite.id,
        role: invite.role,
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
    return NextResponse.json(
      { error: "Failed to fetch invite" },
      { status: 500 },
    );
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
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.write", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const { token } = await context.params;

    const body = (await request.json()) as { action?: string };
    const action = body.action;

    if (action !== "accept" && action !== "decline") {
      return NextResponse.json(
        { error: "action must be 'accept' or 'decline'" },
        { status: 400 },
      );
    }

    const invite = await getInviteByToken(token);
    if (!invite) {
      return NextResponse.json({ error: "Invite not found" }, { status: 404 });
    }

    if (invite.status !== "pending") {
      return NextResponse.json(
        { error: `Invite already ${invite.status}` },
        { status: 400 },
      );
    }

    // If invite was sent to a specific email, verify it matches
    if (invite.inviteeEmail && decoded.email !== invite.inviteeEmail) {
      return NextResponse.json(
        { error: "This invite was sent to a different email address" },
        { status: 403 },
      );
    }

    if (action === "accept") {
      const result = await acceptInvite(invite.id, decoded.uid);
      if (!result.success) {
        return NextResponse.json({ error: result.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, action: "accepted" });
    }

    // Decline
    const result = await declineInvite(invite.id);
    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, action: "declined" });
  } catch (err) {
    logger.error("Error responding to invite:", err);
    return NextResponse.json(
      { error: "Failed to process invite response" },
      { status: 500 },
    );
  }
}
