import { handoffAnswerSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { answerHandoff } from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ handoffId: string }>;
}

/**
 * POST /api/handoffs/:handoffId/consent { approve, note? }: a signed-in
 * person approves or declines the step a handoff waits on. No key answers.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(
    request,
    async (grant) => {
      const handoffId = recordIdSchema.parse((await context.params).handoffId);
      const body = await readRecordBody(request, handoffAnswerSchema);
      return buildJson({
        handoff: await answerHandoff(
          adminDb,
          grant,
          handoffId,
          body,
          new Date(),
        ),
      });
    },
    { personOnly: true },
  );
}
