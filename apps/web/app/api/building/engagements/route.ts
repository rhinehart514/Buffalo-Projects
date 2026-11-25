import { authenticatedBuildRequest } from "@/building/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { BuildInvalid } from "@/lib/operationErrors";
import { builderEngagementCommandSchema } from "@/projectEngagements/contracts";
import {
  executeBuilderEngagement,
  listOwnedEngagements,
  listPartyEngagements,
  listProjectEngagements,
} from "@/projectEngagements/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * One Project's engagements (any Project reader), every engagement on
 * Projects you own, or with `?as=party` every one that names you.
 */
export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const params = new URL(request.url).searchParams;
    const ownerId = params.get("ownerId");
    const projectId = params.get("projectId");
    if (Boolean(ownerId) !== Boolean(projectId)) {
      throw new BuildInvalid("Send both ownerId and projectId");
    }
    if (params.get("as") === "party") {
      return buildJson({ engagements: await listPartyEngagements(actorId) });
    }
    return buildJson({
      engagements:
        ownerId && projectId
          ? await listProjectEngagements(actorId, { ownerId, projectId })
          : await listOwnedEngagements(actorId),
    });
  });
}

export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const command = await readBuildBody(
      request,
      builderEngagementCommandSchema,
    );
    return buildJson({
      engagement: await executeBuilderEngagement(actorId, command),
    });
  });
}
