"use client";

import { useEffect, useRef } from "react";
import { create } from "zustand";

import { AlertsRequestError, type alertsRequest } from "./client";
import { ALERT_LAYERS, MAX_SAVED_SEARCHES } from "./contracts";
import { canonicalAlertQuery, alertLayers } from "./searchIdentity";

export type SaveSearchOutcome =
  | { status: "idle" | "saving" }
  | { status: "saved"; verified: boolean }
  | { status: "error"; message: string; full: boolean };

const IDLE: SaveSearchOutcome = { status: "idle" };

/** The search a signed-out visitor chose to save, finished after sign-in. */
export const PENDING_SAVE_KEY = "buffalo:save-search-after-sign-in";

/** One outcome per search, shared by the search box bell and results card. */
const useOutcomes = create<Record<string, SaveSearchOutcome>>(() => ({}));

export interface SaveSearchDependencies {
  /** Null while signed out or before sign-in has resolved. */
  viewer: { uid?: string; email: string | null; emailVerified: boolean } | null;
  /** Sign-in has resolved to nobody: offer email-only alerts. */
  signedOut: boolean;
  /** The current page, so sign-in returns to the same search. */
  returnPath: () => string;
  navigate: (path: string) => void;
  request: typeof alertsRequest;
  /** Transient feedback for saves started away from the results card. */
  announce: (outcome: SaveSearchOutcome) => void;
}

/**
 * Saves a search's words as an email alert for a signed-in Builder. The
 * sign-in route stays available to signed-out visitors, who can also use
 * `EmailAlertForm`; the save finishes when they return to the same search.
 */
export function useSaveSearchState(
  query: string,
  layers: readonly string[],
  { viewer, returnPath, navigate, request, announce }: SaveSearchDependencies,
) {
  const queryKey = canonicalAlertQuery(query);
  const key = JSON.stringify([
    viewer?.uid ?? viewer?.email ?? null,
    queryKey,
    [...alertLayers(layers)].sort(),
  ]);
  const outcome = useOutcomes((outcomes) => outcomes[key]) ?? IDLE;

  async function save({ toasts }: { toasts: boolean }) {
    if (queryKey.length < 2) {
      return;
    }
    if (!viewer) {
      window.sessionStorage.setItem(PENDING_SAVE_KEY, queryKey);
      navigate(`/signin?redirect=${encodeURIComponent(returnPath())}`);
      return;
    }
    const selected = alertLayers(layers);
    useOutcomes.setState({ [key]: { status: "saving" } });
    let next: SaveSearchOutcome;
    try {
      await request({
        action: "save-search",
        query: query.trim(),
        layers: selected.length ? selected : [...ALERT_LAYERS],
      });
      next = { status: "saved", verified: viewer.emailVerified };
    } catch (error) {
      next = {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not save this search. Try again.",
        full: error instanceof AlertsRequestError && error.status === 409,
      };
    }
    useOutcomes.setState({ [key]: next });
    if (toasts) {
      announce(next);
    }
  }

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });
  const signedIn = viewer !== null;
  useEffect(() => {
    if (
      signedIn &&
      window.sessionStorage.getItem(PENDING_SAVE_KEY) === queryKey
    ) {
      // The first control to mount claims the pending save, so it runs once.
      window.sessionStorage.removeItem(PENDING_SAVE_KEY);
      void saveRef.current({ toasts: true });
    }
  }, [signedIn, key, queryKey]);

  return { outcome, save };
}

export function saveSearchLabel(outcome: SaveSearchOutcome) {
  switch (outcome.status) {
    case "idle":
      return "Get email alerts for this search";
    case "saving":
      return "Saving this search…";
    case "saved":
      return "Search saved. Manage alerts in Settings.";
    case "error":
      return outcome.full
        ? `You have ${MAX_SAVED_SEARCHES} saved searches. Remove one in Settings to add another.`
        : outcome.message;
  }
}
