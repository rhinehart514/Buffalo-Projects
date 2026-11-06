import { authenticatedBuildRequest } from "@/building/http";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { responseCommandSchema } from "@/projectAsks/contracts";
import { executeAskResponse, listAskResponses } from "@/projectAsks/responses";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) =>
    buildJson(await listAskResponses(actorId)),
  );
}
export function POST(request: Request) {
  return authenticatedBuildRequest(request, async (actorId) => {
    const command = await readBuildBody(request, responseCommandSchema);
    return buildJson({ response: await executeAskResponse(actorId, command) });
  });
}
