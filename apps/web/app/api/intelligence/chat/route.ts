import { discoverInputSchema } from "@/intelligence/contracts";
import { answerWithGateway } from "@/intelligence/gateway";
import { publicIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

export function POST(request: Request) {
  return publicIntelligenceRequest(request, async () => {
    const input = await readBuildBody(request, discoverInputSchema);
    const discovery = await createIntelligenceRuntime().discover(input);
    return buildJson(await answerWithGateway(input.request, discovery));
  });
}
