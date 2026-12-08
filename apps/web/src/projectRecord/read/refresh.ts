import "server-only";

// The nightly read: every project with a repository or a site attached,
// public or private (it is the owner's own data), is read again and only
// what is new is written. GitHub's unauthenticated limit is small, so a night
// reads a budgeted number of projects and the next night carries on where it
// stopped.

import type { Firestore } from "firebase-admin/firestore";

import { projectRecordEnabledFor } from "../core";
import {
  listReadableProjectIds,
  loadProject,
  readCursor,
  readProjectSources,
  saveReadCursor,
  systemGrant,
} from "../store";

import { GitHubLimited, GitHubMissing } from "./github";
import { readRepoInto, readSiteInto, type ReadDeps } from "./write";

const READ_JOB = "record-read";
const CURSOR = "nightly";
const REPO_KEY = "repo:github.com/";
/** New projects stop being started after this long; the route may run 240s. */
const RUN_BUDGET_MS = 200_000;

interface Refreshed {
  readonly events: number;
  readonly limited: boolean;
}

async function refreshOne(
  db: Firestore,
  projectId: string,
  now: Date,
  deps: ReadDeps,
): Promise<Refreshed> {
  const project = await loadProject(db, projectId).catch(() => null);
  const owner = project?.memberIds.find(
    (uid) => project.members[uid] === "owner",
  );
  // Closed to its people, paused or archived: the record does nothing for it.
  if (
    !project ||
    project.status !== "active" ||
    !owner ||
    !projectRecordEnabledFor(owner)
  ) {
    return { events: 0, limited: false };
  }
  const { sources } = await readProjectSources(
    db,
    systemGrant(READ_JOB, owner),
    projectId,
  );
  let events = 0;
  let limited = false;
  for (const source of sources) {
    if (source.kind === "repo" && source.key.startsWith(REPO_KEY)) {
      if (limited) {
        continue;
      }
      try {
        const read = await readRepoInto(
          db,
          owner,
          projectId,
          source,
          source.key.slice(REPO_KEY.length),
          now,
          deps,
        );
        events += read.events;
        limited = read.limited;
      } catch (error) {
        if (error instanceof GitHubLimited) {
          limited = true;
        } else if (!(error instanceof GitHubMissing)) {
          throw error;
        }
      }
    } else if (source.kind === "site") {
      events += (await readSiteInto(db, owner, projectId, source, now, deps))
        .events;
    }
  }
  return { events, limited };
}

/** Read one project's repository and site again; returns how many new events it wrote. */
export async function refreshProjectSources(
  db: Firestore,
  projectId: string,
  now: Date,
  deps: ReadDeps = {},
): Promise<{ events: number }> {
  const { events } = await refreshOne(db, projectId, now, deps);
  return { events };
}

/**
 * Read up to `budget` projects, starting after where the last night stopped
 * and wrapping around. Stops early when GitHub says stop.
 */
export async function refreshAllPublicSources(
  db: Firestore,
  now: Date,
  budget: number,
  deps: ReadDeps & { readonly clock?: () => number } = {},
): Promise<{ projects: number; events: number }> {
  const clock = deps.clock ?? (() => Date.now());
  const started = clock();
  const ids = await listReadableProjectIds(db);
  const after = await readCursor(db, CURSOR);
  const ordered = [
    ...ids.filter((id) => after === null || id > after),
    ...ids.filter((id) => after !== null && id <= after),
  ].slice(0, Math.max(0, budget));
  let projects = 0;
  let events = 0;
  let last: string | null = after;
  for (const projectId of ordered) {
    if (clock() - started > RUN_BUDGET_MS) {
      break;
    }
    let result: Refreshed;
    try {
      result = await refreshOne(db, projectId, now, deps);
    } catch (error) {
      console.error("[record-read] project not read", projectId, error);
      result = { events: 0, limited: false };
    }
    if (result.limited) {
      break;
    }
    projects += 1;
    events += result.events;
    last = projectId;
  }
  // Reaching the end of the list starts the next night from the beginning.
  await saveReadCursor(db, CURSOR, last === ids.at(-1) ? null : last, now);
  return { projects, events };
}
