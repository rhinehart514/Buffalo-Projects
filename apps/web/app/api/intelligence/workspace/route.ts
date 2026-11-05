import { privateIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { workspaceCommandSchema } from "@/intelligence/workspaceContracts";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return privateIntelligenceRequest(request, async (ownerId) =>
    buildJson(await createIntelligenceRuntime().view(ownerId)),
  );
}
export function POST(request: Request) {
  return privateIntelligenceRequest(request, async (ownerId) => {
    const command = await readBuildBody(request, workspaceCommandSchema);
    return buildJson({
      workspace: await createIntelligenceRuntime().command(ownerId, command),
    });
  });
}
