import { authenticatedBuildRequest } from "@/building/http";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { productionCommandSchema } from "@/weeklyProduction/contracts";
import {
  executeProduction,
  listOwnedOutputs,
} from "@/weeklyProduction/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    if (!(await verifyAdmin(request))) {
      return buildJson({ error: "Team operator access is required" }, 403);
    }
    return buildJson({ outputs: await listOwnedOutputs(actorId) });
  });
}

export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    if (!(await verifyAdmin(request))) {
      return buildJson({ error: "Team operator access is required" }, 403);
    }
    const command = await readBuildBody(request, productionCommandSchema);
    return buildJson({ output: await executeProduction(actorId, command) });
  });
}
