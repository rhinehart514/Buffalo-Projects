import "server-only";

// The nightly read: every project with a repository or a site attached,
// public or private (it is the owner's own data), is read again and only
// what is new is written. GitHub's unauthenticated limit is small, so a night
// reads a budgeted number of projects and the next night carries on where it
// stopped.

import type { Firestore } from "firebase-admin/firestore";

import { findProject } from "../collectionsStore";
import { OUTSIDE_KINDS, projectRecordEnabledFor } from "../core";
import {
  listReadableProjectIds,
  readCursor,
  saveReadCursor,
} from "../sourceReadStore";
import { readProjectSources, systemGrant } from "../store";

import { GitHubLimited, GitHubMissing } from "./github";
import {
  previewRepoRead,
  readPublicInto,
  readRepoInto,
  readSiteInto,
  type ReadDeps,
} from "./write";

const READ_JOB = "record-read";
const CURSOR = "nightly";
const HISTORY_CURSOR = "history-backfill";
const REPO_KEY = "repo:github.com/";
/** New projects stop being started after this long; the route may run 240s. */
const RUN_BUDGET_MS = 200_000;

interface Refreshed {
  readonly events: number;
  readonly limited: boolean;
}

/** An active project's owner and sources; null when the record does nothing for it. */
async function readable(db: Firestore, projectId: string) {
  const project = await findProject(db, projectId);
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
    return null;
  }
  const { sources } = await readProjectSources(
    db,
    systemGrant(READ_JOB, owner),
    projectId,
  );
  return { owner, sources };
}

async function refreshOne(
  db: Firestore,
  projectId: string,
  now: Date,
  deps: ReadDeps,
): Promise<Refreshed> {
  const found = await readable(db, projectId);
  if (!found) {
    return { events: 0, limited: false };
  }
  const { owner, sources } = found;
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
    } else if (OUTSIDE_KINDS.includes(source.kind)) {
      // One service not answering tonight never stops the rest of the read.
      try {
        events += (
          await readPublicInto(db, owner, projectId, source, now, deps)
        ).events;
      } catch (error) {
        console.error("[record-read] public source not read", source.id, error);
      }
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

/** What a history backfill found and wrote (or would write): counts only. */
export interface HistoryBackfill {
  readonly projects: number;
  readonly repos: number;
  readonly commits: number;
  readonly agentCommits: number;
  readonly releases: number;
  readonly deploys: number;
  readonly events: number;
  readonly agentsAdded: number;
  readonly capped: number;
  readonly missing: number;
  /** GitHub said stop; a rerun carries on from here. */
  readonly limited: boolean;
  /** Every project was reached. */
  readonly done: boolean;
}

/**
 * Read every attached repository's whole twelve weeks once (12/14), so charts
 * start full and earlier commits gain their agent help. A dry run reads
 * GitHub and counts what a write would add, writing nothing. A write is
 * idempotent and resumable: it saves where it got to after each project and
 * starts after it next time, until it reaches the end.
 */
export async function backfillRepoHistory(
  db: Firestore,
  now: Date,
  options: ReadDeps & {
    readonly execute: boolean;
    /** Stop after this many projects; a write carries on next run. */
    readonly limit?: number | undefined;
  },
): Promise<HistoryBackfill> {
  const { execute, limit = Number.POSITIVE_INFINITY, ...deps } = options;
  const ids = await listReadableProjectIds(db);
  const after = execute ? await readCursor(db, HISTORY_CURSOR) : null;
  const todo = ids.filter((id) => after === null || id > after);
  const total = {
    projects: 0,
    repos: 0,
    commits: 0,
    agentCommits: 0,
    releases: 0,
    deploys: 0,
    events: 0,
    agentsAdded: 0,
    capped: 0,
    missing: 0,
  };
  let limited = false;
  let reached = 0;
  for (const projectId of todo) {
    if (reached >= limit) {
      break;
    }
    const found = await readable(db, projectId);
    const repos = (found?.sources ?? []).filter(
      (source) => source.kind === "repo" && source.key.startsWith(REPO_KEY),
    );
    for (const source of repos) {
      const fullName = source.key.slice(REPO_KEY.length);
      try {
        if (execute) {
          const read = await readRepoInto(
            db,
            found!.owner,
            projectId,
            source,
            fullName,
            now,
            { ...deps, fullHistory: true },
          );
          const commits = read.repo.commits ?? [];
          total.commits += commits.length;
          total.agentCommits += commits.filter((c) => c.agents.length).length;
          total.releases += read.repo.releases.length;
          total.deploys += read.repo.deployments.length;
          total.events += read.events;
          total.agentsAdded += read.agentsAdded;
          total.capped += read.capped ? 1 : 0;
          limited ||= read.limited;
        } else {
          const read = await previewRepoRead(
            db,
            found!.owner,
            projectId,
            source,
            fullName,
            now,
            deps,
          );
          total.commits += read.commits;
          total.agentCommits += read.agentCommits;
          total.releases += read.releases;
          total.deploys += read.deploys;
          total.events += read.events;
          total.agentsAdded += read.agentsAdded;
          total.capped += read.capped ? 1 : 0;
          limited ||= read.limited;
        }
        total.repos += 1;
      } catch (error) {
        if (error instanceof GitHubLimited) {
          limited = true;
        } else if (error instanceof GitHubMissing) {
          total.missing += 1;
        } else {
          throw error;
        }
      }
      if (limited) {
        break;
      }
    }
    // A project GitHub stopped partway is read again next run.
    if (limited) {
      break;
    }
    total.projects += found ? 1 : 0;
    reached += 1;
    if (execute) {
      await saveReadCursor(
        db,
        HISTORY_CURSOR,
        projectId === ids.at(-1) ? null : projectId,
        now,
      );
    }
  }
  return { ...total, limited, done: !limited && reached === todo.length };
}
