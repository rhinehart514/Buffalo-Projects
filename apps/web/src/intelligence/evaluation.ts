import type { DiscoveryOutput } from "./contracts";

export interface EvaluationLabel {
  readonly queryId: string;
  readonly recordId: string;
  readonly relevant: boolean;
}
/** Only labels supplied by an evaluator count as ground truth; impressions and clicks do not. */
export function evaluateDiscovery(
  queryId: string,
  output: DiscoveryOutput,
  labels: readonly EvaluationLabel[],
  k = 3,
) {
  if (!Number.isInteger(k) || k < 1 || k > 20) {
    throw new RangeError("Use k from 1 through 20");
  }
  const truth = new Map(
    labels
      .filter((label) => label.queryId === queryId)
      .map((label) => [label.recordId, label.relevant]),
  );
  const selected = output.matches.slice(0, k);
  const judged = selected.filter((match) => truth.has(match.record.id));
  const positive = judged.filter(
    (match) => truth.get(match.record.id) === true,
  ).length;
  const relevantCount = [...truth.values()].filter(Boolean).length;
  const probabilities = output.matches.flatMap((match) => {
    const actual = truth.get(match.record.id);
    return actual !== undefined && match.judgment.relevance !== null
      ? [{ predicted: match.judgment.relevance, actual: actual ? 1 : 0 }]
      : [];
  });
  const brier = probabilities.length
    ? probabilities.reduce(
        (total, item) => total + (item.predicted - item.actual) ** 2,
        0,
      ) / probabilities.length
    : null;
  return {
    queryId,
    k,
    returned: selected.length,
    labeled: judged.length,
    unlabeled: selected.length - judged.length,
    precisionAtK:
      judged.length === selected.length && selected.length
        ? positive / selected.length
        : null,
    recallAtK: relevantCount ? positive / relevantCount : null,
    brierScore: brier,
    probabilityLabelCount: probabilities.length,
    probabilityEvaluationScope:
      "Returned, labeled records only. This is selection-biased and does not establish full-model calibration.",
    hasUnlabeledResults: judged.length !== selected.length,
  };
}
