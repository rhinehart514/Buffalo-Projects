import { discoverInputSchema } from "@/intelligence/contracts";
import { publicIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function POST(request: Request) {
  return publicIntelligenceRequest(request, async () => {
    const input = await readBuildBody(request, discoverInputSchema);
    return buildJson(await createIntelligenceRuntime().discover(input));
  });
}
