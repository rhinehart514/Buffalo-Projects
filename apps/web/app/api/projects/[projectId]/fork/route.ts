import { recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { forkInputSchema, forkProject } from "@/projectRecord/lineage";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * POST /api/projects/:id/fork { name?, clientId? }: an owner starts a new
 * project from this one, with its owners' notes and nothing else. A person's
 * act, never a key's.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      const input = await readRecordBody(request, forkInputSchema);
      return buildJson(
        {
          project: await forkProject(
            adminDb,
            grant,
            projectId,
            input,
            new Date(),
          ),
        },
        201,
      );
    },
    { personOnly: true },
  );
}
