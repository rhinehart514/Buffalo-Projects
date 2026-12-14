import { recordIdSchema, sourceAttachSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { attachAndRead } from "@/projectRecord/read/start";
import { detachSource } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * POST /api/projects/:id/sources { kind, ref, label?, countsPublicly? }: a
 * repo or site is read now, so its history is in before the nightly read.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const input = await readRecordBody(request, sourceAttachSchema);
    return buildJson(
      await attachAndRead(adminDb, grant, projectId, input, new Date()),
      201,
    );
  });
}

/** DELETE /api/projects/:id/sources?sourceId= */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const sourceId = recordIdSchema.parse(
      new URL(request.url).searchParams.get("sourceId"),
    );
    await detachSource(adminDb, grant, projectId, sourceId, new Date());
    return buildJson({ ok: true });
  });
}
