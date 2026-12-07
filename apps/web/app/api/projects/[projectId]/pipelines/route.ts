import { pipelineStartSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { listPipelines, startPipeline } from "@/projectRecord/pipelineStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** GET /api/projects/:id/pipelines: the project's pipelines, newest first. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson({
      pipelines: await listPipelines(adminDb, grant, projectId),
    });
  });
}

/**
 * POST /api/projects/:id/pipelines { title | loopId, hops, clientId? }: pass one
 * piece of work along a chain of hands. The first hop gets it now.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, pipelineStartSchema);
    return buildJson({
      pipeline: await startPipeline(
        adminDb,
        grant,
        projectId,
        input,
        new Date(),
      ),
    });
  });
}
