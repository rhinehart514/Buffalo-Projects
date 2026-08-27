import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getBuilder } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { listPendingInvitesForUser } from "@/services/projectInviteService";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/me/invites
 * Get pending project invites for the current user's email.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  if (!decoded.email) {
    return NextResponse.json({ invites: [] });
  }

  try {
    const invites = await listPendingInvitesForUser(decoded.email);

    // Enrich with project and inviter details
    const enriched = await Promise.all(
      invites.map(async (invite) => {
        // Look up owner ID from invite doc
        const inviteDoc = await adminDb
          .collection("project_invites")
          .doc(invite.id)
          .get();
        const ownerId = inviteDoc.data()?.["ownerId"] as string;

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

          projectTitle =
            (projectSnap.data()?.["title"] as string) || projectTitle;
          inviterName = inviter?.name || inviter?.handle || inviterName;
        }

        return {
          id: invite.id,
          projectId: invite.projectId,
          role: invite.role,
          // Make the authority tier visible before acceptance. Older invite
          // documents have no kind and are collaborators by definition.
          kind: invite.kind ?? "collaborator",
          status: invite.status,
          inviteToken: invite.inviteToken,
          createdAt: invite.createdAt.toISOString(),
          projectTitle,
          inviterName,
        };
      }),
    );

    return NextResponse.json({ invites: enriched });
  } catch (err) {
    logger.error("Error fetching pending invites:", err);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 },
    );
  }
}
