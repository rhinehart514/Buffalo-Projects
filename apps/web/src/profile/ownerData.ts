"use client";

import { useMemo } from "react";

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
import {
  clientRequest,
  ClientRequestError,
} from "@/services/http/clientRequest";
import {
  type OwnerRead,
  peekOwnerRead,
  readOwner,
  readOwnerMany,
  useHeldReads,
  useOwnerRead,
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
 * What a project shows now. With `since`, one not yet read for it shows its
 * plain readings meanwhile: the same charts, only the marks of what arrived
 * come a moment later.
 */
function shownReading(
  uid: string | null,
  id: string,
  since: string | null,
): OwnerRead<ProjectReadings | null> {
  const own = peekOwnerRead<ProjectReadings | null>(
    uid,
    readingsKey(id, since),
  );
  if (own.at || !since) {
    return own;
  }
  const plain = peekOwnerRead<ProjectReadings | null>(uid, readingsKey(id));
  return plain.at ? plain : own;
}

/** These projects' readings, drawn again only when one it shows changes. */
export function useReadings(
  uid: string | null,
  projectIds: readonly string[],
  since: string | null = null,
): ReadingsState {
  const keys = useMemo(
    () =>
      projectIds.flatMap((id) =>
        since ? [readingsKey(id, since), readingsKey(id)] : [readingsKey(id)],
      ),
    [projectIds, since],
  );
  const reads = useHeldReads(keys, () =>
    projectIds.map((id) => shownReading(uid, id, since)),
  );
  return useMemo(() => {
    const value: Record<string, ProjectReadings> = {};
    projectIds.forEach((id, index) => {
      const held = reads[index]?.value;
      if (held) {
        value[id] = held;
      }
    });
    if (!Object.keys(value).length) {
      const waiting = reads.filter((read) => !read.at);
      if (waiting.some((read) => read.error)) {
        return { status: "failed" };
      }
      if (waiting.length || reads.length < projectIds.length) {
        return { status: "loading" };
      }
    }
    return { status: "ready", value };
  }, [reads, projectIds]);
}

/** What GET /api/projects/:id/handoffs answers. */
export interface HandoffsRead {
  readonly handoffs: readonly HandoffRead[];
  readonly canHandTo: readonly HandoffTarget[];
  readonly closers: readonly Closer[];
  readonly people: People;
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
