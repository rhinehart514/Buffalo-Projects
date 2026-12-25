"use client";

import { useEffect, useState } from "react";

import type { DeviceSaves } from "./deviceSaves";

import {
  SAVED_BATCH,
  savedLookupResultSchema,
  type SavedNow,
} from "@/next-steps/contracts";

/**
 * What the sources of this device's saves say now, asked once per id. An id
 * maps to null when it isn't listed now, and is absent until answered.
 */
export function useDeviceLookup(device: DeviceSaves, enabled: boolean) {
  const [found, setFound] = useState<ReadonlyMap<string, SavedNow | null>>(
    () => new Map(),
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const missing = enabled
    ? [...device.keys()]
        .filter((id) => !found.has(id))
        .slice(0, SAVED_BATCH)
        .join("\n")
    : "";
  useEffect(() => {
    if (!missing) {
      return undefined;
    }
    let live = true;
    const ids = missing.split("\n");
    setFailed(false);
    void fetch("/api/saved", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids }),
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Saved lookup failed");
        }
        const { items } = savedLookupResultSchema.parse(await response.json());
        const byId = new Map(items.map((item) => [item.id, item]));
        if (live) {
          setFound(
            (held) =>
              new Map([
                ...held,
                ...ids.map((id) => [id, byId.get(id) ?? null] as const),
              ]),
          );
        }
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [missing, attempt]);
  return {
    found,
    failed: failed && missing !== "",
    loading: missing !== "" && !failed,
    again: () => setAttempt((value) => value + 1),
  };
}
