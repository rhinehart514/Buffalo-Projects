import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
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

const inviteActionSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

/**
 * POST /api/invites/[token]
 * Accept or decline an invite. Authenticated endpoint.
 *
 * Body:
 * - action: "accept" | "decline"
 */
export async function POST(request: Request, context: RouteContext) {
  const decoded = await verifyAuth(request, { requireBuilder: true });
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
      const result = await acceptInvite(invite.id, decoded.uid, invite.ownerId);
      if (!result.success) {
        return noStoreJson({ error: result.error }, 400);
      }
      return noStoreJson({ success: true, action: "accepted" });
    }

    // Decline
    const result = await declineInvite(invite.id, invite.ownerId);
    if (!result.success) {
      return noStoreJson({ error: result.error }, 400);
    }

    return noStoreJson({ success: true, action: "declined" });
  } catch (err) {
    logger.error("Error responding to invite:", err);
    return noStoreJson({ error: "Failed to process invite response" }, 500);
  }
}
