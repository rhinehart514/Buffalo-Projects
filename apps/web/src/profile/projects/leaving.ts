import { useSyncExternalStore } from "react";

/*
 * Projects deleted but still inside their Undo window. The room marks one
 * as it sends you back to Your projects, so the canvas doesn't show it for
 * the twenty seconds before the delete is sent; Undo unmarks it.
 */

let ids: ReadonlySet<string> = new Set();
const hearers = new Set<() => void>();

function tell() {
  for (const hear of hearers) {
    hear();
  }
}

export function markLeaving(id: string, on: boolean): void {
  const next = new Set(ids);
  if (on) {
    next.add(id);
  } else {
    next.delete(id);
  }
  ids = next;
  tell();
}

function subscribe(hear: () => void) {
  hearers.add(hear);
  return () => {
    hearers.delete(hear);
  };
}

const none: ReadonlySet<string> = new Set();

/** The ids leaving now. */
export function useLeaving(): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribe,
    () => ids,
    () => none,
  );
}
