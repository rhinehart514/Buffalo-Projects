"use client";
import { useCallback, useEffect, useState } from "react";

import { nextStepsRequest } from "./client";
import { emptyNextSteps } from "./contracts";

import { useAuthStore } from "@/stores/authStore";

export function useNextSteps() {
  const uid = useAuthStore((state) => state.user?.uid);
  const authLoading = useAuthStore((state) => state.loading);
  const [data, setData] = useState(emptyNextSteps);
  const [loadedUid, setLoadedUid] = useState<string>();
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(() => {
    let active = true;
    if (!uid || authLoading) {
      return;
    }
    setError("");
    void nextStepsRequest()
      .then((value) => {
        if (active) {
          setData(value);
          setLoadedUid(uid);
        }
      })
      .catch(() => {
        if (active) {
          setData(emptyNextSteps);
          setError("Could not load your next steps.");
          setLoadedUid(uid);
        }
      });
    return () => {
      active = false;
    };
  }, [uid, revision, authLoading]);
  useEffect(() => {
    window.addEventListener("bp:next-steps", refresh);
    return () => window.removeEventListener("bp:next-steps", refresh);
  }, [refresh]);
  return {
    data: loadedUid === uid && uid ? data : emptyNextSteps,
    loading: !!uid && loadedUid !== uid,
    error,
    refresh,
  };
}
