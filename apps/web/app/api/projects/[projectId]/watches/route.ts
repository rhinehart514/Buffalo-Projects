import { recordIdSchema, watchInputSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readWatches, unwatch, watch } from "@/projectRecord/watchStore";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** GET /api/projects/:id/watches: what's watched nightly, and what could be. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson(await readWatches(adminDb, grant, projectId, new Date()));
  });
}

/** POST /api/projects/:id/watches { site: true } | { check }: watch it nightly. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, watchInputSchema);
    return buildJson(await watch(adminDb, grant, projectId, input, new Date()));
  });
}

/** DELETE /api/projects/:id/watches?name=: stop watching it. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const name = z
      .string()
      .trim()
      .min(1)
      .max(60)
      .parse(new URL(request.url).searchParams.get("name"));
    return buildJson(
      await unwatch(adminDb, grant, projectId, name, new Date()),
    );
  });
}
