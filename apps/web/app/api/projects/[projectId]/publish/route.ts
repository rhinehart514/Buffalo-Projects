import { recordIdSchema } from "@buffalo/schema";
import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { setPublished } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

const publishSchema = z
  .object({
    eventIds: z.array(recordIdSchema).min(1).max(50),
    published: z.boolean(),
  })
  .strict();

/** POST /api/projects/:id/publish { eventIds, published }: a person's choice, never a key's. */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const projectId = recordIdSchema.parse((await context.params).projectId);
      const input = await readRecordBody(request, publishSchema);
      return buildJson({
        changed: await setPublished(
          adminDb,
          grant,
          projectId,
          input.eventIds,
          input.published,
          new Date(),
        ),
      });
    },
    { personOnly: true },
  );
}
