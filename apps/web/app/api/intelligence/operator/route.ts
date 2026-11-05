import { z } from "zod";

import { POLICY_VERSION, QUESTION_VERSION } from "@/intelligence/contracts";
import { privateIntelligenceRequest } from "@/intelligence/http";
import {
  createKnowledgeStore,
  refreshKnowledge,
} from "@/intelligence/knowledgeStore";
import { operatorHealthSchema } from "@/intelligence/operatorContracts";
import { intelligenceActivation } from "@/intelligence/policy";
import { JEV_MODEL } from "@/intelligence/providers/jev";
import { runDueWatches } from "@/intelligence/runtime";
import { createPublicCorpusReader } from "@/intelligence/sources";
import { verifyAdmin } from "@/lib/http/adminAuth";
import { readBuildBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { isJevConfigured } from "@/services/jev";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const commandSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("refresh_sources"),
      dryRun: z.boolean().default(true),
    })
    .strict(),
  z.object({ action: z.literal("run_watches") }).strict(),
]);
export function GET(request: Request) {
  return privateIntelligenceRequest(request, async () => {
    if (!(await verifyAdmin(request))) {
      return buildJson({ error: "Operator access required" }, 403);
    }
    const [health, corpus] = await Promise.all([
      createKnowledgeStore().health(),
      createPublicCorpusReader().read(new Date()),
    ]);
    return buildJson(
      operatorHealthSchema.parse({
        health,
        coverage: corpus.coverage,
        policyVersion: POLICY_VERSION,
        questionVersion: QUESTION_VERSION,
        configuredModel: JEV_MODEL,
        modelConfigured: isJevConfigured(),
        shadowEnabled: intelligenceActivation().shadowEnabled,
        modelRankingEnabled: intelligenceActivation().modelRankingEnabled,
        externalDeliveryEnabled: false,
        evaluatedAt: new Date().toISOString(),
      }),
    );
  });
}
export function POST(request: Request) {
  return privateIntelligenceRequest(request, async () => {
    if (!(await verifyAdmin(request))) {
      return buildJson({ error: "Operator access required" }, 403);
    }
    const command = await readBuildBody(request, commandSchema);
    return buildJson(
      command.action === "refresh_sources"
        ? await refreshKnowledge(command.dryRun)
        : await runDueWatches(),
    );
  });
}
