import { readWants } from "@/builders/wantsStore";
import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/week/wants: what the signed-in person wants from Buffalo, without
 * the rest of their week. Changed by PUT /api/week { action: "wants" }.
 */
export function GET(request: Request) {
  return recordRoute(request, async (grant) =>
    grant.scopes === "person" || grant.scopes.includes("read")
      ? buildJson({ wants: await readWants(adminDb, grant.principalId) })
      : buildJson({ error: "This key may not read" }, 403),
  );
}
