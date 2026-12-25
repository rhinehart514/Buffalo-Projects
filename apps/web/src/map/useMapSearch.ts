import { useCallback, useRef, useState } from "react";

import {
  PublicSearchResponseSchema,
  type ClarificationAnswers,
  type PublicSearchConversationTurn,
  type PublicSearchResponse,
  type RemovableCriterion,
} from "@/search/searchContract";
import type { PublicMapLayer } from "@/search/types";
import { analyticsChoiceHeaders } from "@/services/analyticsConsent";

/** Organizations, events, and places shown for one answered search. */
const RESULT_LIMIT = 30;

interface MapSearchRequest {
  query: string;
  layers: PublicMapLayer[];
  history: PublicSearchConversationTurn[];
  clarified: ClarificationAnswers;
  removed: RemovableCriterion[];
}

export type MapSearchState =
  | { status: "idle" }
  /** `previous` is the answer on screen when this search started. */
  | {
      status: "loading";
      query: string;
      previous: PublicSearchResponse | null;
    }
  | { status: "ready"; query: string; response: PublicSearchResponse }
  | { status: "error"; query: string };

/**
 * Asks /api/map/search and keeps the conversation: each new query carries
 * the earlier turns, so "what about ones with no degree?" refines the last
 * search. Answering a clarifying question or removing a filter re-runs the
 * same turn with that choice applied.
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
    setState((current) => ({
      status: "loading",
      query: request.query,
      previous:
        current.status === "ready"
          ? current.response
          : current.status === "loading"
            ? current.previous
            : null,
    }));
    try {
      const response = await fetch("/api/map/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...analyticsChoiceHeaders(),
        },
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
      const same = previous?.query === text ? previous : null;
      if (previous && state.status === "ready" && !same) {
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
        history: same ? same.history : turnsRef.current,
        clarified: same ? same.clarified : {},
        removed: same ? same.removed : [],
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

  const remove = useCallback(
    (id: RemovableCriterion) => {
      const previous = lastRef.current;
      if (!previous) {
        return;
      }
      void run({ ...previous, removed: [...previous.removed, id] });
    },
    [run],
  );

  const clear = useCallback(() => {
    controllerRef.current?.abort();
    turnsRef.current = [];
    lastRef.current = null;
    setState({ status: "idle" });
  }, []);

  return { state, ask, clarify, remove, clear };
}
