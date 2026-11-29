import { z } from "zod";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { readJsonBody } from "@/lib/http/body";
import { privateNoStoreJson as noStoreJson } from "@/lib/http/noStoreJson";
import { enforce } from "@/lib/http/rateLimit";
import {
  getInviteByToken,
  acceptInvite,
  declineInvite,
} from "@/projects/invites";
import { logger } from "@/utils/logger";

interface RouteContext {
  params: Promise<{ token: string }>;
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
  const decoded = await verifyBuilderSubject(request, { requireBuilder: true });
  if (!decoded) {
    // A valid, enabled sign-in with no Builder record yet: the screen sends
    // them through account setup and back to this invite instead of failing.
    const signedIn = await verifyBuilderSubject(request);
    if (signedIn) {
      return noStoreJson(
        {
          error: "Create your Buffalo Projects profile to accept this invite.",
          code: "profile_required",
        },
        409,
      );
    }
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
      rawBody = await readJsonBody(request);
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

    if (action === "accept") {
      const result = await acceptInvite(
        invite.id,
        decoded.uid,
        invite.ownerId,
        decoded.emailVerified ? decoded.email : null,
      );
      if (!result.success) {
        if (result.code === "invite_email_mismatch") {
          return noStoreJson({ error: result.error, code: result.code }, 403);
        }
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
