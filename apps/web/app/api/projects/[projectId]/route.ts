import { projectPatchSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { readBrief, updateProject } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** GET /api/projects/:id: the brief (state, sources, open loops, recent events). */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson(await readBrief(adminDb, grant, projectId, new Date()));
  });
}

/** PATCH /api/projects/:id { expectedRevision, name?, line?, status?, visibility? } */
export function PATCH(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const patch = await readRecordBody(request, projectPatchSchema);
    return buildJson({
      project: await updateProject(
        adminDb,
        grant,
        projectId,
        patch,
        new Date(),
      ),
    });
  });
}
