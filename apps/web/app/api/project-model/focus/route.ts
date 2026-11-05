import { projectReferenceSchema, recordIdSchema } from "@buffalo/schema";
import { focusRequestSchema } from "@buffalo/schema";
import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectFromQuery, projectModelRequest } from "@/projectModel/http";
import { endFocus, readPresence, reportFocus } from "@/projectModel/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/project-model/focus?projectId=… — who else is working on this Project. */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const reference = await projectFromQuery(request, actorId);
    return buildJson(await readPresence(actorId, reference));
  });
}

/** POST /api/project-model/focus { project, focus } — report this session; returns everyone. */
export function POST(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, focusRequestSchema);
    return buildJson(await reportFocus(actorId, body.project, body.focus));
  });
}

const endSchema = z
  .object({ project: projectReferenceSchema, sessionId: recordIdSchema })
  .strict();

/** DELETE /api/project-model/focus { project, sessionId } — this session ended. */
export function DELETE(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const body = await readBuildBody(request, endSchema);
    await endFocus(actorId, body.project, body.sessionId);
    return buildJson({ ok: true });
  });
}
