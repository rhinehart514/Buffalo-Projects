"use client";

import { useSyncExternalStore } from "react";

import { nextNight, type NextNight } from "@/incubator/night";

const TICK_MS = 30_000;

let current: NextNight | null = null;

function subscribe(onChange: () => void) {
  const timer = window.setInterval(onChange, TICK_MS);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

/** One object per date and phase, so React only re-renders when either changes. */
function snapshot(): NextNight {
  const night = nextNight();
  if (current?.date !== night.date || current.phase !== night.phase) {
    current = night;
  }
  return current;
}

/**
 * The next cohort night by the visitor's clock. Pages can be cached for hours,
 * so the server renders `null` (blank tiles) and the board fills in on the client.
 */
export function useNextNight(): NextNight | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
