import { handoffCreateSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import {
  createHandoff,
  listProjectHandoffs,
} from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/handoffs?state=open|all: open first, newest first,
 * and canHandTo: who on the project a handoff can go to.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const state = new URL(request.url).searchParams.get("state");
    return buildJson(
      await listProjectHandoffs(adminDb, grant, projectId, {
        openOnly: state !== "all",
      }),
    );
  });
}

/** POST /api/projects/:id/handoffs: hand off work; idempotent by clientId. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const body = await readRecordBody(request, handoffCreateSchema);
    return buildJson({
      handoff: await createHandoff(adminDb, grant, projectId, body, new Date()),
    });
  });
}
