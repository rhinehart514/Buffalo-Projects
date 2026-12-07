"use client";

// The record's calls from a signed-in screen. Every response is decoded with
// its contract; a failure keeps what was last read and says so.

import type {
  AgentPolicy,
  Assignee,
  EventInput,
  LoopAction,
  RunInput,
  SourceKind,
} from "@buffalo/schema";
import { useCallback, useEffect, useRef, useState } from "react";
import type { z } from "zod";

import {
  agentKeysResponseSchema,
  briefResponseSchema,
  crewResponseSchema,
  feedResponseSchema,
  mintedKeySchema,
  portfolioResponseSchema,
  runsResponseSchema,
  todayResponseSchema,
} from "../contracts";

import {
  authorizedRequest,
  ClientRequestError,
} from "@/lib/http/clientRequest";

async function read<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  init: RequestInit = {},
): Promise<z.output<Schema>> {
  const response = await authorizedRequest(path, {
    cache: "no-store",
    ...init,
  });
  return schema.parse(await response.json());
}

/** `body` is already JSON; callers stringify their own typed payload. */
function send(
  path: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: string,
) {
  return authorizedRequest(path, {
    method,
    headers: { "content-type": "application/json" },
    body,
  });
}

export const recordClient = {
  today: () => read("/api/projects/today", todayResponseSchema),
  portfolio: () => read("/api/projects", portfolioResponseSchema),
  brief: (projectId: string) =>
    read(`/api/projects/${encodeURIComponent(projectId)}`, briefResponseSchema),
  search: (query: string) =>
    read(
      `/api/projects/feed?limit=40&q=${encodeURIComponent(query)}`,
      feedResponseSchema,
    ),
  keys: () => read("/api/agent-keys", agentKeysResponseSchema),
  mintKey: (label: string, scopes: readonly string[]) =>
    read("/api/agent-keys", mintedKeySchema, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ label, scopes }),
    }),
  revokeKey: (id: string) =>
    send(`/api/agent-keys?id=${encodeURIComponent(id)}`, "DELETE"),
  create: (name: string, line: string) =>
    send("/api/projects", "POST", JSON.stringify({ name, line })),
  record: (projectId: string, events: readonly EventInput[]) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/events`,
      "POST",
      JSON.stringify({
        events,
      }),
    ),
  loop: (projectId: string, loopId: string, change: LoopAction) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/loops/${encodeURIComponent(loopId)}`,
      "POST",
      JSON.stringify(change),
    ),
  update: (
    projectId: string,
    patch: {
      expectedRevision: number;
      name?: string;
      line?: string;
      status?: "active" | "paused" | "archived";
      groups?: string[];
      agents?: AgentPolicy;
    },
  ) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}`,
      "PATCH",
      JSON.stringify(patch),
    ),
  attach: (projectId: string, kind: SourceKind, ref: string) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/sources`,
      "POST",
      JSON.stringify({
        kind,
        ref,
      }),
    ),
  detach: (projectId: string, sourceId: string) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/sources?sourceId=${encodeURIComponent(sourceId)}`,
      "DELETE",
    ),
  crew: () => read("/api/projects/crew", crewResponseSchema),
  runs: () => read("/api/projects/runs", runsResponseSchema),
  startRun: (input: RunInput) =>
    send("/api/projects/runs", "POST", JSON.stringify(input)),
  stopRun: (runId: string) =>
    send(`/api/projects/runs/${encodeURIComponent(runId)}`, "DELETE"),
  hand: (projectId: string, loopId: string, to: Assignee | null) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/loops/${encodeURIComponent(loopId)}`,
      "POST",
      JSON.stringify({ action: "assign", to }),
    ),
  seen: (projectId: string) =>
    send(`/api/projects/${encodeURIComponent(projectId)}/seen`, "POST"),
  publish: (
    projectId: string,
    eventIds: readonly string[],
    published: boolean,
  ) =>
    send(
      `/api/projects/${encodeURIComponent(projectId)}/publish`,
      "POST",
      JSON.stringify({
        eventIds,
        published,
      }),
    ),
};

/** A caller-chosen id: one per intent, reused if the same write is retried. */
export function newClientId(): string {
  return `ui-${globalThis.crypto.randomUUID()}`;
}

export type Loaded<T> =
  | { readonly kind: "loading" }
  | { readonly kind: "closed"; readonly message: string }
  | { readonly kind: "failed"; readonly message: string }
  | {
      readonly kind: "ready";
      readonly data: T;
      /** The last refresh failed; `data` is what was read before. */
      readonly stale: string | null;
    };

/**
 * Reads now, then every `everyMs` while the tab is visible, so a co-founder's
 * or an agent's change shows up without anyone reloading.
 */
export function useRecordRead<T>(
  load: () => Promise<T>,
  key: string,
  everyMs = 20_000,
): { state: Loaded<T>; reload: () => Promise<void> } {
  const [state, setState] = useState<Loaded<T>>({ kind: "loading" });
  const loadRef = useRef(load);
  loadRef.current = load;
  const reload = useCallback(async () => {
    try {
      const data = await loadRef.current();
      setState({ kind: "ready", data, stale: null });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Couldn’t read the record.";
      const closed =
        error instanceof ClientRequestError &&
        (error.status === 403 || error.status === 401);
      setState((current) =>
        current.kind === "ready" && !closed
          ? { ...current, stale: message }
          : closed
            ? { kind: "closed", message }
            : { kind: "failed", message },
      );
    }
  }, []);
  useEffect(() => {
    setState({ kind: "loading" });
    void reload();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    }, everyMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        void reload();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, everyMs, reload]);
  return { state, reload };
}
