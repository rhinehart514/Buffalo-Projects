"use client";

import { useEffect, useState } from "react";

import { validateHandle } from "@/lib/handle";
import { authenticatedFetch } from "@/services/http/clientFetch";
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
 * Live handle availability against `/api/builder/handle-check`, which
 * answers only someone signed in (handles are chosen after sign-in).
 *
 * Watches `value` directly (debounced 400ms) so it re-checks on both typing
 * and external sets — e.g. a suggestion chip. Local format errors short-circuit
 * the network call. In-flight requests are aborted when the value changes.
 *
 * Single source of truth for the check, used by HandleInput.
 */
const IDLE: HandleAvailability = { status: "idle", error: null };
const CHECKING: HandleAvailability = { status: "checking", error: null };

export function useHandleAvailability(value: string): HandleAvailability {
  // Only the network answer is state; idle, invalid and checking follow from
  // `value` during render.
  const [checked, setChecked] = useState<
    (HandleAvailability & { value: string }) | null
  >(null);
  // A new value drops the last answer, so typing back to a handle checked
  // earlier shows "checking" instead of a possibly stale "available".
  const [answeredFor, setAnsweredFor] = useState(value);
  if (answeredFor !== value) {
    setAnsweredFor(value);
    setChecked(null);
  }
  const validationError = value.length === 0 ? null : validateHandle(value);
  const needsCheck = value.length > 0 && !validationError;

  useEffect(() => {
    if (!needsCheck) {
      return;
    }
    const controller = new AbortController();
    const id = setTimeout(() => {
      void (async () => {
        try {
          const res = await authenticatedFetch(
            `/api/builder/handle-check?handle=${encodeURIComponent(value)}`,
            { signal: controller.signal },
          );
          if (!res || res.status === 401) {
            setChecked({
              value,
              status: "invalid",
              error: "Sign in to check this handle.",
            });
            return;
          }
          const data = (await res.json()) as {
            available: boolean;
            error?: string;
          };
          setChecked(
            data.available
              ? { value, status: "available", error: null }
              : {
                  value,
                  status: "taken",
                  error: data.error ?? `${value} is taken.`,
                },
          );
        } catch (err) {
          if ((err as Error)?.name === "AbortError") {
            return;
          }
          logger.error("Handle availability check failed:", err);
          setChecked({
            value,
            status: "invalid",
            error: "Could not check availability.",
          });
        }
      })();
    }, 400);

    return () => {
      clearTimeout(id);
      controller.abort();
    };
  }, [value, needsCheck]);

  if (value.length === 0) {
    return IDLE;
  }
  if (validationError) {
    return { status: "invalid", error: validationError };
  }
  return checked?.value === value
    ? { status: checked.status, error: checked.error }
    : CHECKING;
}
