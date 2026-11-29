import "server-only";

import { createHash } from "node:crypto";

import type { ImportedProject } from "./github";
import {
  choiceFor,
  findProject,
  workProjectIdOf,
  LINKED_OWNER,
  type ImportState,
} from "./model";
import { readImportState, tieWorkProject } from "./store";

import type { Project } from "@/domain/projectContract";
import { repositoryOf } from "@/projects/matchingEvidence";
import { getProjects, projectDocument } from "@/projects/repository";
import {
  createOrReadReservedProject,
  type CreateProjectInput,
} from "@/projects/service";
import { logger } from "@/utils/logger";

type NamedProject = Pick<Project, "id" | "githubRepoUrl">;

/** What ensuring a Work Project needs from storage, so tests can stand in. */
export interface WorkProjectDependencies {
  readState: (uid: string) => Promise<ImportState | null>;
  listProjects: (uid: string) => Promise<readonly NamedProject[]>;
  readProject: (uid: string, id: string) => Promise<{ id: string } | null>;
  createProject: (
    uid: string,
    input: CreateProjectInput,
    id: string,
  ) => Promise<{ id: string }>;
  /**
   * Ties the entry unless it already has a tie, and says which Work Project it
   * is tied to. `replacing` names a tie to a record that has gone.
   */
  tie: (
    uid: string,
    gridId: string,
    workProjectId: string,
    replacing?: string,
  ) => Promise<string>;
}

export const workProjectDefaults: WorkProjectDependencies = {
  readState: (uid) => readImportState(uid),
  listProjects: (uid) => getProjects(uid),
  // Whether the record is there; its content is not needed to tie to it.
  readProject: async (uid, id) =>
    (await projectDocument(uid, id).get()).exists ? { id } : null,
  createProject: (uid, input, id) =>
    createOrReadReservedProject(uid, input, id),
  tie: (uid, gridId, id, replacing) =>
    tieWorkProject(uid, gridId, id, undefined, replacing),
};

/**
 * The id a Grid entry's Work Project is made under. It is fixed by the person
 * and the entry, so two requests at once make one record, and an entry added,
 * removed and added again gets its old record back.
 */
export function reservedWorkProjectId(uid: string, gridId: string): string {
  const hash = createHash("sha256")
    .update(`${uid}\n${gridId.toLowerCase()}`)
    .digest("hex");
  return `grid-${hash.slice(0, 32)}`;
}

/** The repository a Grid entry is, as `owner/name`; none for one added by address. */
function repositoryOfEntry(entry: ImportedProject): string | null {
  return entry.owner === LINKED_OWNER ? null : entry.fullName;
}

/** The private Work Project that stands for a Grid entry: its name and the owner's line. */
function newWorkProject(
  state: ImportState,
  entry: ImportedProject,
): CreateProjectInput {
  const choice = state.choices[entry.fullName];
  const input: CreateProjectInput = {
    title: choice?.title ?? entry.name,
    privacy: "private",
  };
  const description = choice?.description ?? entry.description;
  if (description) {
    input.description = description;
  }
  // A private repository's address never goes on a record that may be opened
  // later.
  if (repositoryOfEntry(entry) && !entry.private) {
    input.githubRepoUrl = `https://github.com/${entry.fullName}`;
  }
  return input;
}

/**
 * The Work Project a Grid entry is. It is stored the first time anything needs
 * it: a Work Project that already names the entry's repository is tied once,
 * and anything else gets a new private one, so an Idea can be asked about
 * like a repository can. The person is never asked.
 */
export async function ensureWorkProject(
  uid: string,
  gridId: string,
  deps: WorkProjectDependencies = workProjectDefaults,
): Promise<string | null> {
  const state = await deps.readState(uid);
  const entry = state ? findProject(state, gridId) : undefined;
  if (!state || !entry) {
    return null;
  }
  const stored = workProjectIdOf(state, entry.fullName);
  if (stored && (await deps.readProject(uid, stored))) {
    return stored;
  }
  const repository = repositoryOfEntry(entry)?.toLowerCase();
  const named = repository
    ? (await deps.listProjects(uid)).find(
        (project) =>
          repositoryOf(project.githubRepoUrl)?.toLowerCase() === repository,
      )
    : undefined;
  const id =
    named?.id ??
    (
      await deps.createProject(
        uid,
        newWorkProject(state, entry),
        reservedWorkProjectId(uid, entry.fullName),
      )
    ).id;
  return deps.tie(uid, entry.fullName, id, stored);
}

/**
 * The Work Project a project named by the owner's own screens is. Those name
 * a Grid entry (`owner/repo`, `link/slug`); a Work Project's id never holds a
 * slash. Null when the person has no such project.
 */
export async function workProjectNamed(
  uid: string,
  name: string,
  deps: WorkProjectDependencies = workProjectDefaults,
): Promise<string | null> {
  if (name.includes("/")) {
    return ensureWorkProject(uid, name, deps);
  }
  return (await deps.readProject(uid, name)) ? name : null;
}

/**
 * A Work Project was just made naming a repository the Grid already reads:
 * they are the same project, so tie them now. A failure never undoes the
 * Work Project; the tie is made again the next time anything needs it.
 */
export async function tieNewWorkProject(
  uid: string,
  project: NamedProject,
  deps: WorkProjectDependencies = workProjectDefaults,
): Promise<void> {
  const repository = repositoryOf(project.githubRepoUrl)?.toLowerCase();
  if (!repository) {
    return;
  }
  try {
    const state = await deps.readState(uid);
    const entry = state
      ? [...state.projects, ...(state.linked ?? [])].find(
          (item) => item.fullName.toLowerCase() === repository,
        )
      : undefined;
    if (state && entry && !workProjectIdOf(state, entry.fullName)) {
      await deps.tie(uid, entry.fullName, project.id);
    }
  } catch (error) {
    logger.error("Could not tie a new Work Project to its Grid entry:", error);
  }
}

/**
 * Adding to the Grid makes the Work Project in the same breath, with nothing
 * more for the person to do. If it can't be made now (the limit on projects,
 * a failed write) the entry is still added, and it is made when something
 * first needs it.
 */
export async function ensureWorkProjectQuietly(
  uid: string,
  gridId: string,
  deps: WorkProjectDependencies = workProjectDefaults,
): Promise<void> {
  try {
    await ensureWorkProject(uid, gridId, deps);
  } catch (error) {
    logger.error("Could not make the Work Project for a Grid entry:", error);
  }
}

/**
 * Every entry the owner's Grid shows has its Work Project once an import
 * lands, so a row made from a repository can be asked about and answered like
 * an Idea. Entries the owner keeps off the Grid wait: they get theirs when
 * they are shown. A Work Project that can't be made now is made when anything
 * first needs it.
 */
export async function ensureShownWorkProjects(
  uid: string,
  deps: WorkProjectDependencies = workProjectDefaults,
): Promise<void> {
  const state = await deps.readState(uid);
  if (!state) {
    return;
  }
  for (const entry of [...state.projects, ...(state.linked ?? [])]) {
    if (choiceFor(state, entry).show) {
      await ensureWorkProjectQuietly(uid, entry.fullName, deps);
    }
  }
}
