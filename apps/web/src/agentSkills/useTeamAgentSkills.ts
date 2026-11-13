"use client";

import { useEffect, useState } from "react";

import { agentSkillsClient } from "./client";
import type { TeamAgentSkill } from "./contracts";

import { teamClient } from "@/teams/client";

export type TeamAgentSkillsRead =
  | { status: "loading" | "error" }
  | { status: "ready"; skills: TeamAgentSkill[] };

/**
 * The agent skills of the viewer's team (their first one), or none when they
 * are on no team. A failed read is its own state so a caller can carry on
 * without it.
 */
export function useTeamAgentSkills(teamId?: string): TeamAgentSkillsRead {
  const [read, setRead] = useState<TeamAgentSkillsRead>({ status: "loading" });
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const id = teamId ?? (await teamClient.mine())[0]?.id;
        const skills = id ? await agentSkillsClient.team(id) : [];
        if (live) {
          setRead({ status: "ready", skills });
        }
      } catch {
        if (live) {
          setRead({ status: "error" });
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [teamId]);
  return read;
}
