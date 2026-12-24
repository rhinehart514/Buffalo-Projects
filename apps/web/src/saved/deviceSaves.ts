"use client";

import { useSyncExternalStore } from "react";
import { z } from "zod";

/*
 * What someone saved without an account: ids and the names they were saved
 * under, on this device only. Every bookmark on a page reads this one store.
 */

const SAVED_KEY = "buffalo-projects:public-map:saved:v1";
const storedSchema = z.object({
  version: z.literal(1),
  ids: z.array(z.string()),
  /** Its name when saved, so one its source took down can still be listed. */
  names: z.record(z.string(), z.string()).optional(),
});

/** Saved ids, oldest first, each with the name it was saved under ("" when unknown). */
export type DeviceSaves = ReadonlyMap<string, string>;

/** How many ids /api/saved and an import take at a time (next-steps/contracts). */
export const SAVED_BATCH = 100;

const NONE: DeviceSaves = new Map();
let raw: string | null = null;
let held = NONE;
const listeners = new Set<() => void>();

function parse(value: string | null): DeviceSaves {
  try {
    const stored = storedSchema.parse(JSON.parse(value ?? "null"));
    return new Map(stored.ids.map((id) => [id, stored.names?.[id] ?? ""]));
  } catch {
    return NONE;
  }
}

/** The stored saves, or this visit's own when the browser keeps nothing. */
export function deviceSaves(): DeviceSaves {
  try {
    const value = window.localStorage.getItem(SAVED_KEY);
    if (value !== raw) {
      raw = value;
      held = parse(value);
    }
  } catch {
    // Storage is blocked: what was saved this visit is still held.
  }
  return held;
}

/** Change them; false when the browser refused to keep the change past this visit. */
export function changeDeviceSaves(
  change: (saves: Map<string, string>) => void,
): boolean {
  const next = new Map(deviceSaves());
  change(next);
  held = next;
  let kept = true;
  try {
    if (next.size) {
      const names = [...next].filter(([, name]) => name);
      // JSON drops an undefined field.
      const value = JSON.stringify({
        version: 1,
        ids: [...next.keys()],
        names: names.length ? Object.fromEntries(names) : undefined,
      });
      window.localStorage.setItem(SAVED_KEY, value);
      raw = value;
    } else {
      window.localStorage.removeItem(SAVED_KEY);
      raw = null;
    }
  } catch {
    kept = false;
  }
  listeners.forEach((listener) => listener());
  return kept;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export const useDeviceSaves = (): DeviceSaves =>
  useSyncExternalStore(subscribe, deviceSaves, () => NONE);
