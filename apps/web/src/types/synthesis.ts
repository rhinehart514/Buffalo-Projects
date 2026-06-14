// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SYNTHESIS CONTRACT
// The shared shape produced by the synthesis engine (Phase 1A) and consumed
// by the synthesis-session UI + share card. Runs DURING the join dump,
// BEFORE the account exists — so nothing here references a builderId.
//
// The intelligence layer ON TOP of extraction: raw dumped work items →
// (a) coherent clustered PROJECTS with per-project provenance,
// (b) a true identity "through-line" + a few honest stats,
// (c) lazy per-project framing variations.
//
// Generate is INWARD (raw → structured record), never outward resume export.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { ParsedArtifact } from "@/services/artifactParserService";

/**
 * The evidence-source-aware track vocabulary, reused from
 * `Builder.evidenceTrack` (domain.ts). A synthesized project is tagged with
 * the kind of evidence it carries so non-code work (service, impact) is a
 * first-class citizen, not coerced into software signals.
 */
export type EvidenceTrack =
  | "code"
  | "product"
  | "content"
  | "service"
  | "impact";

/**
 * One raw work item fed into synthesis. It is the existing `ParsedArtifact`
 * (the output of artifactParserService / artifactExtractionService) given a
 * STABLE `id` so a clustered project can reference exactly which inputs it was
 * built from (per-project provenance via `sourceItemIds`).
 *
 * The `id` is assigned by the caller (the join flow) when the dump is
 * collected — it is stable within a single synthesis session, not a database id.
 */
export interface RawItem extends ParsedArtifact {
  /** Stable id within this synthesis session. Referenced by sourceItemIds. */
  id: string;
}

/** A coherent project clustered from one or more raw items. */
export interface SynthesisProject {
  /** Stable id within this session. */
  id: string;
  title: string;
  description: string;
  /** ids of the raw items this project was built from (per-project provenance). */
  sourceItemIds: string[];
  /** Evidence-track vocabulary from domain.ts (code/product/content/service/impact). */
  evidenceTrack: EvidenceTrack;
  tags: string[];
  /** 0..1 — how confident the cluster pass is in this grouping. */
  confidence: number;
}

/** A single honest, true stat surfaced in the reveal. Never invented. */
export interface SynthesisStat {
  label: string;
  /** A TRUE value derived from the work, e.g. "7 shipped", "busiest in March". */
  value: string;
}

/** The identity read — the reveal's engine. Strong Claude pass. */
export interface SynthesisIdentity {
  /** 0..1 continuous; = the MORE GENEROUS of the stage slider and the work-weight. */
  register: number;
  /** The one true thread — wholesome, register-aware. */
  throughLine: string;
  /** Up to 3 TRUE stats. Never invented. */
  stats: SynthesisStat[];
  /** Honesty valve: true when synthesis is thin. */
  needsQuestion: boolean;
  /** One sharp question, present iff needsQuestion. */
  question?: string;
}

/** The framing angle. */
export type FramingAngle = "build" | "impact" | "growth";

/** Lazy per-project framing variations, computed only for foregrounded projects. */
export interface SynthesisFraming {
  projectId: string;
  /** Each ≤1 sentence, faithful. */
  framings: { angle: FramingAngle; text: string }[];
}

/** The full result returned by the synthesis route. */
export interface SynthesisResult {
  projects: SynthesisProject[];
  /** ids of raw items that did not cluster into any project. */
  unmergedItemIds: string[];
  identity: SynthesisIdentity;
  /** Computed lazily/separately for foregrounded projects only. */
  framings?: SynthesisFraming[];
}
