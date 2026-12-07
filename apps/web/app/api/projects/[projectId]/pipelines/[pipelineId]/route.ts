import { pipelineActionSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { actOnPipeline, readPipeline } from "@/projectRecord/pipelineStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string; pipelineId: string }>;
}

/** GET /api/projects/:id/pipelines/:pipelineId: where the chain stands. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const params = await context.params;
    return buildJson({
      pipeline: await readPipeline(
        adminDb,
        grant,
        recordIdSchema.parse(params.projectId),
        recordIdSchema.parse(params.pipelineId),
      ),
    });
  });
}

/** POST { action: "advance" | "stop" }: a person moves a waiting chain on, or stops it. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const params = await context.params;
      const action = await readRecordBody(request, pipelineActionSchema);
      return buildJson({
        pipeline: await actOnPipeline(
          adminDb,
          grant,
          recordIdSchema.parse(params.projectId),
          recordIdSchema.parse(params.pipelineId),
          action,
          new Date(),
        ),
      });
    },
    { personOnly: true },
  );
}
