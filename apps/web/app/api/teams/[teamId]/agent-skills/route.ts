import { agentSkillsRequest } from "@/agentSkills/http";
import { teamAgentSkills } from "@/agentSkills/team";
import { buildJson } from "@/lib/http/response";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface Context {
  params: Promise<{ teamId: string }>;
}

/** GET /api/teams/[teamId]/agent-skills: what the team's agents can do, and who has each. */
export function GET(request: Request, { params }: Context) {
  return agentSkillsRequest(request, async (uid) => {
    const { teamId } = await params;
    return buildJson({ skills: await teamAgentSkills(teamId, uid) });
  });
}
