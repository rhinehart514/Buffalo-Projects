import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { readInbox } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/projects/inbox: what has been handed to this caller. An agent sees
 * items handed to it by name or to its person; a person sees items handed to
 * them. Scheduled skill runs that are due go out on the way.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    buildJson({ items: await readInbox(adminDb, grant, new Date()) }),
  );
}
