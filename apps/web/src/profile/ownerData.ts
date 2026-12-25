"use client";

import { withOwnBuilder } from "@/builders/ensureBuilder";
import {
  agentHelpKey,
  agentsApi,
  agentsViewKey,
  readAgentHelp,
} from "@/profile/agents/agentsApi";
import {
  lookAtYourProjects,
  readOwnProject,
  readYourProjects,
  readYourReadings,
  type YourProjects,
} from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import { readYourSources, type YourSources } from "@/profile/sources/actions";
import type { AgentsView } from "@/projectRecord/agentsContract";
import type { People } from "@/projectRecord/contracts";
import type { Closer } from "@/projectRecord/doneWhen";
import type { HandoffRead, HandoffTarget } from "@/projectRecord/handoffStore";
import type { ProjectPage } from "@/projectRecord/publicRead";
import type { ProjectReadings } from "@/projectRecord/readings";
import type { WaitingOnRead } from "@/projectRecord/waitingOn";
import {
  clientRequest,
  ClientRequestError,
} from "@/services/http/clientRequest";
import {
  peekOwnerRead,
  readOwner,
  readOwnerMany,
  useOwnerRead,
  useOwnerReads,
} from "@/stores/ownerReads";

/*
 * The reads every signed-in page shares, by name, on the one cache in
 * ownerReads: your projects, each project's readings and handoffs, your
 * sources and one project's own page. Each throws when the server says no, so
 * a failed read keeps the last good one on screen.
 */

export const PROJECTS = "projects";
export const SOURCES = "sources";
/** When you last looked at Projects before this sitting. */
export const LOOKED = "lookedAt";

/** A project's readings; `since` marks what arrived after the last look. */
export function readingsKey(projectId: string, since: string | null = null) {
  return `readings:${since ?? ""}:${projectId}`;
}

export function projectKey(handle: string, projectId: string) {
  return `project:${handle}/${projectId}`;
}

function idOf(key: string): string {
  return key.slice(key.lastIndexOf(":") + 1);
}

/** Your projects; a new account gets its Builder made on the way. */
export function fetchYourProjects(): Promise<YourProjects | null> {
  return withOwnBuilder(async () => {
    const result = await readYourProjects(await ownerToken());
    if (!result.ok) {
      throw new ClientRequestError(result.error, result.unknown ? 401 : 500);
    }
    return result.value;
  });
}

/**
 * Records this look at Projects and answers the one before it; null when
 * that fails, so the page shows no marks rather than asking again.
 */
export async function fetchLookedAt(): Promise<string | null> {
  const looked = await lookAtYourProjects(await ownerToken()).catch(() => null);
  return looked?.ok ? looked.value : null;
}

export async function fetchYourSources(): Promise<YourSources> {
  const result = await readYourSources(await ownerToken());
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.value;
}

export async function fetchOwnProject(
  handle: string,
  projectId: string,
): Promise<ProjectPage | null> {
  const result = await readOwnProject(await ownerToken(), handle, projectId);
  if (!result.ok) {
    throw new Error(result.error);
  }
  return result.value;
}

/** Read these projects' readings in one request (fresh ones are skipped). */
export function readReadings(
  uid: string,
  projectIds: readonly string[],
  since: string | null = null,
  options: { force?: boolean } = {},
): Promise<void> {
  return readOwnerMany<ProjectReadings | null>(
    uid,
    projectIds.map((id) => readingsKey(id, since)),
    async (keys) => {
      const ids = keys.map(idOf);
      const result = await readYourReadings(await ownerToken(), ids, since);
      if (!result.ok) {
        throw new Error(result.error);
      }
      return Object.fromEntries(
        keys.map((key) => [key, result.value[idOf(key)] ?? null]),
      );
    },
    options,
  );
}

export type ReadingsState =
  | { readonly status: "loading" }
  | { readonly status: "failed" }
  | {
      readonly status: "ready";
      readonly value: Readonly<Record<string, ProjectReadings>>;
    };

