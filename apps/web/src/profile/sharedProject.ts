import "server-only";

import type { Exchange, LinkView } from "@/exchanges/contracts";
import type { ImportedProject } from "@/projectImport/github";
import { choiceFor, sharingOf, type ImportState } from "@/projectImport/model";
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
/** Whether two names are the same person, however they were typed. */
function sameName(a: string, b: string): boolean {
  const bare = (name: string) => name.trim().replace(/^@/, "").toLowerCase();
  return bare(a) === bare(b);
}

/**
 * Whether the owner still lets this reader in. A private project opens for
 * nobody. A team project opens for the people on it: those who commit to it
 * and those the owner named.
 */
export function opensFor(
  state: Pick<ImportState, "choices" | "login">,
  project: ImportedProject,
  reader: Exchange["with"],
): boolean {
  const choice = choiceFor(state, project);
  const level = sharingOf(choice);
  if (level !== "team") {
    return level !== "private";
  }
  const team = [...project.people, ...(choice.team ?? [])];
  return team.some(
    (member) =>
      sameName(member, reader.name) ||
      (reader.github !== undefined && sameName(member, reader.github)),
  );
}

async function sharedWith(
  uid: string,
  exchange: Pick<Exchange, "about" | "with">,
): Promise<{ state: ImportState; project: ImportedProject } | "closed" | null> {
  const projectId = exchange.about?.projectId;
  if (!projectId) {
    return null;
  }
  const state = await readImportState(uid);
  const project = state?.projects.find((item) => item.fullName === projectId);
  if (!state || !project) {
    return null;
  }
  return opensFor(state, project, exchange.with)
    ? { state, project }
    : "closed";
}

/** The address of the picture this reader may load, when there is one. */
export async function sharedPicture(
  uid: string,
  exchange: Pick<Exchange, "about" | "with">,
): Promise<string | null> {
  const shared = await sharedWith(uid, exchange);
  return shared && shared !== "closed"
    ? (shared.project.pictureUrl ?? null)
    : null;
}

/** "closed" when the owner has since taken the project back from this reader. */
export async function sharedProject(
  uid: string,
  exchange: Pick<Exchange, "about" | "with">,
  nowMs: number,
): Promise<NonNullable<LinkView["project"]> | "closed" | null> {
  const shared = await sharedWith(uid, exchange);
  if (!shared || shared === "closed") {
    return shared;
  }
  const { state, project } = shared;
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
    picture: Boolean(project.pictureUrl),
    facts,
  };
}
