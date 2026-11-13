import "server-only";

import type { Firestore } from "firebase-admin/firestore";

import type { TeamAgentSkill } from "./contracts";
import { deriveTeamAgentSkills, type SkillHolder } from "./derive";
import { listAgentSkills } from "./store";

import { adminDb } from "@/services/firebaseAdmin";
import { teamProjects, type TeamReaders } from "@/teams/view";

/**
 * Every agent skill on the team, with who has it. A teammate's skills show
 * when they sync from their own folders, or from a repository that is one of
 * the projects they let the team see; the viewer sees all of their own.
 */
export async function teamAgentSkills(
  teamId: string,
  viewer: string,
  readers?: TeamReaders,
  db: Firestore = adminDb,
): Promise<TeamAgentSkill[]> {
  const { members } = await teamProjects(teamId, viewer, readers, db);
  const holders = await Promise.all(
    members.map(async (member): Promise<SkillHolder> => {
      const shown = new Set(
        member.projects.map((project) => project.fullName.toLowerCase()),
      );
      const sources = (await listAgentSkills(member.person.uid, db)).filter(
        (stored) =>
          member.person.uid === viewer ||
          stored.source === "personal" ||
          shown.has(stored.source.slice("repo:".length).toLowerCase()),
      );
      return {
        uid: member.person.uid,
        name: member.person.name,
        login: member.person.login,
        sources,
      };
    }),
  );
  return deriveTeamAgentSkills(holders, {
    checks: members.flatMap((member) => member.checks),
    handoffs: members.flatMap((member) => member.handoffs),
  });
}
