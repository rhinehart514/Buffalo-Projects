"use client";

import { signalsResponseSchema } from "@buffalo/schema";
import { useEffect, useRef } from "react";

import { authorizedRequest } from "@/lib/http/clientRequest";

const WAIT_SECONDS = 25;
const AFTER_FAILURE_MS = 5_000;

/**
 * Holds one long read open on this person's signals and calls `onNews` the
 * moment something lands (a request to answer, work handed over), so Your
 * call doesn't wait for the next poll. It rests while the tab is hidden.
 */
export function useSignalWake(onNews: () => void): void {
  const latest = useRef(onNews);
  useEffect(() => {
    latest.current = onNews;
  });
  useEffect(() => {
    let stopped = false;
    let since: string | undefined;
    let pending: AbortController | null = null;
    const rest = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    const visible = () =>
      new Promise<void>((resolve) => {
        if (document.visibilityState === "visible") {
          resolve();
          return;
        }
        const seen = () => {
          if (document.visibilityState === "visible") {
            document.removeEventListener("visibilitychange", seen);
            resolve();
          }
        };
        document.addEventListener("visibilitychange", seen);
      });
    const listen = async () => {
      while (!stopped) {
        await visible();
        pending = new AbortController();
        try {
          const query = new URLSearchParams({ wait: String(WAIT_SECONDS) });
          if (since) {
            query.set("since", since);
          }
          const response = await authorizedRequest(
            `/api/projects/signals?${query.toString()}`,
            { cache: "no-store", signal: pending.signal },
          );
          const read = signalsResponseSchema.parse(await response.json());
          since = read.cursor;
          if (read.signals.length && !stopped) {
            latest.current();
          }
        } catch {
          if (stopped) {
            return;
          }
          // Offline or the server restarted: the regular poll still covers it.
          await rest(AFTER_FAILURE_MS);
        }
      }
    };
    void listen();
    return () => {
      stopped = true;
      pending?.abort();
    };
  }, []);
}

/** Mounted on the board: reloads it when news arrives. */
export function SignalWake(props: { readonly reload: () => Promise<void> }) {
  useSignalWake(() => {
    void props.reload();
  });
  return null;
}
