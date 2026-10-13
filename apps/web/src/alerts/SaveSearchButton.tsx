"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { create } from "zustand";

import { AlertsRequestError, alertsRequest } from "./client";
import {
  ALERT_LAYERS,
  MANAGE_ALERTS_PATH,
  MAX_SAVED_SEARCHES,
  type AlertLayer,
} from "./contracts";

import { Button } from "@/components/ui/Button";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/map/types";
import { authService } from "@/services/firebaseAuth";
import { useAuthStore } from "@/stores/authStore";

export type SaveSearchOutcome =
  | { status: "idle" | "saving" }
  | { status: "saved"; verified: boolean }
  | { status: "error"; message: string; full: boolean };

const IDLE: SaveSearchOutcome = { status: "idle" };

/** The search a signed-out visitor chose to save, finished after sign-in. */
export const PENDING_SAVE_KEY = "buffalo:save-search-after-sign-in";

/** One outcome per search, shared by the search box bell and results card. */
const useOutcomes = create<Record<string, SaveSearchOutcome>>(() => ({}));

const searchKey = (query: string) =>
  query.trim().replace(/\s+/gu, " ").toLowerCase();

export interface SaveSearchDependencies {
  /** Null while signed out or before sign-in has resolved. */
  viewer: { email: string | null; emailVerified: boolean } | null;
  /** The current page, so sign-in returns to the same search. */
  returnPath: () => string;
  navigate: (path: string) => void;
  request: typeof alertsRequest;
  /** Transient feedback for saves started away from the results card. */
  announce: (outcome: SaveSearchOutcome) => void;
}

/**
 * Saves a search's words as an email alert. Signed-out visitors go to sign
 * in and the save finishes when they return to the same search.
 */
export function useSaveSearchState(
  query: string,
  layers: readonly PublicMapLayer[],
  { viewer, returnPath, navigate, request, announce }: SaveSearchDependencies,
) {
  const key = searchKey(query);
  const outcome = useOutcomes((outcomes) => outcomes[key]) ?? IDLE;

  async function save({ toasts }: { toasts: boolean }) {
    if (key.length < 2) {
      return;
    }
    if (!viewer) {
      window.sessionStorage.setItem(PENDING_SAVE_KEY, key);
      navigate(`/signin?redirect=${encodeURIComponent(returnPath())}`);
      return;
    }
    const selected = layers.filter((layer): layer is AlertLayer =>
      (ALERT_LAYERS as readonly string[]).includes(layer),
    );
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
    if (signedIn && window.sessionStorage.getItem(PENDING_SAVE_KEY) === key) {
      // The first control to mount claims the pending save, so it runs once.
      window.sessionStorage.removeItem(PENDING_SAVE_KEY);
      void saveRef.current({ toasts: true });
    }
  }, [signedIn, key]);

  return { outcome, save };
}

/** The signed-in person, the router, and toasts for the live map. */
export function useSaveSearchDependencies(): SaveSearchDependencies {
  const viewer = useAuthStore((state) =>
    state.initialized && !state.loading ? state.user : null,
  );
  const router = useRouter();
  const manage = {
    label: "Manage",
    onClick: () => router.push(MANAGE_ALERTS_PATH),
  };
  return {
    viewer,
    returnPath: () => `${window.location.pathname}${window.location.search}`,
    navigate: (path) => router.push(path),
    request: alertsRequest,
    announce: (outcome) => {
      if (outcome.status === "error") {
        toast.error(
          saveSearchLabel(outcome),
          outcome.full ? { action: manage } : {},
        );
      } else if (outcome.status === "saved" && outcome.verified) {
        toast.success("Search saved", {
          description: "New matches arrive by email.",
          action: manage,
        });
      } else if (outcome.status === "saved") {
        toast.success("Search saved", {
          description:
            "Alert emails only go to a verified address. Verify yours to receive them.",
          action: {
            label: "Send verification email",
            onClick: () =>
              void authService.sendVerificationEmail().then(
                () => toast.success("Verification email sent."),
                () => toast.error("Could not send the verification email."),
              ),
          },
        });
      }
    },
  };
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

export function SaveSearchButtonContent({
  query,
  layers,
  ...dependencies
}: {
  query: string;
  layers: readonly PublicMapLayer[];
} & SaveSearchDependencies) {
  const { outcome, save } = useSaveSearchState(query, layers, dependencies);
  const label = saveSearchLabel(outcome);
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => void save({ toasts: true })}
        disabled={outcome.status === "saving" || outcome.status === "saved"}
        aria-label={label}
        title={label}
      >
        <BellSimple
          aria-hidden
          weight={outcome.status === "saved" ? "fill" : "regular"}
        />
      </Button>
      <span role="status" className="sr-only">
        {outcome.status === "idle" ? "" : label}
      </span>
    </>
  );
}

/** The search box's bell: saves its words as an alert. */
export function SaveSearchButton({
  query,
  layers,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
}) {
  return (
    <SaveSearchButtonContent
      query={query}
      layers={layers}
      {...useSaveSearchDependencies()}
    />
  );
}
