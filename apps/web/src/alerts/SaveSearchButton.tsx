"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { alertsRequest } from "./client";
import { ALERT_LAYERS, type AlertLayer } from "./contracts";

import { Button } from "@/components/ui/Button";
import { BellSimple } from "@/icons";
import type { PublicMapLayer } from "@/map/types";
import { useAuthStore } from "@/stores/authStore";

type SaveState = "idle" | "saving" | "saved" | "error";

const LABELS: Record<SaveState, string> = {
  idle: "Get email alerts for this search",
  saving: "Saving this search…",
  saved: "Saved. New matches arrive by email; manage alerts in Settings.",
  error: "Could not save this search. Try again.",
};

/**
 * Saves a search's words as an alert. Signed-out visitors go to sign in and
 * come back to the same search.
 */
export function useSaveSearch(
  query: string,
  layers: readonly PublicMapLayer[],
) {
  const signedIn = useAuthStore((state) => Boolean(state.user));
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const returnPath = `${pathname}${params.size ? `?${params.toString()}` : ""}`;
  return useSaveSearchState(query, layers, {
    signedIn,
    returnPath,
    navigate: (path) => router.push(path),
    request: alertsRequest,
  });
}

interface SaveSearchDependencies {
  signedIn: boolean;
  returnPath: string;
  navigate: (path: string) => void;
  request: typeof alertsRequest;
}

function useSaveSearchState(
  query: string,
  layers: readonly PublicMapLayer[],
  { signedIn, returnPath, navigate, request }: SaveSearchDependencies,
) {
  const [state, setState] = useState<{ query: string; value: SaveState }>({
    query: "",
    value: "idle",
  });
  const current = state.query === query ? state.value : "idle";

  async function save() {
    if (!signedIn) {
      navigate(`/signin?redirect=${encodeURIComponent(returnPath)}`);
      return;
    }
    const selected = layers.filter((layer): layer is AlertLayer =>
      (ALERT_LAYERS as readonly string[]).includes(layer),
    );
    setState({ query, value: "saving" });
    try {
      await request({
        action: "save-search",
        query: query.trim(),
        layers: selected.length ? selected : [...ALERT_LAYERS],
      });
      setState({ query, value: "saved" });
    } catch {
      setState({ query, value: "error" });
    }
  }

  return { state: current, label: LABELS[current], save };
}

export function SaveSearchButtonContent({
  query,
  layers,
  ...dependencies
}: {
  query: string;
  layers: readonly PublicMapLayer[];
} & SaveSearchDependencies) {
  const controls = useSaveSearchState(query, layers, dependencies);
  return <SaveSearchControl {...controls} />;
}

function SaveSearchControl({
  state,
  label,
  save,
}: ReturnType<typeof useSaveSearchState>) {
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => void save()}
        disabled={state === "saving" || state === "saved"}
        aria-label={label}
        title={label}
      >
        <BellSimple
          aria-hidden
          weight={state === "saved" ? "fill" : "regular"}
        />
      </Button>
      <span role="status" className="sr-only">
        {state === "idle" ? "" : label}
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
  const controls = useSaveSearch(query, layers);
  return <SaveSearchControl {...controls} />;
}
