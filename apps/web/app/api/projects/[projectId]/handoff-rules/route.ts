import {
  type Answer,
  type handoffRuleAnswerSchema,
  recordIdSchema,
  switchboardChangeSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { changeRules } from "@/projectRecord/handoffRulesAsks";
import { readProjectRules } from "@/projectRecord/handoffStore";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/**
 * GET /api/projects/:id/handoff-rules: the rules in force on a project (from
 * its team, or itself in no team), its standing routes, and routes its
 * history suggests (12/17).
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    return buildJson(await readProjectRules(adminDb, grant, projectId));
  });
}

/**
 * POST /api/projects/:id/handoff-rules { rule, on } | { route } | { removeRoute }:
 * a signed-in owner changes them at once; an agent only asks its person to
 * turn a rule on or confirm a route, with an approval on a handoff.
 */
export function POST(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const body = await readRecordBody(request, switchboardChangeSchema);
    const result = await changeRules(
      adminDb,
      grant,
      projectId,
      body,
      new Date(),
    );
    const answer = {
      ...result,
      rules: await readProjectRules(adminDb, grant, projectId),
    };
    return buildJson(answer satisfies Answer<typeof handoffRuleAnswerSchema>);
  });
}
