"use client";

import { withOwnBuilder } from "@/builders/ensureBuilder";
import {
  agentHelpKey,
  type AgentsApi,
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
 * Read `key` only while nothing is held for it: the page that shows it reads
 * it again on arrival, so warming what is held would only pay for it twice.
 */
function warm<T>(
  uid: string,
  key: string,
  read: () => Promise<T>,
): Promise<void> {
  return peekOwnerRead(uid, key).at
    ? Promise.resolve()
    : readOwner(uid, key, read);
}

/** What a project's row says of whether, and for which id, it is warmed. */
interface WarmProjects {
  readonly projects: readonly {
    readonly project: Pick<
      YourProjects["projects"][number]["project"],
      "id" | "status"
    >;
  }[];
}

/** Where the warm-up's reads come from; a test passes its own. */
export interface WarmReads {
  readonly projects: () => Promise<WarmProjects | null>;
  readonly readings: (
    uid: string,
    projectIds: readonly string[],
  ) => Promise<void>;
  readonly sources: () => Promise<object>;
  readonly agents: AgentsApi;
}

const READS: WarmReads = {
  projects: fetchYourProjects,
  readings: readReadings,
  sources: fetchYourSources,
  agents: agentsApi,
};

async function warmProjects(uid: string, reads: WarmReads): Promise<void> {
  await warm(uid, PROJECTS, reads.projects);
  const held = peekOwnerRead<WarmProjects | null>(uid, PROJECTS).value;
  const ids = (held?.projects ?? [])
    .filter((item) => item.project.status !== "paused")
    .map((item) => item.project.id)
    .filter((id) => !peekOwnerRead(uid, readingsKey(id)).at);
  if (ids.length) {
    await reads.readings(uid, ids);
  }
}

async function warmAgents(uid: string, { agents }: WarmReads): Promise<void> {
  const key = agentsViewKey(agents);
  await warm(uid, key, () => agents.read());
  const view = peekOwnerRead<AgentsView>(uid, key).value;
  if (view) {
    const ids = view.projects.map((project) => project.id);
    await warm(uid, agentHelpKey(agents, ids), () =>
      readAgentHelp(agents, ids),
    );
  }
}

/** What one signed-in page shows, read before its link is followed. */
export function warmOwnerPage(
  uid: string,
  page: URL,
  reads: WarmReads = READS,
): Promise<void> {
  if (page.pathname === "/agents") {
    return warmAgents(uid, reads);
  }
  if (page.pathname !== "/projects") {
    return Promise.resolve();
  }
  return page.searchParams.get("view") === "sources"
    ? Promise.all([
        warmProjects(uid, reads),
        warm(uid, SOURCES, reads.sources),
      ]).then(() => undefined)
    : warmProjects(uid, reads);
}

/**
 * Everything a signed-in page may open next, read in the background: your
 * projects and their readings, your sources, and your agents. It reads the
 * whole account, so only for someone already in their own pages.
 */
export function warmOwnerReads(
  uid: string,
  reads: WarmReads = READS,
): Promise<void> {
  return Promise.all([
    warmProjects(uid, reads),
    warm(uid, SOURCES, reads.sources),
    warmAgents(uid, reads),
  ]).then(() => undefined);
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
