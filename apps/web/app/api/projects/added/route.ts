import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import {
  ADDED_PROJECTS_MAX,
  type AddedAcrossRead,
} from "@/projectRecord/added";
import { readAddedAcross } from "@/projectRecord/addedStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const bodySchema = z.object({
  projectIds: z.array(recordIdSchema).max(ADDED_PROJECTS_MAX),
});

/**
 * POST /api/projects/added { projectIds }: what is on each of these projects,
 * as GET /api/projects/:id/added answers for one. It only reads; the ids are
 * in the body because a long list doesn't fit an address. One that can't be
 * read is left out.
 */
export function POST(request: Request) {
  return recordRoute(request, async (grant) => {
    const { projectIds } = await readRecordBody(request, bodySchema);
    return buildJson({
      added: await readAddedAcross(adminDb, grant, projectIds, new Date()),
    } satisfies AddedAcrossRead);
  });
}
