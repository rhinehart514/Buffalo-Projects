"use client";

import { useCallback, useEffect, useState } from "react";

import { citationKitRequest } from "./client";
import type { CitationKitMutation, SavedOccupation } from "./contracts";

import { useAuthStore } from "@/stores/authStore";

export interface SavedOccupationsState {
  /** "checking" until the session resolves. */
  readonly viewer: "checking" | "signed-out" | "signed-in";
  /** Null until the first read lands. */
  readonly occupations: readonly SavedOccupation[] | null;
  readonly error: string | null;
  readonly busy: boolean;
  readonly change: (mutation: CitationKitMutation) => Promise<void>;
}

const FALLBACK = "Could not reach your saved occupations. Try again.";

/** The signed-in person's saved occupations, read through the API. */
export function useSavedOccupations(
  request: typeof citationKitRequest = citationKitRequest,
): SavedOccupationsState {
  const uid = useAuthStore((state) =>
    state.initialized && !state.loading ? (state.user?.uid ?? null) : null,
  );
  const signedOut = useAuthStore(
    (state) => state.initialized && !state.loading && !state.user,
  );
  // Public pages do not start a session on their own.
  const initialize = useAuthStore((state) => state.initialize);
  useEffect(() => {
    void initialize();
  }, [initialize]);
  const [occupations, setOccupations] = useState<
    readonly SavedOccupation[] | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // They are one account's: never the last person's while these are read.
    setOccupations(null);
    setError(null);
    if (!uid) {
      return;
    }
    let current = true;
    request().then(
      (view) => {
        if (current) {
          setOccupations(view.occupations);
        }
      },
      (failure) => {
        if (current) {
          setError(failure instanceof Error ? failure.message : FALLBACK);
        }
      },
    );
    return () => {
      current = false;
    };
  }, [uid, request]);

  const change = useCallback(
    async (mutation: CitationKitMutation) => {
      setBusy(true);
      setError(null);
      try {
        setOccupations((await request(mutation)).occupations);
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : FALLBACK);
      } finally {
        setBusy(false);
      }
    },
    [request],
  );

  let viewer: SavedOccupationsState["viewer"] = "checking";
  if (uid) {
    viewer = "signed-in";
  } else if (signedOut) {
    viewer = "signed-out";
  }
  return {
    viewer,
    occupations: uid ? occupations : null,
    error,
    busy,
    change,
  };
}
