import { authenticatedBuildRequest } from "@/building/http";
import { loadBuildWorkspace } from "@/building/workspace";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) =>
    buildJson(
      await loadBuildWorkspace(actorId, Boolean(await verifyAdmin(request))),
    ),
  );
}
