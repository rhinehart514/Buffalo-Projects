import { cycleCommandSchema } from "@/buildCycles/contracts";
import { executeBuildCycle, listBuildCycles } from "@/buildCycles/service";
import { authenticatedBuildRequest } from "@/building/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) =>
    buildJson({ cycles: await listBuildCycles(actorId) }),
  );
}

export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const command = await readBuildBody(request, cycleCommandSchema);
    return buildJson({ cycle: await executeBuildCycle(actorId, command) });
  });
}
