"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useAuthStore } from "@/stores/authStore";
import type { Builder } from "@/types/accelerator";

type ViewState =
  | "loading"
  | "not-signed-in"
  | "not-builder"
  | "ready"
  | "error";

const LOAD_TIMEOUT_MS = 15000;

function rejectOnAbort(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    signal.addEventListener(
      "abort",
      () => reject(new DOMException("Request timed out", "AbortError")),
      { once: true },
    );
  });
}

export function useIntegrationsData() {
  const { user, loading: authLoading } = useAuthStore();

  const [viewState, setViewState] = useState<ViewState>("loading");
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const fetchData = useCallback(async () => {
    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), LOAD_TIMEOUT_MS);
    const isCurrent = () => requestIdRef.current === requestId;

    setViewState("loading");
    setBuilder(null);
    setErrorMessage(null);

    try {
      const { getAuth } = await import("firebase/auth");
      const firebaseAuth = getAuth();
      const currentUser = firebaseAuth.currentUser;
      if (!currentUser) {
        if (isCurrent()) {
          setViewState("not-signed-in");
        }
        return;
      }

      const idToken = await Promise.race([
        currentUser.getIdToken(),
        rejectOnAbort(controller.signal),
      ]);
      const headers = { Authorization: `Bearer ${idToken}` };
      const signal = controller.signal;

      const builderRes = await fetch("/api/builder", { headers, signal });

      if (!builderRes.ok) {
        if (isCurrent()) {
          if (builderRes.status >= 500) {
            setErrorMessage("Your integration data could not be loaded.");
            setViewState("error");
          } else {
            setViewState("not-builder");
          }
        }
        return;
      }

      const builderData = (await builderRes.json()) as {
        builder: Builder | null;
      };

      if (!builderData.builder) {
        if (isCurrent()) {
          setViewState("not-builder");
        }
        return;
      }

      if (isCurrent()) {
        setBuilder(builderData.builder);
        setViewState("ready");
      }
    } catch (err) {
      if (!isCurrent()) {
        return;
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        const message =
          "Integrations took too long to load. Check your connection and try again.";
        setErrorMessage(message);
        toast.error(message);
      } else {
        setErrorMessage("Your integration data could not be loaded.");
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
      setBuilder(null);
      return;
    }
    void fetchData();
  }, [user, authLoading, fetchData]);

  return { viewState, builder, errorMessage, refetch: fetchData };
}
