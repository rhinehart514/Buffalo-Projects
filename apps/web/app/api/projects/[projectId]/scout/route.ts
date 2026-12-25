import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { scoutLookSchema, scoutMoveSchema } from "@/scout/contracts";
import { scoutOpen } from "@/scout/gate";
import {
  forgetScoutAnswer,
  readScout,
  saveScoutAnswer,
  saveScoutLook,
  stopScout,
} from "@/scout/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}
type Grant = Parameters<Parameters<typeof recordRoute>[1]>[0];

/** Off for everyone, it answers before anyone is looked up; the store checks who. */
async function scoutRoute(
  request: Request,
  context: RouteContext,
  change: (grant: Grant, projectId: string, now: Date) => Promise<void>,
): Promise<Response> {
  if (!scoutOpen()) {
    return buildJson({ error: "Not found" }, 404);
  }
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const now = new Date();
    await change(grant, projectId, now);
    return buildJson(await readScout(adminDb, grant, projectId, now));
  });
}

/** GET /api/projects/:id/scout: what it looks for, what fits today and what came back. */
export async function GET(request: Request, context: RouteContext) {
  return scoutRoute(request, context, () => Promise.resolve());
}

/** PUT: say what to look for. */
export async function PUT(request: Request, context: RouteContext) {
  return scoutRoute(request, context, async (grant, projectId, now) =>
    saveScoutLook(
      adminDb,
      grant,
      projectId,
      await readRecordBody(request, scoutLookSchema),
      now,
    ),
  );
}

/** POST: keep that someone asked and what came back, or `{ forget }` it. */
export async function POST(request: Request, context: RouteContext) {
  return scoutRoute(request, context, async (grant, projectId, now) => {
    const move = await readRecordBody(request, scoutMoveSchema);
    await ("forget" in move
      ? forgetScoutAnswer(adminDb, grant, projectId, move.forget)
      : saveScoutAnswer(adminDb, grant, projectId, move, now));
  });
}

/** DELETE: stop looking. */
export async function DELETE(request: Request, context: RouteContext) {
  return scoutRoute(request, context, async (grant, projectId) =>
    stopScout(adminDb, grant, projectId),
  );
}
