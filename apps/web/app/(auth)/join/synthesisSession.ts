"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// Synthesis session state — the brains behind the cinematic join flow.
//
// Wave 1 built the ENGINE (the 3 /api/artifacts/synthesis* endpoints). This
// hook owns the CLIENT SIDE of the session: it turns the collected dump into
// RawItems, fires synthesis on submit, holds the computed result while the
// early beats play, and tracks the builder's curation choices (push forward /
// keep quiet / chosen framing / foreground order). The orchestrator reads the
// final shape off `toSavePlan()` and persists it.
//
// Every state change here ties to a REAL event (a fetch resolving, a tap) —
// nothing fakes activity. The slider is honest latency-filler, not a meter.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { useCallback, useMemo, useRef, useState } from "react";

import type { JoinCandidate } from "./JoinShared";

import type {
  FramingAngle,
  RawItem,
  SynthesisFraming,
  SynthesisProject,
  SynthesisResult,
} from "@/types/synthesis";
import { logger } from "@/utils/logger";

/** Where a project sits in the record after curation. */
export type CurationTier = "foreground" | "quiet";

/** The status of the background synthesis compute. */
export type SynthesisStatus =
  | "idle"
  | "computing"
  | "ready"
  | "unavailable"
  | "failed";

/** Per-project curation state the deck accumulates. */
export interface ProjectCuration {
  /** Foreground = pushed forward; quiet = kept quiet. */
  tier: CurationTier;
  /** Chosen framing text (overrides the synthesized description). null = none. */
  chosenFraming: string | null;
  /** Rank within the foreground tray (drag order). -1 until foregrounded. */
  order: number;
}

/**
 * The persistence plan the orchestrator saves. One entry per synthesized
 * project, resolved to its source raw items (the per-project work entries) and
 * its final curation tier. The single strongest foreground project becomes
 * `featured`; the rest of the foreground stays `foreground`; quiet stays
 * `quiet`.
 */
export interface SavePlanProject {
  /** Synthesis project id (session-scoped). */
  synthesisId: string;
  title: string;
  /** The CHOSEN framing, or the synthesized description if not reframed. */
  description: string;
  /** "featured" | "foreground" | "quiet" — the stored Project.curation value. */
  curation: "featured" | "foreground" | "quiet";
  /** 0-based rank WITHIN this project's tier (Project.order). */
  order: number;
  /** The raw items this project was built from — each becomes a WorkEntry. */
  sourceItems: RawItem[];
}

/**
 * Map a collected JoinCandidate to a synthesis RawItem. The candidate id is
 * reused verbatim so `sourceItemIds` round-trips back to the candidate (and to
 * the work entries we write). Only INCLUDED, titled candidates are sent.
 */
export function candidatesToRawItems(candidates: JoinCandidate[]): RawItem[] {
  return candidates
    .filter((c) => c.included && c.title.trim())
    .map((c) => ({
      ...c.artifact,
      // The candidate's edited title wins over the artifact's raw title.
      title: c.title.trim(),
      id: c.id,
    }));
}

interface UseSynthesisSessionResult {
  status: SynthesisStatus;
  result: SynthesisResult | null;
  /** Fire synthesis over the current dump. Idempotent per item-set. */
  run: (rawItems: RawItem[], stageSlider?: number, intent?: string) => void;
  /** Per-project curation, keyed by synthesis project id. */
  curation: Record<string, ProjectCuration>;
  setTier: (projectId: string, tier: CurationTier) => void;
  setFraming: (projectId: string, text: string | null) => void;
  /** Reorder the foreground tray (array of synthesis project ids, top-first). */
  reorderForeground: (orderedIds: string[]) => void;
  /** Lazily fetch framings for one foregrounded project. */
  fetchFraming: (projectId: string) => Promise<SynthesisFraming | null>;
  framings: Record<string, SynthesisFraming>;
  /** Resolve the final, ordered, tiered plan for persistence. */
  toSavePlan: () => SavePlanProject[];
}

/**
 * Default tier: clustered projects start foregrounded (the builder pushes the
 * weak ones to quiet). A project the cluster pass was unsure of (low
 * confidence) still starts foreground — the deck is where the human decides,
 * never an auto-hide.
 */
function defaultCuration(index: number): ProjectCuration {
  return { tier: "foreground", chosenFraming: null, order: index };
}

