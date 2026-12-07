import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { markSeen } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** POST /api/projects/:id/seen: "since you looked" starts from now, for this person. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      await markSeen(adminDb, grant, projectId, new Date());
      return buildJson({ ok: true });
    },
    { personOnly: true },
  );
}
