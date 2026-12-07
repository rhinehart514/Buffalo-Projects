import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readProofPreview } from "@/projectRecord/proofStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** GET /api/projects/:id/proof/preview: what the proof shows, and what it leaves out. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson(
      await readProofPreview(adminDb, grant, projectId, new Date()),
    );
  });
}
