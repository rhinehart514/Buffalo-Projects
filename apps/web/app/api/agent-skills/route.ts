import { putAgentSkillsSchema } from "@buffalo/schema";

import { agentSkillsRequest, readSkillsBody } from "@/agentSkills/http";
import { listAgentSkills, putAgentSkills } from "@/agentSkills/store";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/agent-skills: what you have synced, one list per source. */
export function GET(request: Request) {
  return agentSkillsRequest(request, async (uid) =>
    buildJson({ sources: await listAgentSkills(uid) }),
  );
}

/** PUT /api/agent-skills { source, skills }: replace one source's whole list. */
export function PUT(request: Request) {
  return agentSkillsRequest(request, async (uid) => {
    const body = await readSkillsBody(request, putAgentSkillsSchema);
    await putAgentSkills(uid, body.source, body.skills);
    return buildJson({ source: body.source, count: body.skills.length });
  });
}
