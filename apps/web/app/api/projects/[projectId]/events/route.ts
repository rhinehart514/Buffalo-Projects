import { recordEventsRequestSchema, recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { listEvents, recordEvents } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const pageSchema = z.object({
  before: z.string().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/** GET /api/projects/:id/events?before=&limit=: the timeline, newest first. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const url = new URL(request.url);
    const page = pageSchema.parse({
      before: url.searchParams.get("before") ?? undefined,
      limit: url.searchParams.get("limit") ?? undefined,
    });
    return buildJson(await listEvents(adminDb, grant, projectId, page));
  });
}

/** POST /api/projects/:id/events { events: [...] }: idempotent by clientId. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const body = await readRecordBody(request, recordEventsRequestSchema);
    return buildJson({
      results: await recordEvents(
        adminDb,
        grant,
        projectId,
        body.events,
        new Date(),
      ),
    });
  });
}
