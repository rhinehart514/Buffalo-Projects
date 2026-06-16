"use client";

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BECOME fixture — a deterministic, key-free render path for the real reveal.
//
// The live reveal only appears after a paste → Gemini → Claude round-trip that
// needs LLM keys the local server doesn't have, so the product's #1 craft
// moment was previously only judgeable in a separate harness that fakes the
// shell. This injects a canned SynthesisResult through the REAL BeatBecome,
// inside the REAL FocusShell, with adjustable latency / failure, so every
// state — assembling, reveal, needsQuestion, engine-down, thin-stats — can be
// screenshot-judged on the actual surface ("judge on the render").
//
// Activated by `?become=fixture[:variant][:delayMs]` on /join, e.g.
//   /join?become=fixture            → the rich reveal
//   /join?become=fixture:thin       → the honesty-valve (needsQuestion) path
//   /join?become=fixture:single     → one project, 1 stat
//   /join?become=fixture:down       → engine unavailable
//   /join?become=fixture:assembling → holds on the assembling beat
//   /join?become=fixture:reveal:0   → instant (no latency) for a clean shot
//
// It is inert in production (the screen only reads it from the search param,
// and the data is fabricated EXAMPLE data — never persisted, never sent).
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { SynthesisStatus } from "./synthesisSession";

import type { RawItem, SynthesisResult } from "@/types/synthesis";

export type BecomeFixtureVariant =
  | "reveal"
  | "single"
  | "thin"
  | "down"
  | "assembling";

export interface BecomeFixture {
  variant: BecomeFixtureVariant;
  /** Synthetic compute latency before the result resolves (ms). */
  delayMs: number;
  status: SynthesisStatus;
  rawItems: RawItem[];
  result: SynthesisResult | null;
}

const item = (
  id: string,
  type: RawItem["type"],
  title: string,
  description: string,
  sourceUrl?: string,
): RawItem => ({
  id,
  type,
  title,
  description,
  ...(sourceUrl ? { sourceUrl } : {}),
});

const RICH_ITEMS: RawItem[] = [
  item(
    "fx-1",
    "github",
    "lakeshore-transit",
    "Open transit data pipeline for WNY",
    "https://github.com/example/lakeshore-transit",
  ),
  item(
    "fx-2",
    "url",
    "Buffalo Snow Map — live demo",
    "Real-time plow tracking for Buffalo streets",
    "https://snowmap.example.app",
  ),
  item(
    "fx-3",
    "github",
    "snow-map",
    "The map's data + frontend",
    "https://github.com/example/snow-map",
  ),
  item(
    "fx-4",
    "text",
    "City open-data partnership memo",
    "Outcome memo from the pilot",
  ),
  item(
    "fx-5",
    "text",
    "Demo Day: 2nd place, civic track",
    "UB Hacking outcome",
  ),
];

const THIN_ITEMS: RawItem[] = [
  item(
    "fx-1",
    "github",
    "weekend-scraper",
    "A small scraper I built",
    "https://github.com/example/weekend-scraper",
  ),
];

function richResult(): SynthesisResult {
  return {
    projects: [
      {
        id: "fx-p1",
        title: "Buffalo Snow Map",
        description:
          "A live map that tracks city plows in real time — built, shipped, and used during a real Buffalo winter.",
        sourceItemIds: ["fx-2", "fx-3"],
        evidenceTrack: "product",
        tags: ["React", "Mapbox", "Civic", "Real-time"],
        confidence: 0.92,
      },
      {
        id: "fx-p2",
        title: "Lakeshore Transit",
        description:
          "An open transit-data pipeline normalizing WNY agency feeds into GTFS.",
        sourceItemIds: ["fx-1", "fx-4"],
        evidenceTrack: "code",
        tags: ["TypeScript", "GTFS", "Data"],
        confidence: 0.81,
      },
      {
        id: "fx-p3",
        title: "Demo Day — Civic Track",
        description: "2nd place at UB Hacking for the civic build.",
        sourceItemIds: ["fx-5"],
        evidenceTrack: "impact",
        tags: ["Hackathon"],
        confidence: 0.6,
      },
    ],
    unmergedItemIds: [],
    identity: {
      register: 0.72,
      throughLine: "You build civic tools Buffalo actually uses in the snow.",
      stats: [
        { label: "projects shipped", value: "3" },
        { label: "busiest stretch", value: "this winter" },
        { label: "live in the city", value: "1" },
      ],
      needsQuestion: false,
    },
  };
}

function singleResult(): SynthesisResult {
  return {
    projects: [
      {
        id: "fx-p1",
        title: "Buffalo Snow Map",
        description:
          "A live map that tracks city plows in real time during a real Buffalo winter.",
        sourceItemIds: ["fx-2"],
        evidenceTrack: "product",
        tags: ["React", "Mapbox", "Civic"],
        confidence: 0.9,
      },
    ],
    unmergedItemIds: [],
    identity: {
      register: 0.4,
      throughLine: "You ship one real thing and make it count.",
      stats: [{ label: "project shipped", value: "1" }],
      needsQuestion: false,
    },
  };
}

function thinResult(): SynthesisResult {
  return {
    projects: [
      {
        id: "fx-p1",
        title: "weekend-scraper",
        description: "A small scraper.",
        sourceItemIds: ["fx-1"],
        evidenceTrack: "code",
        tags: ["Python"],
        confidence: 0.4,
      },
    ],
    unmergedItemIds: [],
    identity: {
      register: 0.18,
      throughLine: "",
      stats: [],
      needsQuestion: true,
      question: "What's the one thing you most want this record to show?",
    },
  };
}

/**
 * Parse `?become=` into a fixture, or null when absent / malformed. Format:
 * `fixture[:variant][:delayMs]`.
 */
export function parseBecomeFixture(param: string | null): BecomeFixture | null {
  if (!param || !param.startsWith("fixture")) {
    return null;
  }
  const [, rawVariant, rawDelay] = param.split(":");
  const variant: BecomeFixtureVariant = (
    ["reveal", "single", "thin", "down", "assembling"] as const
  ).includes(rawVariant as BecomeFixtureVariant)
    ? (rawVariant as BecomeFixtureVariant)
    : "reveal";
  const delayMs =
    rawDelay !== undefined ? Math.max(0, Number(rawDelay) || 0) : 1400;

  if (variant === "down") {
    return {
      variant,
      delayMs,
      status: "unavailable",
      rawItems: RICH_ITEMS,
      result: null,
    };
  }
  if (variant === "assembling") {
    return {
      variant,
      delayMs: Number.POSITIVE_INFINITY,
      status: "computing",
      rawItems: RICH_ITEMS,
      result: null,
    };
  }
  const items = variant === "thin" ? THIN_ITEMS : RICH_ITEMS;
  const result =
    variant === "thin"
      ? thinResult()
      : variant === "single"
        ? singleResult()
        : richResult();
  return { variant, delayMs, status: "computing", rawItems: items, result };
}
