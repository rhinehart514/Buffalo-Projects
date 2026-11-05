import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readProjectBrief } from "@/projectModel/brief";
import { projectFromQuery, projectModelRequest } from "@/projectModel/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const optionsSchema = z.object({
  sessionId: recordIdSchema.nullable(),
  budget: z.coerce.number().int().min(1_000).max(20_000).optional(),
});

/** GET /api/project-model/brief?projectId=…[&sessionId=…][&budget=chars] */
export function GET(request: Request) {
  return projectModelRequest(request, async (actorId) => {
    const reference = await projectFromQuery(request, actorId);
    const url = new URL(request.url);
    const options = optionsSchema.parse({
      sessionId: url.searchParams.get("sessionId"),
      budget: url.searchParams.get("budget") ?? undefined,
    });
    return buildJson(
      await readProjectBrief(
        actorId,
        reference,
        options.sessionId,
        options.budget,
      ),
    );
  });
}
