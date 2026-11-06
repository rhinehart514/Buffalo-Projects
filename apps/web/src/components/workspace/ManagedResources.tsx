"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { getIdToken } from "@/lib/http/getIdToken";
import type { ManagedResourceSummary } from "@/publicData/networkManagementService";
import { useAuthStore } from "@/stores/authStore";

export type ManagedResource = ManagedResourceSummary;
export const RESOURCES_CHANGED_EVENT = "buffalo:managed-resources-changed";
export function emitManagedResourcesChanged() {
  window.dispatchEvent(new Event(RESOURCES_CHANGED_EVENT));
}

interface ResourceState {
  resources: readonly ManagedResource[];
  status: "loading" | "ready" | "error";
}
const initialState: ResourceState = { resources: [], status: "loading" };
const ResourceContext = createContext<ResourceState & { refresh: () => void }>({
  ...initialState,
  refresh: () => undefined,
});

/** One account-scoped resource list serves navigation and management indexes. */
export function ManagedResourcesProvider({
  children,
}: {
  children: ReactNode;
}) {
  const user = useAuthStore((state) => state.user);
  const pathname = usePathname();
  const uid = user?.uid;
  const verified = user?.emailVerified;
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ResourceState & { uid?: string }>({
    ...initialState,
  });

  useEffect(() => {
    const refresh = () => setAttempt((value) => value + 1);
    window.addEventListener("focus", refresh);
    window.addEventListener(RESOURCES_CHANGED_EVENT, refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener(RESOURCES_CHANGED_EVENT, refresh);
    };
  }, []);

  useEffect(() => {
    if (!uid || !verified) {
      return;
    }
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getIdToken();
        if (controller.signal.aborted) {
          return;
        }
        if (!token) {
          throw new Error("Session unavailable");
        }
        const response = await fetch("/api/manage/resources", {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) {
          throw new Error("Resource access unavailable");
        }
        const payload = (await response.json()) as {
          resources?: ManagedResource[];
        };
        if (!controller.signal.aborted) {
          setResult({
            uid,
            resources: payload.resources ?? [],
            status: "ready",
          });
        }
      } catch {
        if (!controller.signal.aborted) {
          setResult({ uid, resources: [], status: "error" });
        }
      }
    })();
    return () => controller.abort();
  }, [uid, verified, pathname, attempt]);

  const current = uid && verified && result.uid === uid ? result : initialState;
  return (
    <ResourceContext.Provider
      value={{ ...current, refresh: () => setAttempt((value) => value + 1) }}
    >
      {children}
    </ResourceContext.Provider>
  );
}

export function useManagedResources() {
  return useContext(ResourceContext);
}
