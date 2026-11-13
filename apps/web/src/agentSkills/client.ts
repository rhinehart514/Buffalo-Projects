// The Team page's and a new column's calls for agent skills. Client-safe.

import { teamAgentSkillsSchema, type TeamAgentSkill } from "./contracts";

import { clientRequest } from "@/lib/http/clientRequest";

export const agentSkillsClient = {
  async team(teamId: string): Promise<TeamAgentSkill[]> {
    return teamAgentSkillsSchema.parse(
      await clientRequest<unknown>(
        `/api/teams/${encodeURIComponent(teamId)}/agent-skills`,
        { cache: "no-store" },
      ),
    ).skills;
  },
};
