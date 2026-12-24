import {
  type Answer,
  type agentHelpAnswerSchema,
  recordIdSchema,
} from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { agentHelp } from "@/projectRecord/agentHelp";
import { recordRoute } from "@/projectRecord/http";
import { readSourcedEvents } from "@/projectRecord/sourceReadStore";
import { adminDb } from "@/services/firebaseAdmin";
import { DAY_MS } from "@/time/duration";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ projectId: string }>;
}

/** A day more than the twelve weeks, so the first Buffalo day is whole. */
const WINDOW_MS = 85 * DAY_MS;
const COMMITS = new Set(["commit"] as const);

/**
 * GET /api/projects/:id/agent-help: of the commits the project's own
 * repositories recorded in the last twelve weeks, how many an AI agent
 * co-wrote, week by week (oldest first). Only what a source stands behind.
 */
export function GET(request: Request, context: RouteContext) {
  return recordRoute(request, async (grant) => {
    const projectId = recordIdSchema.parse((await context.params).projectId);
    const now = new Date();
    const events = await readSourcedEvents(
      adminDb,
      grant,
      projectId,
      new Date(now.getTime() - WINDOW_MS),
      COMMITS,
    );
    return buildJson({ agentHelp: agentHelp(events, now) } satisfies Answer<
      typeof agentHelpAnswerSchema
    >);
  });
}
