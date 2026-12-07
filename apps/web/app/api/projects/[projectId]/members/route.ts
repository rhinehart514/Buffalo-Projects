import { memberRoleSchema, recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { changeProjectMembers } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const changeSchema = z
  .object({
    add: z.record(recordIdSchema, memberRoleSchema).optional(),
    remove: z.array(recordIdSchema).max(20).optional(),
  })
  .strict();

/** POST /api/projects/:id/members { add?, remove? }: people only, never a key. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      const change = await readRecordBody(request, changeSchema);
      return buildJson({
        project: await changeProjectMembers(
          adminDb,
          grant,
          projectId,
          change,
          new Date(),
        ),
      });
    },
    { personOnly: true },
  );
}
