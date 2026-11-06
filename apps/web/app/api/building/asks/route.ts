import { authenticatedBuildRequest } from "@/building/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { askCommandSchema } from "@/projectAsks/contracts";
import { executeAsk, listOwnedAsks } from "@/projectAsks/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) =>
    buildJson({ asks: await listOwnedAsks(actorId) }),
  );
}
export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const command = await readBuildBody(request, askCommandSchema);
    return buildJson({ ask: await executeAsk(actorId, command) });
  });
}
