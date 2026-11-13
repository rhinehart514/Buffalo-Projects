import { projectCheckSchema } from "@buffalo/schema";
import { z } from "zod";

import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { projectImportRequest } from "@/projectImport/http";
import { callerPoster } from "@/projectImport/poster";
import { putChecks } from "@/projectImport/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  checks: z.array(projectCheckSchema).min(1).max(60),
});

/**
 * PUT /api/project-import/checks: the owner's agent records what it found.
 * One write per cell; a newer run replaces the older one.
 */
export function PUT(request: Request) {
  return projectImportRequest(request, async (uid, actor) => {
    const body = await readBuildBody(request, bodySchema);
    // postedBy comes from the authenticated caller; the body can't carry one.
    await putChecks(uid, body.checks, await callerPoster(uid, actor));
    return buildJson({ count: body.checks.length });
  });
}
