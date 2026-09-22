import { buildJson } from "@/building/http";
import { contextInputSchema } from "@/intelligence/context";
import { publicIntelligenceRequest } from "@/intelligence/http";
import { createIntelligenceRuntime } from "@/intelligence/runtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export function GET(request: Request) {
  return publicIntelligenceRequest(request, async () => {
    const id = new URL(request.url).searchParams.get("id");
    return buildJson(
      await createIntelligenceRuntime().inspect(
        contextInputSchema.parse({ id }),
      ),
    );
  });
}
