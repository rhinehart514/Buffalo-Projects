"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  buildLocalSearchIntent,
  describeIntent,
  rankPublicMapItems,
  type PublicSearchConversationTurn,
  type PublicSearchResponse,
} from "./publicSearch";
import type { PublicMapItem, PublicMapLayer } from "./types";

type SearchState = {
  status: "idle" | "searching" | "ready" | "error";
  response: PublicSearchResponse | null;
};

export function usePublicMapSearch(
  items: readonly PublicMapItem[],
  initialQuery: string,
  initialLayers: readonly PublicMapLayer[],
) {
  const [state, setState] = useState<SearchState>({
    status: "idle",
    response: null,
  });
  const abortRef = useRef<AbortController | null>(null);
  const initialSearchStartedRef = useRef(false);

  const search = useCallback(
    async (
      query: string,
      layers: readonly PublicMapLayer[],
      history: readonly PublicSearchConversationTurn[] = [],
    ) => {
      const normalizedQuery = query.trim();
      if (!normalizedQuery) {
        abortRef.current?.abort();
        setState({ status: "idle", response: null });
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const localIntent = buildLocalSearchIntent(normalizedQuery);
      const localResponse: PublicSearchResponse = {
        query: localIntent.query,
        goal: localIntent.goal,
        layers: [...layers],
        mode: "local",
        interpretation: describeIntent(localIntent),
        criteria: localIntent.criteria,
        matches: rankPublicMapItems(items, localIntent, layers),
      };
      setState({
        status: "searching",
        response: localResponse,
      });

      try {
        const response = await fetch("/api/map/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            query: normalizedQuery,
            layers,
            history: history
              .filter((turn) => turn.query !== normalizedQuery)
              .slice(-3),
          }),
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`Search failed (${response.status})`);
        }
        // SAFETY: this same-origin response is produced by the typed public map search route.
        const result = (await response.json()) as PublicSearchResponse;
        if (!controller.signal.aborted) {
          setState({ status: "ready", response: result });
        }
      } catch {
        if (!controller.signal.aborted) {
          setState({ status: "error", response: localResponse });
        }
      }
    },
    [items],
  );

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setState({ status: "idle", response: null });
  }, []);

  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => {
    if (initialSearchStartedRef.current || !initialQuery.trim()) {
      return;
    }
    initialSearchStartedRef.current = true;
    void search(initialQuery, initialLayers);
  }, [initialLayers, initialQuery, search]);

  return { state, search, reset };
}
