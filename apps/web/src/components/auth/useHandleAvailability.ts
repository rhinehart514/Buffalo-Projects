"use client";

import { useEffect, useRef, useState } from "react";

import { validateHandle } from "@/lib/handle";
import { logger } from "@/utils/logger";

export type HandleStatus =
  | "idle"
  | "checking"
  | "available"
  | "taken"
  | "invalid";

export interface HandleAvailability {
  status: HandleStatus;
  /** Human-readable reason when status is "taken" or "invalid". */
  error: string | null;
}

/**
 * Live handle availability against `/api/builder/handle-check`.
 *
 * Watches `value` directly (debounced 400ms) so it re-checks on both typing
 * and external sets — e.g. a suggestion chip. Local format errors short-circuit
 * the network call. In-flight requests are aborted when the value changes.
 *
 * Single source of truth for the check; rendered by both the compact
 * HandleInput and the join-flow HandleClaimer.
 */
export function useHandleAvailability(value: string): HandleAvailability {
  const [status, setStatus] = useState<HandleStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (value.length === 0) {
      setStatus("idle");
      setError(null);
      return;
    }

    const validationError = validateHandle(value);
    if (validationError) {
      setStatus("invalid");
      setError(validationError);
      return;
    }

    setStatus("checking");
    setError(null);

    const id = setTimeout(() => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      void (async () => {
        try {
          const res = await fetch(
            `/api/builder/handle-check?handle=${encodeURIComponent(value)}`,
            { signal: controller.signal },
          );
          const data = (await res.json()) as {
            available: boolean;
            error?: string;
          };
          if (data.available) {
            setStatus("available");
            setError(null);
          } else {
            setStatus("taken");
            setError(data.error ?? `${value} is taken.`);
          }
        } catch (err) {
          if ((err as Error)?.name === "AbortError") {
            return;
          }
          logger.error("Handle availability check failed:", err);
          setStatus("invalid");
          setError("Could not check availability.");
        }
      })();
    }, 400);

    return () => {
      clearTimeout(id);
      abortRef.current?.abort();
    };
  }, [value]);

  return { status, error };
}
