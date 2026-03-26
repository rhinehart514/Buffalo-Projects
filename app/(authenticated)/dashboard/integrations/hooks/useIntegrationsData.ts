"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "ready"
  | "error";

export function useIntegrationsData() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);

  const fetchData = useCallback(async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);

    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        setViewState("not-signed-in");
        return;
      }

      const idToken = await currentUser.getIdToken();
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      const builderRes = await fetch("/api/builder", { headers, signal });

      if (!builderRes.ok) {
        if (builderRes.status >= 500) {
          setViewState("error");
        } else {
          setViewState("not-builder");
        }
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        setViewState("not-builder");
        return;
      }

      setBuilder(builderData.builder);
      setViewState("ready");
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        toast.error("Request timed out. Please try again.");
      }
      setViewState("error");
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      setViewState("not-signed-in");
      return;
    }
    void fetchData();
  }, [user, authLoading, fetchData]);

  return { viewState, builder, refetch: fetchData };
}
