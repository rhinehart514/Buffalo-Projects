import { loopActionSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { actOnLoop } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string; loopId: string }>;
}

/** POST /api/projects/:id/loops/:loopId { action: claim | release | close } */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const params = await context.params;
    const projectId = recordIdSchema.parse(params.projectId);
    const loopId = recordIdSchema.parse(params.loopId);
    const action = await readRecordBody(request, loopActionSchema);
    return buildJson({
      loop: await actOnLoop(
        adminDb,
        grant,
        projectId,
        loopId,
        action,
        new Date(),
      ),
    });
  });
}
