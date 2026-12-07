import { recordAskDraftSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { draftRecordAsk } from "@/projectRecord/askLinkStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * POST /api/projects/:id/asks { loopId, title?, text?, reach? }: draft an ask
 * for outside help from one open item. People and agents draft; publishing is
 * a person's, on the project's page.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, recordAskDraftSchema);
    return buildJson(
      await draftRecordAsk(adminDb, grant, projectId, input, new Date()),
    );
  });
}
