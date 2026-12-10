"use client";

import { UNDO_FOR_MS } from "@/components/patterns/Say/say";
import { authorizedRequest } from "@/lib/http/clientRequest";
import { getIdToken } from "@/lib/http/getIdToken";

/** The signed-in person's ID token, or an error that says to sign in. */
export async function ownerToken(): Promise<string> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in again to change your project.");
  }
  return token;
}

/** Show or hide lines to visitors: the owner's call, never a key's. */
export async function publishLines(
  projectId: string,
  eventIds: readonly string[],
  published: boolean,
): Promise<void> {
  await authorizedRequest(
    `/api/projects/${encodeURIComponent(projectId)}/publish`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventIds, published }),
    },
  );
}

export interface DeleteLater {
  /** Puts it back before it is gone. */
  readonly undo: () => void;
  /** Resolves once it is deleted, or rejects when the delete failed. */
  readonly done: Promise<"deleted" | "kept">;
}

/**
 * A delete that waits as long as its Undo is offered, then goes. Leaving the
 * page sends it at once with keepalive, so the choice is never lost.
 */
export function deleteProjectLater(
  projectId: string,
  waitMs: number = UNDO_FOR_MS,
): DeleteLater {
  const path = `/api/projects/${encodeURIComponent(projectId)}`;
  let settle: (value: "deleted" | "kept") => void = () => undefined;
  let fail: (reason: Error) => void = () => undefined;
  const done = new Promise<"deleted" | "kept">((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  let finished = false;
  const send = async (keepalive: boolean) => {
    if (finished) {
      return;
    }
    finished = true;
    window.clearTimeout(timer);
    window.removeEventListener("pagehide", onLeave);
    try {
      await authorizedRequest(path, { method: "DELETE", keepalive });
      settle("deleted");
    } catch (error) {
      fail(error instanceof Error ? error : new Error("Couldn’t delete it."));
    }
  };
  const onLeave = () => void send(true);
  const timer = window.setTimeout(() => void send(false), waitMs);
  window.addEventListener("pagehide", onLeave);
  return {
    done,
    undo: () => {
      if (finished) {
        return;
      }
      finished = true;
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", onLeave);
      settle("kept");
    },
  };
}
