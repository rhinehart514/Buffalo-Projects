import { recordIdSchema } from "@buffalo/schema";

import { authenticatedBuildOrAgentRequest } from "@/building/http";
import {
  responseCommandSchema,
  type PendingInviteView,
} from "@/exchanges/projectContracts";
import { responseView } from "@/exchanges/projectCore";
import {
  executeResponse,
  listIncomingResponses,
  listProjectResponses,
  listSentResponses,
  sentResponseToAsk,
} from "@/exchanges/projectStore";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { bringBackAskReply } from "@/projectRecord/askLinkStore";
import { listInvites } from "@/projects/invites";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const personally = () =>
  buildJson({ error: "Respond to an ask yourself, signed in" }, 403);

/**
 * GET /api/building/responses
 *   ?projectId[&ownerId]   what came in on a Project the caller owns or co-owns,
 *                          with its pending invites beside it, read-only.
 *                          The builder's own key may read this.
 *   ?askId                 the caller's own response to one ask. Session only.
 *   (nothing)              everything sent, and everything received. Session only.
 */
export function GET(request: Request) {
  return authenticatedBuildOrAgentRequest(request, async (actorId, actor) => {
    const query = new URL(request.url).searchParams;
    const projectId = query.get("projectId");
    if (projectId !== null) {
      const reference = {
        ownerId: query.get("ownerId") ?? actorId,
        projectId,
      };
      if (
        !recordIdSchema.safeParse(reference.ownerId).success ||
        !recordIdSchema.safeParse(reference.projectId).success
      ) {
        return buildJson({ error: "Invalid record" }, 400);
      }
      const responses = await listProjectResponses(actorId, reference);
      const invites: PendingInviteView[] = (
        await listInvites(reference.ownerId, reference.projectId)
      ).map(({ id, kind, inviteeEmail, createdAt, expiresAt }) => ({
        id,
        kind,
        inviteeEmail,
        createdAt,
        expiresAt,
      }));
      return buildJson({ responses, invites });
    }
    // What a person sent to others stays theirs: an agent key doesn't read it.
    if (actor === "agent") {
      return personally();
    }
    const askId = query.get("askId");
    if (askId !== null) {
      if (!recordIdSchema.safeParse(askId).success) {
        return buildJson({ error: "Invalid record" }, 400);
      }
      return buildJson({ response: await sentResponseToAsk(actorId, askId) });
    }
    const [sent, received] = await Promise.all([
      listSentResponses(actorId),
      listIncomingResponses(actorId),
    ]);
    return buildJson({
      sent: sent.map(responseView),
      received: received.map(responseView),
    });
  });
}

/** Responding is the person's own act: no agent key writes here until OAuth. */
export function POST(request: Request) {
  return authenticatedBuildOrAgentRequest(request, async (actorId, actor) => {
    if (actor === "agent") {
      return personally();
    }
    const command = await readBuildBody(request, responseCommandSchema);
    const response = await executeResponse(actorId, command);
    if (command.action === "respond") {
      // An ask the project record drafted hears its reply there too.
      await bringBackAskReply(adminDb, response, new Date()).catch((error) =>
        console.error("[project-record] ask reply", error),
      );
    }
    return buildJson({ response });
  });
}
