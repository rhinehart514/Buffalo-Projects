import { handoffAnswerSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { answerHandoff } from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { carryOutTeamAsk } from "@/teams/asks";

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
      const now = new Date();
      const answered = await answerHandoff(
        adminDb,
        grant,
        handoffId,
        body,
        now,
      );
      // A team ask (teams/asks.ts) is carried out by the person's yes.
      return buildJson({
        handoff: await carryOutTeamAsk(adminDb, grant, answered, now),
      });
    },
    { personOnly: true },
  );
}
