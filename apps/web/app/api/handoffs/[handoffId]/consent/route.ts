import { handoffAnswerSchema, recordIdSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { carryOutRuleAsk } from "@/projectRecord/handoffRulesAsks";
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
      // A team ask (teams/asks.ts), or an ask to turn a rule on or confirm
      // a route (handoffRulesAsks.ts), is carried out by the person's yes.
      const team = await carryOutTeamAsk(adminDb, grant, answered, now);
      return buildJson({
        handoff: await carryOutRuleAsk(adminDb, grant, team, now),
      });
    },
    { personOnly: true },
  );
}
