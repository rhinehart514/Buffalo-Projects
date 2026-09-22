import {
  POLICY_VERSION,
  QUESTION_VERSION,
  type DiscoveryInput,
  type DiscoveryMatch,
  type Judgment,
} from "./contracts";
import { stateHash } from "./identity";
import type { Candidate } from "./retrieval";

import { calendarDay } from "@/building/calendar";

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
