// One-time move to the stored Work Project id: ties every Grid entry to its
// Work Project and points the Exchanges that named an entry ("owner/repo",
// "link/slug") at that Work Project instead. Pure over its dependencies, so
// the script can run it as a dry run and tests can run it on fakes.

import { findProject } from "./model";
import { ensureWorkProject, type WorkProjectDependencies } from "./workProject";

export interface IdentityMigrationDependencies extends WorkProjectDependencies {
  /** The owner's Exchanges that are about a project, and which one. */
  exchangeProjects: (
    uid: string,
  ) => Promise<readonly { id: string; projectId: string }[]>;
  retarget: (
    uid: string,
    exchangeId: string,
    projectId: string,
  ) => Promise<void>;
}

export interface IdentityMigrationReport {
  uid: string;
  entries: {
    gridId: string;
    workProjectId: string;
    did: "kept" | "tied to the Work Project that names it" | "made one";
  }[];
  exchanges: {
    id: string;
    from: string;
    to: string;
    did: "pointed at its Work Project";
  }[];
  /** Exchanges whose Grid entry is gone: left as they are. */
  unresolved: { id: string; projectId: string }[];
}

/**
 * Safe to run twice: an entry already tied is kept, and an Exchange already
 * about a Work Project (an id with no slash) is not touched. Nothing is
 * written unless `apply` is true.
 */
export async function migrateProjectIdentity(
  uid: string,
  apply: boolean,
  deps: IdentityMigrationDependencies,
): Promise<IdentityMigrationReport> {
  const report: IdentityMigrationReport = {
    uid,
    entries: [],
    exchanges: [],
    unresolved: [],
  };
  const state = await deps.readState(uid);
  if (!state) {
    return report;
  }
  let did: IdentityMigrationReport["entries"][number]["did"] = "kept";
  const watching: WorkProjectDependencies = {
    ...deps,
    createProject: async (owner, input, id) => {
      did = "made one";
      return apply ? deps.createProject(owner, input, id) : { id };
    },
    tie: async (owner, gridId, id, replacing) => {
      did = did === "made one" ? did : "tied to the Work Project that names it";
      return apply ? deps.tie(owner, gridId, id, replacing) : id;
    },
  };
  const resolved = new Map<string, string>();
  for (const entry of [...state.projects, ...(state.linked ?? [])]) {
    did = "kept";
    const workProjectId = await ensureWorkProject(
      uid,
      entry.fullName,
      watching,
    );
    if (workProjectId) {
      resolved.set(entry.fullName, workProjectId);
      report.entries.push({ gridId: entry.fullName, workProjectId, did });
    }
  }
  for (const exchange of await deps.exchangeProjects(uid)) {
    if (!exchange.projectId.includes("/")) {
      continue;
    }
    const entry = findProject(state, exchange.projectId);
    const to = entry ? resolved.get(entry.fullName) : undefined;
    if (!to) {
      report.unresolved.push(exchange);
      continue;
    }
    if (apply) {
      await deps.retarget(uid, exchange.id, to);
    }
    report.exchanges.push({
      id: exchange.id,
      from: exchange.projectId,
      to,
      did: "pointed at its Work Project",
    });
  }
  return report;
}
