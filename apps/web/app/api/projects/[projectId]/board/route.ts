import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readProjectBoard } from "@/projectRecord/board";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/board: the board the project room shows. A lane per
 * person with their week, last done and Next; who holds what; the money open
 * by the confirmed company facts. Private to the project's people and the
 * agents they let read it; an agent sees names, never "You".
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson(
      await readProjectBoard(adminDb, grant, projectId, new Date()),
    );
  });
}
