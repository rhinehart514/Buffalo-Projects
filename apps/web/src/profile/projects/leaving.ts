import { useSyncExternalStore } from "react";

import { say } from "@/components/patterns/Say/say";
import {
  deleteProjectLater,
  type DeleteLater,
} from "@/profile/public/record/ownerClient";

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

/**
 * Delete a project the way every screen does: it leaves the list at once, a
 * toast offers Undo with its time running out, and the delete is sent only
 * when that window closes. The server checks it is yours as it always did;
 * Undo before then puts it back exactly, since nothing was sent.
 */
export function deleteWithUndo(
  project: { readonly id: string; readonly name: string },
  {
    onUndo,
    later = deleteProjectLater(project.id),
  }: {
    onUndo?: () => void;
    /** The delete it waits to send; the real one unless a test says. */
    later?: DeleteLater;
  } = {},
): void {
  markLeaving(project.id, true);
  say({
    look: "toast",
    tone: "done",
    text: `${project.name} deleted`,
    detail: "Its sources can be added again.",
    undo: () => {
      if (!later.undo()) {
        say({
          look: "toast",
          tone: "failed",
          text: `${project.name} was already deleted.`,
          irreversible: true,
        });
        return;
      }
      markLeaving(project.id, false);
      onUndo?.();
    },
    gone: later.now,
  });
  // Once deleted it stays marked: it's gone, and the next read agrees.
  later.done.catch(() => {
    markLeaving(project.id, false);
    say({
      look: "toast",
      tone: "failed",
      text: `Couldn’t delete ${project.name}.`,
      irreversible: true,
    });
  });
}
