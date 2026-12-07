import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { stopSchedule } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ runId: string }>;
}

/** DELETE /api/projects/runs/:id: stop a schedule; runs already out keep going. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const runId = recordIdSchema.parse((await context.params).runId);
    await stopSchedule(adminDb, grant, runId);
    return buildJson({ stopped: runId });
  });
}
