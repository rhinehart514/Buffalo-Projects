import {
  type Answer,
  type changesAnswerSchema,
  changesCursorSchema,
  recordIdSchema,
} from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readChanges } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const querySchema = z.object({
  since: changesCursorSchema.optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

/**
 * GET /api/projects/:id/changes?since=: what was recorded after the cursor,
 * oldest first, each with who did it, its data, its source and when that
 * source last stood behind it. The last minute can come again (same ids), so
 * a slow write is never skipped. Without `since`, only where to start.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const url = new URL(request.url);
    const query = querySchema.parse({
      since: url.searchParams.get("since") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    return buildJson(
      (await readChanges(adminDb, grant, projectId, {
        since: query.since,
        limit: query.limit,
        now: new Date(),
      })) satisfies Answer<typeof changesAnswerSchema>,
    );
  });
}
