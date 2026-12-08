import "server-only";

// The live service over Firestore, WorkEntries and Projects. Import
// pure types and helpers from "@/projects/skills" instead in client code.

import { after } from "next/server";

import { createSkillsService } from "./service";

import { getBuilderProjects } from "@/projects/repository";
import { getWorkEntries } from "@/projects/workEntries";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

export {
  createSkillRepository,
  ledgerFor,
  SkillCommandError,
  skillLedgerSchema,
  type SkillLedger,
  type SkillRepository,
} from "./repository";
export { skillCommandSchema, type SkillCommand } from "./model";
export {
  createSkillsService,
  type SkillsService,
  type SkillsServiceDependencies,
} from "./service";

/** The production skills service. */
export const skillsService = createSkillsService({
  database: adminDb,
  readEntries: getWorkEntries,
  readProjects: getBuilderProjects,
  // Vouches are cut; stored ones no longer support a skill.
  readVouches: () => Promise.resolve([]),
});

/**
 * Keep the derived ledger current after a WorkEntry is created, edited,
 * deleted or changes visibility. Never fails the write that triggered it:
 * reads recompute from current entries regardless.
 */
export async function refreshBuilderSkillsAfterWorkChange(
  uid: string,
  service: Pick<typeof skillsService, "refreshBuilderSkills"> = skillsService,
): Promise<void> {
  try {
    await service.refreshBuilderSkills(uid);
  } catch (cause) {
    logger.error("[skills] could not refresh skill ledger", cause);
  }
}

/**
 * Refresh after the response is sent, so a WorkEntry write never waits on
 * re-reading the Builder's history. Outside a request scope (scripts), runs
 * immediately in the background.
 */
export function scheduleSkillRefresh(
  uid: string,
  service: Pick<typeof skillsService, "refreshBuilderSkills"> = skillsService,
): void {
  const refresh = () => refreshBuilderSkillsAfterWorkChange(uid, service);
  try {
    after(refresh);
  } catch {
    void refresh();
  }
}
