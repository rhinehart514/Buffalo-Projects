import { agentSkillsInputSchema } from "@buffalo/schema";

import { buildJson } from "@/lib/http/response";
import { readRecordBody, recordRoute } from "@/projectRecord/http";
import { setAgentSkills } from "@/projectRecord/store";
import { adminDb } from "@/services/firebaseAdmin";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * PUT /api/agent-keys/self/skills { skills }: what this agent can do, from its
 * own SKILL.md files (name and one line each, never the instructions).
 */
export function PUT(request: Request) {
  return recordRoute(request, async (grant) => {
    const { skills } = await readRecordBody(request, agentSkillsInputSchema);
    return buildJson({
      synced: await setAgentSkills(adminDb, grant, skills, new Date()),
    });
  });
}
