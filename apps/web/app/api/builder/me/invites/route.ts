import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import {
  listPendingInvitesForUser,
  resolvePendingInviteView,
} from "@/services/projectInviteService";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/me/invites
 * Get pending project invites for the current user's email.
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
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

    const enriched = (
      await Promise.all(
        invites.map(async (invite) => {
          const view = await resolvePendingInviteView(invite);
          if (!view) {
            return null;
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
            projectTitle: view.project.title,
            inviterName: view.inviter.name,
          };
        }),
      )
    ).filter((invite) => invite !== null);

    return NextResponse.json({ invites: enriched });
  } catch (err) {
    logger.error("Error fetching pending invites:", err);
    return NextResponse.json(
      { error: "Failed to fetch invites" },
      { status: 500 },
    );
  }
}
