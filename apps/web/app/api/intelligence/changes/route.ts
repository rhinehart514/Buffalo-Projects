import { z } from "zod";

import { buildJson } from "@/building/http";
import { publicIntelligenceRequest } from "@/intelligence/http";
import { createKnowledgeStore } from "@/intelligence/knowledgeStore";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const inputSchema = z
  .object({
    source: z.string().trim().min(1).max(240),
    before: z.string().datetime().optional(),
  })
  .strict();
export function GET(request: Request) {
  return publicIntelligenceRequest(request, async () => {
    const input = inputSchema.parse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    return buildJson(
      await createKnowledgeStore().changes(input.source, input.before),
    );
  });
}
