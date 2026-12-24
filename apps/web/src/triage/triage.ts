import type { TriageCase } from "./reports";
import {
  evidenceFor,
  FAILURE_CAUSES,
  RUNBOOK,
  ruleCause,
  type FailureCause,
} from "./runbook";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  choiceAnswerSchema,
  choiceFromEnum,
  decide,
  gate,
  mapLimited,
  score,
  ScoreAnswerSchema,
  type ConfidenceGate,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

export interface TriageAnalysis {
  /**
   * `jev` when Jev's cause cleared the confidence gate and the report has
   * evidence for it; `rules` when a known pattern matched; `none` otherwise.
   */
  basis: "jev" | "rules" | "none";
  cause: FailureCause;
  likelyCause: string;
  /** Copied from the report by code; never model output. */
  evidenceQuotes: string[];
  suggestedFix: string;
  /** Jev's calibrated confidence in `cause`, when Jev chose it. */
  confidence: number | null;
  /** Jev's expected severity on the 0-3 rubric, when Jev answered. */
  severity: number | null;
}

export interface TriageEntry {
  case: TriageCase;
  analysis: TriageAnalysis;
  /** Why Jev's cause was not used, when Jev was asked. */
  jevFallback: string | null;
}

/** Below this confidence Jev is unsure and the rules answer instead. */
export const CAUSE_GATE: ConfidenceGate = { accept: 0.6, reject: 0 };

const CAUSE_QUESTION = choiceFromEnum(
  "Which cause best explains why this data source did not publish a complete read? Judge from the failure text; the facts give context.",
  FAILURE_CAUSES,
  {
    "robots-txt":
      "The source's robots.txt disallows the URL the collector needs, or robots.txt could not be read.",
    "missing-credentials":
      "A required API key or credential was not configured, so the step was skipped.",
    "host-policy":
      "A listing or redirect pointed at a host outside the approved host policy and was dropped on purpose.",
    "pagination-mismatch":
      "Listing pagination stopped before the source's own total, or collected counts disagree with the reported total.",
    validation:
      "The read succeeded but failed a publication check: a growth gate, a count drop, or a schema error.",
    "rate-limited":
      "The source throttled the collector: HTTP 429 or too many requests.",
    "auth-or-bot-wall":
      "The source requires a login or blocks automated clients: HTTP 401/403, a challenge page, or no session.",
    "site-changed":
      "The source's URL, markup, or API shape changed: HTTP 404/410, invalid JSON, or missing expected fields.",
    "timeout-or-network":
      "Requests timed out, the connection failed, or the server returned 5xx errors.",
    "source-empty":
      "The source returned no records or the board or feed was withdrawn.",
    other: "None of the other causes fits the failure text.",
  },
);

const SEVERITY_QUESTION = score(
  "How urgently does a person need to act on this source?",
  [
    "No data at risk: the source is skipped or retained with its previous records and nothing public is wrong.",
    "Minor: a few listings are stale or missing; fix in the normal course.",
    "Significant: the source publishes a short or stale list, or new records are not reaching the site.",
    "Critical: most of the source's records are missing or expiring, or the source has never been read.",
  ],
);

const CauseAnswerSchema = choiceAnswerSchema(FAILURE_CAUSES);

function runbookAnalysis(
  basis: TriageAnalysis["basis"],
  cause: FailureCause,
  evidenceQuotes: string[],
  jev: { confidence: number | null; severity: number | null } = {
    confidence: null,
    severity: null,
  },
): TriageAnalysis {
  return {
    basis,
    cause,
    likelyCause: RUNBOOK[cause].summary,
    evidenceQuotes,
    suggestedFix: RUNBOOK[cause].step,
    ...jev,
  };
}

export function ruleAnalysis(
  triageCase: TriageCase,
  severity: number | null = null,
): TriageAnalysis {
  const matched = ruleCause(triageCase.failureText, triageCase.failures);
  if (matched) {
    return runbookAnalysis("rules", matched.cause, matched.evidence, {
      confidence: null,
      severity,
    });
  }
  return {
    ...runbookAnalysis("none", "other", triageCase.failureText.slice(0, 1), {
      confidence: null,
      severity,
    }),
    likelyCause:
      triageCase.failureText.length === 0
        ? "The report records no failure text for this source."
        : RUNBOOK.other.summary,
  };
}

/** The case as Jev sees it: counts for context, the report's own text. */
function jevState(triageCase: TriageCase) {
  return {
    pipeline: triageCase.pipeline,
    source: `${triageCase.organization} (${triageCase.sourceId})`,
    collector: triageCase.collector,
    status: triageCase.status,
    observed: triageCase.observed,
    published: triageCase.published,
    previous: triageCase.previous,
    lastSuccessfulAt: triageCase.lastSuccessfulAt,
    failureText: triageCase.failureText,
  };
}

export interface TriageOptions {
  /** Null without TYPESAFE_API_KEY; cached decisions are still used. */
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
}

export async function triageCase(
  triageCase: TriageCase,
  options: TriageOptions,
): Promise<TriageEntry> {
  if (triageCase.failureText.length === 0) {
    return {
      case: triageCase,
      analysis: ruleAnalysis(triageCase),
      jevFallback: null,
    };
  }
  let answers;
  try {
    answers = await decide(
      {
        state: jevState(triageCase),
        questions: { cause: CAUSE_QUESTION, severity: SEVERITY_QUESTION },
      },
      options,
    );
  } catch (error) {
    return {
      case: triageCase,
      analysis: ruleAnalysis(triageCase),
      jevFallback: `Jev call failed: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
  if (answers === null) {
    return {
      case: triageCase,
      analysis: ruleAnalysis(triageCase),
      jevFallback: null,
    };
  }
  const cause = CauseAnswerSchema.safeParse(answers.cause);
  const severity = ScoreAnswerSchema.safeParse(answers.severity);
  const severityValue = severity.success ? severity.data.score : null;
  if (!cause.success) {
    return {
      case: triageCase,
      analysis: ruleAnalysis(triageCase, severityValue),
      jevFallback: "Jev returned a cause outside the runbook",
    };
  }
  const { choice, confidence } = cause.data;
  const rules = ruleAnalysis(triageCase, severityValue);
  const described = `${choice} at ${confidence.toFixed(2)}`;
  if (gate(confidence, CAUSE_GATE) !== "accept") {
    return {
      case: triageCase,
      analysis: rules,
      jevFallback: `Jev unsure (${described})`,
    };
  }
  const evidence = evidenceFor(
    choice,
    triageCase.failureText,
    triageCase.failures,
  );
  if (evidence.length === 0 && rules.basis === "rules") {
    // Jev is confident, but the report shows a different known shape and
    // nothing for Jev's cause. Report text outranks a decision about it.
    return {
      case: triageCase,
      analysis: rules,
      jevFallback: `Jev chose ${described}, but the report has no ${choice} evidence`,
    };
  }
  return {
    case: triageCase,
    analysis: runbookAnalysis(
      "jev",
      choice,
      evidence.length > 0 ? evidence : triageCase.failureText.slice(0, 1),
      { confidence, severity: severityValue },
    ),
    jevFallback: null,
  };
}

export function triageCases(
  cases: readonly TriageCase[],
  options: TriageOptions,
): Promise<TriageEntry[]> {
  return mapLimited(cases, 4, (entry) => triageCase(entry, options));
}
