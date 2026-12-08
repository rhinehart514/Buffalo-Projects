import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readProjectFunding } from "@/projectRecord/funding";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { todayIso } from "@/time/buffaloDate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const querySchema = z.object({
  program: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{1,80}$/u, "A /funding program id")
    .optional(),
});

/**
 * GET /api/projects/:id/funding?program=: open programs for this project by
 * its confirmed company facts, or one program's packet. Private to the
 * project's people and their agents; the public MCP never reads it.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const query = querySchema.parse({
      program: new URL(request.url).searchParams.get("program") ?? undefined,
    });
    return buildJson(
      await readProjectFunding(adminDb, grant, projectId, {
        programId: query.program,
        today: todayIso(),
        now: new Date(),
      }),
    );
  });
}
