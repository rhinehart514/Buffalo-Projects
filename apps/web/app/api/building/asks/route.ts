import { recordIdSchema } from "@buffalo/schema";

import { authenticatedBuildOrAgentRequest } from "@/building/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { askCommandSchema } from "@/projectAsks/contracts";
import {
  executeAsk,
  listOwnedAsks,
  listProjectAsks,
} from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return authenticatedBuildOrAgentRequest(request, async (actorId) => {
    const projectId = new URL(request.url).searchParams.get("projectId");
    if (projectId === null) {
      return buildJson({ asks: await listOwnedAsks(actorId) });
    }
    if (!recordIdSchema.safeParse(projectId).success) {
      return buildJson({ error: "Invalid record" }, 400);
    }
    return buildJson({
      asks: await listProjectAsks(actorId, { ownerId: actorId, projectId }),
    });
  });
}
export function POST(request: Request) {
  return authenticatedBuildOrAgentRequest(request, async (actorId, actor) => {
    const command = await readBuildBody(request, askCommandSchema);
    // Publishing is the owner's approval of the exact words, given in person.
    if (actor === "agent" && command.action === "publish") {
      return buildJson(
        { error: "Publish an ask yourself, on its Project page" },
        403,
      );
    }
    return buildJson({ ask: await executeAsk(actorId, command) });
  });
}
