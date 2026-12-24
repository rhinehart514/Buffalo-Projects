import type { Answer, agentsAnswerSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readAgentCalls } from "@/projectRecord/agentCallStore";
import { readAgents } from "@/projectRecord/agents";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/agents: the agents a person connected, what each may do and reach,
 * its last twelve weeks of recorded events, what agents recorded lately, and
 * the record tools they called (`calls`; null when that read failed).
 * A key with read scope sees the same through its own reach; nothing here
 * changes a key.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const now = new Date();
    const [view, calls] = await Promise.all([
      readAgents(adminDb, grant, now),
      readAgentCalls(adminDb, grant, now).catch(() => null),
    ]);
    return buildJson({ ...view, calls } satisfies Answer<
      typeof agentsAnswerSchema
    >);
  });
}
