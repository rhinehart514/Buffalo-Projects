import "server-only";

import type { Exchange, LinkView } from "@/exchanges/contracts";
import type { ImportedProject } from "@/projectImport/github";
import {
  LINKED_OWNER,
  choiceFor,
  findByWorkProject,
  findProject,
  sharingOf,
  type ImportState,
} from "@/projectImport/model";
import { pictureOf } from "@/projectImport/picture";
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

/**
 * Where a reader goes to open the project: its live site, else its repository
 * when that is public. A private repository is never offered.
 */
export function openAddress(
  project: Pick<ImportedProject, "liveUrl" | "private" | "owner" | "fullName">,
): string | null {
  if (project.liveUrl && /^https?:\/\//i.test(project.liveUrl)) {
    return project.liveUrl;
  }
  return !project.private && project.owner !== LINKED_OWNER
    ? `https://github.com/${project.fullName}`
    : null;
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
  // TRANSITION: an Exchange written before Work Project ids were tied names
  // its Grid entry ("owner/repo", "link/slug"); a Work Project id never holds
  // a slash. Delete the fallback once `pnpm project-identity:migrate
  // --apply` has run in production.
  const project = state
    ? (findByWorkProject(state, projectId) ??
      (projectId.includes("/") ? findProject(state, projectId) : undefined))
    : undefined;
  if (!state || !project) {
    return null;
  }
  return opensFor(state, project, exchange.with)
    ? { state, project }
    : "closed";
}

/**
 * The picture this reader may load, when there is one. One the owner put up
 * is already at an address made for showing it; the page's own is fetched.
 */
export async function sharedPicture(
  uid: string,
  exchange: Pick<Exchange, "about" | "with">,
): Promise<{ url: string; uploaded: boolean } | null> {
  const shared = await sharedWith(uid, exchange);
  if (!shared || shared === "closed") {
    return null;
  }
  const choice = choiceFor(shared.state, shared.project);
  const url = pictureOf(shared.project, choice);
  return url ? { url, uploaded: Boolean(choice.picture) } : null;
}

/**
 * Whether this reader may pass the project on. Anyone holding a link may,
 * unless the owner keeps it to a team.
 */
export async function canPassOn(
  uid: string,
  exchange: Pick<Exchange, "about" | "with">,
): Promise<boolean> {
  const shared = await sharedWith(uid, exchange);
  return (
    shared !== null &&
    shared !== "closed" &&
    sharingOf(choiceFor(shared.state, shared.project)) !== "team"
  );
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
  // A connection's Results never reach a link; connections were cut.
  const checks = (await listChecks(uid)).filter(
    (check) => check.postedBy?.kind !== "connection",
  );
  const facts = gridStatements(state, checks)
    .filter((statement) => statement.about === name && statement.holds)
    .filter((statement) => !statement.simulated)
    .map((statement) => ({
      says: statement.says,
      behind: `${statement.standsBehind} · checked ${standing(statement, nowMs).checked.ago}`,
    }));
  return {
    name,
    sub: choiceFor(state, project).description ?? project.description ?? "",
    liveUrl: project.liveUrl ? hostOf(project.liveUrl) : null,
    openUrl: openAddress(project),
    picture: Boolean(pictureOf(project, choiceFor(state, project))),
    facts,
  };
}