/**
 * What is held for these projects' readings. With `since`, a project not yet
 * read for it shows its plain readings meanwhile: the same charts, only the
 * marks of what arrived come a moment later.
 */
export function heldReadings(
  uid: string | null,
  projectIds: readonly string[],
  since: string | null = null,
): ReadingsState {
  const value: Record<string, ProjectReadings> = {};
  let missing = false;
  let failed = false;
  for (const id of projectIds) {
    const own = peekOwnerRead<ProjectReadings | null>(
      uid,
      readingsKey(id, since),
    );
    const held =
      own.at || !since
        ? own
        : peekOwnerRead<ProjectReadings | null>(uid, readingsKey(id));
    if (held.at) {
      if (held.value) {
        value[id] = held.value;
      }
    } else if (own.error) {
      failed = true;
    } else {
      missing = true;
    }
  }
  if (failed && !Object.keys(value).length) {
    return { status: "failed" };
  }
  return missing && !Object.keys(value).length
    ? { status: "loading" }
    : { status: "ready", value };
}

/** What GET /api/projects/:id/handoffs answers. */
export interface HandoffsRead {
  readonly handoffs: readonly HandoffRead[];
  readonly canHandTo: readonly HandoffTarget[];
  readonly closers: readonly Closer[];
  readonly people: People;
  /** Left out by a server from before it was answered. */
  readonly waitingOn?: WaitingOnRead;
}

/** Every handoff on a project, or only the open ones. */
export type HandoffsAsked = "all" | "open";

export function handoffsKey(projectId: string, state: HandoffsAsked) {
  return `handoffs:${state}:${projectId}`;
}

/**
 * Read a project's handoffs again. Always asks: a move made on the handoff's
 * own page, or by the other side, has to show on the way back.
 */
export function readHandoffs(
  uid: string,
  projectId: string,
  state: HandoffsAsked,
): Promise<void> {
  return readOwner(
    uid,
    handoffsKey(projectId, state),
    () =>
      clientRequest<HandoffsRead>(
        `/api/projects/${encodeURIComponent(projectId)}/handoffs?state=${state}`,
        { cache: "no-store" },
      ),
    { force: true },
  );
}

export function useYourProjects(uid: string | null) {
  return useOwnerRead(uid, uid ? PROJECTS : null, fetchYourProjects);
}

export function useYourSources(uid: string | null) {
  return useOwnerRead(uid, uid ? SOURCES : null, fetchYourSources);
}

/** Re-render when any reading lands; read them with heldReadings. */
export const useHeldReads = useOwnerReads;

/**
 * Everything a signed-in page may open next, read once in the background:
 * your projects and their readings, your sources, and your agents.
 */
export function warmOwnerReads(uid: string): Promise<void> {
  const projects = readOwner(uid, PROJECTS, fetchYourProjects).then(() => {
    const held = peekOwnerRead<YourProjects | null>(uid, PROJECTS).value;
    const ids = (held?.projects ?? [])
      .filter((item) => item.project.status !== "paused")
      .map((item) => item.project.id);
    return ids.length ? readReadings(uid, ids) : undefined;
  });
  const sources = readOwner(uid, SOURCES, fetchYourSources);
  const agents = readOwner(uid, agentsViewKey(agentsApi), () =>
    agentsApi.read(),
  ).then(() => {
    const view = peekOwnerRead<AgentsView>(uid, agentsViewKey(agentsApi)).value;
    const ids = view?.projects.map((project) => project.id) ?? [];
    return readOwner(uid, agentHelpKey(agentsApi, ids), () =>
      readAgentHelp(agentsApi, ids),
    );
  });
  return Promise.all([projects, sources, agents]).then(() => undefined);
}

/** One project's own page and readings, read before its link is followed. */
export function warmOwnProject(
  uid: string,
  handle: string,
  projectId: string,
): void {
  void readOwner(uid, projectKey(handle, projectId), () =>
    fetchOwnProject(handle, projectId),
  );
  void readReadings(uid, [projectId]);
}
