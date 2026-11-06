import { privateIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return privateIntelligenceRequest(request, async (ownerId) =>
    buildJson(await createIntelligenceRuntime().export(ownerId)),
  );
}
