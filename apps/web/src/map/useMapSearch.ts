import { useCallback, useRef, useState } from "react";

import {
  PublicSearchResponseSchema,
  type ClarificationAnswers,
  type PublicSearchConversationTurn,
  type PublicSearchResponse,
} from "./searchContract";
import type { PublicMapLayer } from "./types";

/** Organizations, events, and places shown for one answered search. */
const RESULT_LIMIT = 30;

interface MapSearchRequest {
  query: string;
  layers: PublicMapLayer[];
  history: PublicSearchConversationTurn[];
  clarified: ClarificationAnswers;
}

export type MapSearchState =
  | { status: "idle" }
  | { status: "loading"; query: string }
  | { status: "ready"; query: string; response: PublicSearchResponse }
  | { status: "error"; query: string };

/**
 * Asks /api/map/search and keeps the conversation: each new query carries
 * the earlier turns, so "what about ones with no degree?" refines the last
 * search. Answering a clarifying question re-runs the same turn with the
 * choice applied as an explicit filter.
 */
export function useMapSearch() {
  const [state, setState] = useState<MapSearchState>({ status: "idle" });
  const turnsRef = useRef<PublicSearchConversationTurn[]>([]);
  const lastRef = useRef<MapSearchRequest | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback(async (request: MapSearchRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    lastRef.current = request;
    setState({ status: "loading", query: request.query });
    try {
      const response = await fetch("/api/map/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...request, limit: RESULT_LIMIT }),
        signal: controller.signal,
      });
      const parsed = PublicSearchResponseSchema.safeParse(
        response.ok ? await response.json() : null,
      );
      if (!parsed.success) {
        setState({ status: "error", query: request.query });
        return;
      }
      setState({
        status: "ready",
        query: request.query,
        response: parsed.data,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setState({ status: "error", query: request.query });
    }
  }, []);

  const ask = useCallback(
    (query: string, layers: PublicMapLayer[]) => {
      const text = query.trim().slice(0, 240);
      if (!text) {
        return;
      }
      const previous = lastRef.current;
      if (previous && state.status === "ready" && previous.query !== text) {
        turnsRef.current = [
          ...previous.history,
          {
            query: previous.query,
            interpretation: state.response.interpretation.slice(0, 180),
          },
        ].slice(-3);
      }
      void run({
        query: text,
        layers,
        history: previous?.query === text ? previous.history : turnsRef.current,
        clarified: previous?.query === text ? previous.clarified : {},
      });
    },
    [run, state],
  );

  const clarify = useCallback(
    <K extends keyof ClarificationAnswers>(
      id: K,
      value: ClarificationAnswers[K],
    ) => {
      const previous = lastRef.current;
      if (!previous) {
        return;
      }
      void run({
        ...previous,
        clarified: { ...previous.clarified, [id]: value },
      });
    },
    [run],
  );

  const clear = useCallback(() => {
    controllerRef.current?.abort();
    turnsRef.current = [];
    lastRef.current = null;
    setState({ status: "idle" });
  }, []);

  return { state, ask, clarify, clear };
}
