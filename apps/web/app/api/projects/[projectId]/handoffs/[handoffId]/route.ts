import { handoffUpdateSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { updateHandoff } from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string; handoffId: string }>;
}

/** PATCH /api/projects/:id/handoffs/:handoffId { state, message?, artifacts? } */
export function PATCH(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const params = await context.params;
    const projectId = recordIdSchema.parse(params.projectId);
    const handoffId = recordIdSchema.parse(params.handoffId);
    const body = await readRecordBody(request, handoffUpdateSchema);
    return buildJson({
      handoff: await updateHandoff(
        adminDb,
        grant,
        projectId,
        handoffId,
        body,
        new Date(),
      ),
    });
  });
}
