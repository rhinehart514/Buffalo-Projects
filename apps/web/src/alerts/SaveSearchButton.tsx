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
  const [state, setState] = useState<{ query: string; value: SaveState }>({
    query: "",
    value: "idle",
  });
  const current = state.query === query ? state.value : "idle";

  async function save() {
    if (!signedIn) {
      const back = `${pathname}${params.size ? `?${params.toString()}` : ""}`;
      router.push(`/signin?redirect=${encodeURIComponent(back)}`);
      return;
    }
    const selected = layers.filter((layer): layer is AlertLayer =>
      (ALERT_LAYERS as readonly string[]).includes(layer),
    );
    setState({ query, value: "saving" });
    try {
      await alertsRequest({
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

/** The search box's bell: saves its words as an alert. */
export function SaveSearchButton({
  query,
  layers,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
}) {
  const { state, label, save } = useSaveSearch(query, layers);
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
