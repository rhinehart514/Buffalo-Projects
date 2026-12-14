import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readHandoff } from "@/projectRecord/handoffStore";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ handoffId: string }>;
}

/** GET /api/handoffs/:handoffId: one handoff, for anyone who can read its project. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const handoffId = recordIdSchema.parse((await context.params).handoffId);
    return buildJson({
      handoff: await readHandoff(adminDb, grant, handoffId),
    });
  });
}
