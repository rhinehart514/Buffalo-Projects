import { buildJson, readBuildBody } from "@/building/http";
import { privateIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { refreshSchema } from "@/intelligence/workspaceContracts";
import { verifyAdmin } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request) {
  return privateIntelligenceRequest(request, async (ownerId) => {
    const input = await readBuildBody(request, refreshSchema);
    if (input.shadow && !(await verifyAdmin(request))) {
      return buildJson({ error: "Operator review is required" }, 403);
    }
    return buildJson(
      await createIntelligenceRuntime().refresh(
        ownerId,
        input.expectedRevision,
        input.intentId,
        input.shadow,
      ),
    );
  });
}
