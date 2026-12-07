"use client";

/**
 * Development-only switch between the live Map field and the worst-case
 * fixtures in `stressData.ts`. The choice lives in `?data=`, so a reload keeps
 * it. Renders nothing, and reads nothing, in production.
 */
import { useSyncExternalStore } from "react";

import { stressDataset, type StressDataset } from "./stressData";

import { SegmentedControl } from "@/components/ui/SegmentedControl";

const CHANGE = "bp-stress-data";
const ENABLED = process.env.NODE_ENV !== "production";

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function readDataset(): StressDataset | null {
  return stressDataset(new URLSearchParams(window.location.search).get("data"));
}

/** The fixture `?data=` selects, or null: always null on the server and in production. */
export function useStressDataset(): StressDataset | null {
  return useSyncExternalStore(
    ENABLED ? subscribe : () => () => undefined,
    ENABLED ? readDataset : () => null,
    () => null,
  );
}

const OPTIONS = [
  { value: "demo", label: "Demo" },
  { value: "worst", label: "Worst" },
  { value: "empty", label: "Empty" },
  { value: "one", label: "One" },
  { value: "huge", label: "1,200" },
] as const;

type Choice = (typeof OPTIONS)[number]["value"];

export function StressDataToggle() {
  const dataset = useStressDataset();
  if (!ENABLED) {
    return null;
  }
  return (
    <div
      data-stress-toggle
      className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-1/2 z-50 w-full max-w-max -translate-x-1/2"
    >
      <SegmentedControl<Choice>
        label="Map data"
        options={OPTIONS}
        value={dataset ?? "demo"}
        onValueChange={(value) => {
          const url = new URL(window.location.href);
          if (value === "demo") {
            url.searchParams.delete("data");
          } else {
            url.searchParams.set("data", value);
          }
          window.history.replaceState(window.history.state, "", url);
          window.dispatchEvent(new Event(CHANGE));
        }}
      />
    </div>
  );
}
