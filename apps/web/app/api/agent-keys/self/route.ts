import { buildJson } from "@/lib/http/response";
import { recordRoute } from "@/projectRecord/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/agent-keys/self: who this credential acts as. An agent learns the
 * holder and name its writes are attributed to, so it can recognise its own
 * events and keep retries idempotent across a key rotation.
 */
export function GET(request: Request) {
  return recordRoute(request, (grant) =>
    Promise.resolve(buildJson({ actor: grant.actor, scopes: grant.scopes })),
  );
}
