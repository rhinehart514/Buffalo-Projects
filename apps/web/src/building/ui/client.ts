"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";

import {
  buildWorkspaceSchema,
  type BuildWorkspaceData,
} from "../workspaceContracts";

import { getIdToken } from "@/lib/getIdToken";

const failureSchema = z.object({ error: z.string().optional() });
export type WorkspaceFetch = (
  url: string,
  init?: RequestInit,
) => Promise<Response>;

export async function buildingRequest<T>(
  url: string,
  schema: z.ZodType<T>,
  body?: string,
  method = "POST",
  fetcher: WorkspaceFetch = fetch,
  signal?: AbortSignal,
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in again to continue. Your saved work is unchanged.");
  }
  const response = await fetcher(url, {
    method: body === undefined ? "GET" : method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body,
    signal,
    cache: "no-store",
  });
  const payload: unknown = await response.json();
  if (!response.ok) {
    const failure = failureSchema.safeParse(payload);
    throw new Error(
      failure.success && failure.data.error
        ? failure.data.error
        : `Request failed (${response.status})`,
    );
  }
  return schema.parse(payload);
}

const acknowledgementSchema = z.object({});
export interface BuildWorkspaceController {
  readonly data: BuildWorkspaceData | null;
  readonly error: string | null;
  readonly message: string | null;
  readonly busy: boolean;
  readonly loading: boolean;
  reload(): Promise<void>;
  send(
    path: string,
    body: string,
    message: string,
    method?: string,
  ): Promise<boolean>;
}

export function useBuildWorkspace(): BuildWorkspaceController {
  const [data, setData] = useState<BuildWorkspaceData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const request = useRef(0);
  const mounted = useRef(true);
  const mutating = useRef(false);
  const reload = useCallback(async () => {
    const sequence = ++request.current;
    if (mounted.current) {
      setLoading(true);
    }
    try {
      const result = await buildingRequest(
        "/api/building/workspace",
        buildWorkspaceSchema,
      );
      if (mounted.current && request.current === sequence) {
        setData(result);
        setError(null);
      }
    } catch (cause) {
      if (mounted.current && request.current === sequence) {
        setError(
          cause instanceof Error ? cause.message : "Could not load your work",
        );
      }
    } finally {
      if (mounted.current && request.current === sequence) {
        setLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void reload();
    return () => {
      mounted.current = false;
      request.current += 1;
    };
  }, [reload]);
  const send = useCallback(
    async (path: string, body: string, success: string, method = "POST") => {
      if (mutating.current) {
        return false;
      }
      mutating.current = true;
      setBusy(true);
      setError(null);
      setMessage(null);
      try {
        await buildingRequest(path, acknowledgementSchema, body, method);
        if (mounted.current) {
          setMessage(success);
        }
        await reload();
        return true;
      } catch (cause) {
        if (mounted.current) {
          setError(
            cause instanceof Error
              ? cause.message
              : "The operation could not be completed",
          );
        }
        return false;
      } finally {
        mutating.current = false;
        if (mounted.current) {
          setBusy(false);
        }
      }
    },
    [reload],
  );
  return { data, error, message, busy, loading, reload, send };
}
