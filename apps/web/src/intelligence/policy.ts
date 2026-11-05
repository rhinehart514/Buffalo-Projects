import {
  POLICY_VERSION,
  QUESTION_VERSION,
  type DiscoveryInput,
  type DiscoveryMatch,
  type Judgment,
} from "./contracts";
import { stateHash } from "./identity";
import type { Candidate } from "./retrieval";

import { calendarDay } from "@/time/buffaloDate";

export { POLICY_VERSION };
export function baselineJudgment(
  candidate: Candidate,
  input: DiscoveryInput,
  now: Date,
): Judgment {
  return {
    recordId: candidate.record.id,
    recordVersion: candidate.record.version,
    stateHash: stateHash([input, candidate.record, calendarDay(now)]),
    provider: "baseline",
    model: "lexical-expansion-1",
    questionVersion: QUESTION_VERSION,
    evaluatedAt: now.toISOString(),
    relevance: null,
    actionable: null,
    interruption: null,
    calibration: "not_locally_validated",
  };
}
export function decide(
  candidate: Candidate,
  judgment: Judgment,
  now: Date,
  useModel: boolean,
): DiscoveryMatch | null {
  if (useModel && judgment.relevance !== null && judgment.relevance < 0.45) {
    return null;
  }
  const why = candidate.terms.length
    ? [`Matches your words: ${candidate.terms.join(", ")}.`]
    : [];
  if (candidate.expanded.length) {
    why.push(
      `Related retrieval terms: ${candidate.expanded.join(", ")}. This is a search expansion, not a confirmed relationship.`,
    );
  }
  const gaps: string[] = [];
  if (!candidate.record.location) {
    gaps.push("The source does not establish a location.");
  }
  if (!candidate.record.actionUrl) {
    gaps.push("No direct action link is published. Inspect the source first.");
  }
  const observationTimes = candidate.record.evidence
    .map((evidence) => evidence.observedAt && Date.parse(evidence.observedAt))
    .filter((value): value is number => typeof value === "number");
  if (observationTimes.length !== candidate.record.evidence.length) {
    gaps.push("Some source observation times are unknown.");
  }
  if (observationTimes.some((time) => now.getTime() - time > 14 * 86400000)) {
    gaps.push(
      "Some evidence was last checked more than 14 days ago. Recheck at the source.",
    );
  }
  if (judgment.provider === "typesafe") {
    gaps.push(
      "Model fit is inferred and has not been calibrated against local outcomes.",
    );
  }
  const review =
    gaps.length > 0 || (useModel && (judgment.relevance ?? 0) < 0.8);
  return {
    record: candidate.record,
    rankScore:
      useModel && judgment.relevance !== null
        ? judgment.relevance * 100 + Math.min(candidate.score, 10)
        : candidate.score,
    rankingMethod:
      useModel && judgment.provider === "typesafe" ? "typesafe" : "baseline",
    scoreMeaning: "ranking_only_not_probability",
    why,
    gaps,
    judgment,
    disposition: review ? "review" : "inspect",
  };
}

export const WORKSPACE_LIMITS = {
  intents: 20,
  receipts: 100,
  seen: 500,
  outcomes: 200,
  externalReviewsPerDay: 20,
  dueWatches: 5,
} as const;
export const CONNECTED_KINDS = [
  "job",
  "event",
  "ask",
  "exhibit",
  "output",
  "space",
] as const;
export const DISCONNECTED_KINDS = [
  "organization",
  "program",
  "procurement",
  "resource",
  "project",
] as const;

export function intelligenceEnabled(): boolean {
  return process.env["BUFFALO_INTELLIGENCE_ENABLED"] === "1";
}
export function intelligenceActivation() {
  const allowedSourceIds = (process.env["BUFFALO_JEV_ALLOWED_SOURCE_IDS"] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return {
    allowedSourceIds,
    shadowEnabled: process.env["BUFFALO_JEV_SHADOW_ENABLED"] === "1",
    modelRankingEnabled: process.env["BUFFALO_JEV_MCP_RANKING_ENABLED"] === "1",
  };
}
