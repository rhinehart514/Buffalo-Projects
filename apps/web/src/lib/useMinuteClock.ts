"use client";

import { useSyncExternalStore } from "react";

// One clock for every reader on the page: a timer set to the next minute
// boundary, so "Now 9:58 AM" turns over when the wall clock does, and a
// fresh read whenever the tab comes back, since a hidden tab's timers sleep.

let now: number | null = null;
const listeners = new Set<() => void>();
let timer: number | undefined;

function read() {
  now = Math.floor(Date.now() / 60_000) * 60_000;
}

function emit() {
  const before = now;
  read();
  if (now !== before) {
    for (const listener of listeners) {
      listener();
    }
  }
}

function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(
    () => {
      emit();
      schedule();
    },
    60_000 - (Date.now() % 60_000) + 50,
  );
}

function onVisible() {
  if (document.visibilityState === "visible") {
    emit();
    schedule();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    read();
    schedule();
    document.addEventListener("visibilitychange", onVisible);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      now = null;
    }
  };
}

function snapshot(): number | null {
  if (now === null) {
    read();
  }
  return now;
}

/**
 * The reader's clock to the minute, in epoch milliseconds, ticking on each
 * minute boundary. Null on the server and in the first render after
 * hydration, so a cached page renders as built and then moves to now.
 */
export function useMinuteClock(): number | null {
  return useSyncExternalStore(subscribe, snapshot, () => null);
}
