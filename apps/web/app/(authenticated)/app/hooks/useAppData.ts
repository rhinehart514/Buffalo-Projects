"use client";

import type { WorkEntry } from "@buffalo/schema";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { Builder } from "@/domain/builderContract";
import type { Project } from "@/domain/projectContract";
import { clientRequest, ClientRequestError } from "@/lib/http/clientRequest";
import { useAuthStore } from "@/stores/authStore";

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "ready"
  | "error";

export function useAppData(projectId?: string) {
  const user = useAuthStore((state) => state.user);
  const authLoading = useAuthStore((state) => state.loading);

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [projectsError, setProjectsError] = useState(false);
  const [projects, setProjects] = useState<Project[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const refreshIntervalRef = useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const activeRequest = useRef<AbortController | null>(null);
  const requestVersion = useRef(0);

  const fetchData = useCallback(
    async (silent = false) => {
      activeRequest.current?.abort();
      const controller = new AbortController();
      activeRequest.current = controller;
      const version = ++requestVersion.current;
      const isCurrent = () =>
        version === requestVersion.current && !controller.signal.aborted;
      let timedOut = false;
      const timeout = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 20000);

      try {
        const { getAuth } = await import("firebase/auth");
        const firebaseAuth = getAuth();
        const currentUser = firebaseAuth.currentUser;
        if (!currentUser) {
          if (isCurrent() && !silent) {
            setViewState("not-signed-in");
          }
          return;
        }

        const idToken = await currentUser.getIdToken();
        const signal = controller.signal;

        const workEntriesUrl = projectId
          ? `/api/builder/work-entries?projectId=${encodeURIComponent(projectId)}&limit=100`
          : "/api/builder/work-entries?limit=50";
        const [builderResult, projectsResult, workEntriesResult] =
          await Promise.allSettled([
            clientRequest<{ builder: Builder | null }>("/api/builder", {
              token: idToken,
              signal,
            }),
            clientRequest<{ projects: Project[] }>("/api/builder/projects", {
              token: idToken,
              signal,
            }),
            clientRequest<{ entries: WorkEntry[] }>(workEntriesUrl, {
              token: idToken,
              signal,
            }),
          ]);
        if (!isCurrent()) {
          return;
        }

        if (builderResult.status === "rejected") {
          if (
            !(builderResult.reason instanceof ClientRequestError) ||
            builderResult.reason.status >= 500
          ) {
            if (!silent) {
              setViewState("error");
            }
          } else {
            if (!silent) {
              setViewState("not-builder");
            }
          }
          return;
        }

        const builderData = builderResult.value;
        if (!isCurrent()) {
          return;
        }

        if (!builderData.builder) {
          if (!silent) {
            setViewState("not-builder");
          }
          return;
        }

        const nextProjects =
          projectsResult.status === "fulfilled"
            ? (projectsResult.value.projects ?? [])
            : null;
        const nextEntries =
          workEntriesResult.status === "fulfilled"
            ? (workEntriesResult.value.entries ?? [])
            : null;

        if (!isCurrent()) {
          return;
        }
        setBuilder(builderData.builder);
        if (builderData.builder.handle) {
          useAuthStore.getState().setBuilderHandle(builderData.builder.handle);
        }
        useAuthStore
          .getState()
          .setBuilderMode(builderData.builder.mode ?? "solo");
        setProjectsError(projectsResult.status === "rejected");
        if (nextProjects) {
          setProjects(nextProjects);
        }
        if (nextEntries) {
          setWorkEntries(nextEntries);
        }
        if (isCurrent()) {
          setViewState("ready");
        }
      } catch (err) {
        if (
          version !== requestVersion.current ||
          (controller.signal.aborted && !timedOut)
        ) {
          return;
        }
        if (timedOut) {
          toast.error("The workspace took too long to load. Please try again.");
        }
        if (!silent) {
          setViewState("error");
        }
      } finally {
        clearTimeout(timeout);
        if (activeRequest.current === controller) {
          activeRequest.current = null;
        }
      }
    },
    [projectId],
  );

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setViewState("not-signed-in");
      return;
    }
    setViewState("loading");
    void fetchData();
    return () => {
      activeRequest.current?.abort();
      requestVersion.current += 1;
    };
  }, [user, authLoading, fetchData]);

  // Periodic 60-second silent refresh
  useEffect(() => {
    if (viewState !== "ready") {
      return;
    }

    refreshIntervalRef.current = setInterval(() => {
      void fetchData(true);
    }, 60000);

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
    };
  }, [viewState, fetchData]);

  return {
    viewState,
    setViewState,
    builder,
    projects,
    projectsError,
    workEntries,
    fetchData,
  };
}
