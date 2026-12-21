import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { addedPathSchema } from "@/projectRecord/added";
import {
  addToProject,
  readAdded,
  takeOffProject,
} from "@/projectRecord/addedStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const bodySchema = z.object({ path: addedPathSchema });

/** GET /api/projects/:id/added: the jobs, events and funding its people added. */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson({
      added: await readAdded(adminDb, grant, projectId, new Date()),
    });
  });
}

/** PUT /api/projects/:id/added { path }: add what is on that page; idempotent. */
export function PUT(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const { path } = await readRecordBody(request, bodySchema);
    await addToProject(adminDb, grant, projectId, path, new Date());
    return buildJson({ ok: true });
  });
}

/** DELETE /api/projects/:id/added { path }: take it off for everyone on it. */
export function DELETE(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const { path } = await readRecordBody(request, bodySchema);
    await takeOffProject(adminDb, grant, projectId, path);
    return buildJson({ ok: true });
  });
}
