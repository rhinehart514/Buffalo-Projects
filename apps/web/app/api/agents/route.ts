import { buildJson } from "@/lib/http/response";
import { readAgents } from "@/projectRecord/agents";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/agents: the agents a person connected, what each may do and reach,
 * its last twelve weeks of recorded events, and what agents recorded lately.
 * A key with read scope sees the same through its own reach; nothing here
 * changes a key.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson(await readAgents(adminDb, grant, new Date())),
  );
}
