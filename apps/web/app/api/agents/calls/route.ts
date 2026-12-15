import { z } from "zod";

import { buildJson } from "@/lib/http/response";
import { readAgentCalls } from "@/projectRecord/agentCallStore";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sinceSchema = z.iso.datetime().nullable().catch(null);

/**
 * GET /api/agents/calls?since=: the record tools agents called since an
 * earlier read, newest first, so an open Agents page adds them as they
 * arrive. Without since, the last 24 hours' strip comes too. The same rules
 * as GET /api/agents: a person sees their agents' calls, a key through its
 * own reach.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) => {
    const since = sinceSchema.parse(
      new URL(request.url).searchParams.get("since"),
    );
    return buildJson(await readAgentCalls(adminDb, grant, new Date(), since));
  });
}
