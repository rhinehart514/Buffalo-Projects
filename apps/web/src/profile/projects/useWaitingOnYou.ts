"use client";

import { useEffect, useState } from "react";

import { readWaitingOnYou } from "@/profile/public/record/ownerActions";
import { ownerToken } from "@/profile/public/record/ownerClient";
import type { Waiting } from "@/projectRecord/handoffStore";

/**
 * What waits on the signed-in person across every project: handoffs that
 * are their move, and what they asked for that sits with someone else.
 * Read once `enabled`, and again when the page comes back into view.
 * Undefined until the first read answers; null when it failed.
 */
export function useWaitingOnYou(
  uid: string | null,
  enabled: boolean,
): Waiting | null | undefined {
  const [waiting, setWaiting] = useState<Waiting | null | undefined>(undefined);
  useEffect(() => {
    if (!uid || !enabled) {
      return undefined;
    }
    let live = true;
    const read = () =>
      void ownerToken()
        .then(readWaitingOnYou)
        .then((result) => {
          if (live) {
            setWaiting((held) =>
              result.ok ? result.value : held === undefined ? null : held,
            );
          }
        })
        .catch(() => live && setWaiting((held) => held ?? null));
    read();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        read();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [uid, enabled]);
  return waiting;
}
