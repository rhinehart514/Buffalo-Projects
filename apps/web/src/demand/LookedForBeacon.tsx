"use client";

import { useEffect } from "react";

import {
  SEARCH_MISS_ENDPOINT,
  searchOutcome,
  type FinishedSearch,
  type LookedForKind,
} from "./lookedFor";

import { censusAllowed } from "@/census/CensusPing";
import { isLikelyBot } from "@/lib/botTraffic";

/** Long enough that a list filtering as someone types counts the last word. */
const SETTLED_MS = 1500;

/** Searches already counted since this page load, in memory only. */
const counted = new Set<string>();

function send(search: FinishedSearch) {
  const body = JSON.stringify(search);
  if (!navigator.sendBeacon?.(SEARCH_MISS_ENDPOINT, body)) {
    void fetch(SEARCH_MISS_ENDPOINT, {
      method: "POST",
      body,
      keepalive: true,
    }).catch(() => undefined);
  }
}

async function report(kind: LookedForKind, query: string, results: number) {
  const outcome = searchOutcome(results);
  // The list loads only on a miss. The words are read against it here and
  // stay here: what is sent is the ids they named.
  const terms =
    outcome === "found"
      ? []
      : (await import("./terms")).termsNamedIn(kind, query);
  send({ kind, outcome, terms });
}

/**
 * Counts one finished search on a list page: its kind, whether it found
 * nothing, one or two results, or more, and on a miss the listed terms it
 * named. Off for a decline, GPC or Do Not Track, as the census is.
 */
export function LookedForBeacon({
  kind,
  query,
  results,
}: {
  readonly kind: LookedForKind;
  readonly query: string | null;
  /** How many matched the words alone, before any chip narrowed them. */
  readonly results: number;
}) {
  const asked = query?.trim() ?? "";
  useEffect(() => {
    if (!asked) {
      return;
    }
    const timer = setTimeout(() => {
      const key = `${kind}:${asked.toLocaleLowerCase("en-US")}`;
      if (
        counted.has(key) ||
        !censusAllowed() ||
        navigator.webdriver === true ||
        isLikelyBot(navigator.userAgent)
      ) {
        return;
      }
      counted.add(key);
      report(kind, asked, results).catch(() => undefined);
    }, SETTLED_MS);
    return () => clearTimeout(timer);
  }, [kind, asked, results]);
  return null;
}