export function useSynthesisSession(): UseSynthesisSessionResult {
  const [status, setStatus] = useState<SynthesisStatus>("idle");
  const [result, setResult] = useState<SynthesisResult | null>(null);
  const [curation, setCuration] = useState<Record<string, ProjectCuration>>({});
  const [framings, setFramings] = useState<Record<string, SynthesisFraming>>(
    {},
  );

  // The raw items that were synthesized — needed to resolve sourceItemIds back
  // to work entries and to feed the lazy framing route.
  const rawItemsRef = useRef<RawItem[]>([]);
  // Guard against re-firing for the same dump (a remount or a double submit).
  const firedKeyRef = useRef<string | null>(null);

  const run = useCallback(
    (rawItems: RawItem[], stageSlider?: number, intent?: string) => {
      if (rawItems.length === 0) {
        return;
      }
      const key = rawItems
        .map((i) => i.id)
        .sort()
        .join("|");
      if (firedKeyRef.current === key && status !== "idle") {
        return;
      }
      firedKeyRef.current = key;
      rawItemsRef.current = rawItems;
      setStatus("computing");

      void (async () => {
        try {
          const res = await fetch("/api/artifacts/synthesis", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: rawItems,
              ...(stageSlider !== undefined ? { stageSlider } : {}),
              ...(intent ? { intent } : {}),
            }),
          });
          if (!res.ok) {
            // 503 → engine keys missing; the flow falls back to the plain
            // include-rail. Anything else is a soft failure with the same
            // graceful fallback (never a dead end).
            setStatus(res.status === 503 ? "unavailable" : "failed");
            return;
          }
          const data = (await res.json()) as SynthesisResult;
          setResult(data);
          setCuration(
            Object.fromEntries(
              data.projects.map((p, i) => [p.id, defaultCuration(i)]),
            ),
          );
          setStatus("ready");
        } catch (err) {
          logger.error("Synthesis run failed:", err);
          setStatus("failed");
        }
      })();
    },
    [status],
  );

  const setTier = useCallback((projectId: string, tier: CurationTier) => {
    setCuration((current) => {
      const existing = current[projectId] ?? defaultCuration(0);
      return { ...current, [projectId]: { ...existing, tier } };
    });
  }, []);

  const setFraming = useCallback((projectId: string, text: string | null) => {
    setCuration((current) => {
      const existing = current[projectId] ?? defaultCuration(0);
      return { ...current, [projectId]: { ...existing, chosenFraming: text } };
    });
  }, []);

  const reorderForeground = useCallback((orderedIds: string[]) => {
    setCuration((current) => {
      const next = { ...current };
      orderedIds.forEach((id, index) => {
        const entry = next[id];
        if (entry) {
          next[id] = { ...entry, order: index };
        }
      });
      return next;
    });
  }, []);

  const fetchFraming = useCallback(
    async (projectId: string): Promise<SynthesisFraming | null> => {
      const cached = framings[projectId];
      if (cached) {
        return cached;
      }
      const project = result?.projects.find((p) => p.id === projectId);
      if (!project) {
        return null;
      }
      // Only the items this project was built from — keeps the framing faithful.
      const items = rawItemsRef.current.filter((i) =>
        project.sourceItemIds.includes(i.id),
      );
      try {
        const res = await fetch("/api/artifacts/synthesis/framing", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ project, items }),
        });
        if (!res.ok) {
          return null;
        }
        const data = (await res.json()) as SynthesisFraming;
        setFramings((current) => ({ ...current, [projectId]: data }));
        return data;
      } catch (err) {
        logger.error("Framing fetch failed:", err);
        return null;
      }
    },
    [framings, result],
  );

  const toSavePlan = useCallback((): SavePlanProject[] => {
    if (!result) {
      return [];
    }
    const itemsById = new Map(rawItemsRef.current.map((i) => [i.id, i]));

    const resolved = result.projects.map((p) => {
      const c = curation[p.id] ?? defaultCuration(0);
      const sourceItems = p.sourceItemIds
        .map((id) => itemsById.get(id))
        .filter((i): i is RawItem => Boolean(i));
      return {
        synthesisId: p.id,
        title: p.title,
        description: c.chosenFraming?.trim() || p.description,
        tier: c.tier,
        order: c.order,
        sourceItems,
      };
    });

    // Foreground, ordered by the tray rank; the single top one is `featured`.
    const foreground = resolved
      .filter((p) => p.tier === "foreground")
      .sort((a, b) => a.order - b.order);
    const quiet = resolved.filter((p) => p.tier === "quiet");

    const plan: SavePlanProject[] = [];
    foreground.forEach((p, index) => {
      plan.push({
        synthesisId: p.synthesisId,
        title: p.title,
        description: p.description,
        curation: index === 0 ? "featured" : "foreground",
        order: index === 0 ? 0 : index - 1,
        sourceItems: p.sourceItems,
      });
    });
    quiet.forEach((p, index) => {
      plan.push({
        synthesisId: p.synthesisId,
        title: p.title,
        description: p.description,
        curation: "quiet",
        order: index,
        sourceItems: p.sourceItems,
      });
    });
    return plan;
  }, [result, curation]);

  return useMemo(
    () => ({
      status,
      result,
      run,
      curation,
      setTier,
      setFraming,
      reorderForeground,
      fetchFraming,
      framings,
      toSavePlan,
    }),
    [
      status,
      result,
      run,
      curation,
      setTier,
      setFraming,
      reorderForeground,
      fetchFraming,
      framings,
      toSavePlan,
    ],
  );
}

export type { FramingAngle, SynthesisProject };
