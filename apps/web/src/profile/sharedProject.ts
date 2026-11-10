import "server-only";

import type { LinkView } from "@/exchanges/contracts";
import {
  gridStatements,
  hostOf,
  projectName,
} from "@/projectImport/statements";
import { listChecks, readImportState } from "@/projectImport/store";
import { standing } from "@/record/statements";

/**
 * What a person sees of one project that was shared with them: its name, where
 * it lives, and the facts the record can stand behind, each with who stands
 * behind it. Only facts that still hold are shown; nothing about the owner's
 * other projects is read.
 */
export async function sharedProject(
  uid: string,
  projectId: string | undefined,
  nowMs: number,
): Promise<NonNullable<LinkView["project"]> | null> {
  if (!projectId) {
    return null;
  }
  const state = await readImportState(uid);
  const project = state?.projects.find((item) => item.fullName === projectId);
  if (!state || !project) {
    return null;
  }
  const name = projectName(state, project);
  const facts = gridStatements(state, await listChecks(uid))
    .filter((statement) => statement.about === name && statement.holds)
    .filter((statement) => !statement.simulated)
    .map((statement) => ({
      says: statement.says,
      behind: `${statement.standsBehind} · checked ${standing(statement, nowMs).checked.ago}`,
    }));
  return {
    name,
    sub: project.description ?? "",
    liveUrl: project.liveUrl ? hostOf(project.liveUrl) : null,
    facts,
  };
}
