import type { TriageEntry } from "./triage";

import {
  describeCompletenessDrift,
  type CompletenessDrift,
} from "@/jobs/completeness";
import { counted } from "@/lib/counted";

const BASIS_NOTE: Record<TriageEntry["analysis"]["basis"], string> = {
  jev: "Cause chosen by Jev and backed by report text.",
  rules: "Matched a known failure pattern.",
  none: "No known pattern matched; read the report.",
};

function cell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\s+/g, " ");
}

function codeSpan(value: string): string {
  const fence = value.includes("`") ? "``" : "`";
  return `${fence}${value.replace(/\s+/g, " ")}${fence}`;
}

/** A GitHub issue body: a summary table, then one section per source. */
export function renderTriageMarkdown(input: {
  generatedAt: string;
  entries: readonly TriageEntry[];
  validationErrors: readonly string[];
  /** Fields a source stopped stating; published anyway, listed for review. */
  completenessDrift?: readonly CompletenessDrift[];
  jevConfigured: boolean;
}): string {
  const { entries, validationErrors } = input;
  const drift = input.completenessDrift ?? [];
  const lines = [
    `# Data refresh triage (${input.generatedAt.slice(0, 10)})`,
    "",
    entries.length === 0 && validationErrors.length === 0
      ? `Every source published a complete read.${drift.length > 0 ? " Some state fields less often than before; see below." : ""}`
      : `${counted(entries.length, "source needs", "sources need")} attention.${input.jevConfigured ? "" : " No Jev key was set, so causes come from known failure patterns only."}`,
  ];
  if (validationErrors.length > 0) {
    lines.push(
      "",
      "## Snapshot validation errors",
      "",
      ...validationErrors.map((error) => `- ${codeSpan(error)}`),
    );
  }
  if (drift.length > 0) {
    lines.push(
      "",
      "## Completeness drops",
      "",
      "Published, but these sources state a field much less often than in the previous snapshot. Check whether the collector stopped reading it.",
      "",
      ...drift.map((entry) => `- ${describeCompletenessDrift(entry)}`),
    );
  }
  if (entries.length > 0) {
    lines.push(
      "",
      "| Pipeline | Source | Status | Observed | Published | Previous | Last success |",
      "|---|---|---|---:|---:|---:|---|",
      ...entries.map(({ case: source }) =>
        [
          "",
          source.pipeline,
          cell(`${source.organization} (${source.sourceId})`),
          source.status,
          source.observed,
          source.published,
          source.previous ?? "",
          source.lastSuccessfulAt?.slice(0, 10) ?? "",
          "",
        ]
          .join(" | ")
          .trim(),
      ),
    );
  }
  for (const { case: source, analysis, jevFallback } of entries) {
    lines.push(
      "",
      `## ${source.organization}: ${source.status}`,
      "",
      `${codeSpan(source.sourceId)} via ${source.collector}. ${BASIS_NOTE[analysis.basis]}`,
      "",
      `**Likely cause** (${codeSpan(analysis.cause)}${analysis.confidence === null ? "" : `, confidence ${analysis.confidence.toFixed(2)}`}). ${analysis.likelyCause}`,
      ...(analysis.severity === null
        ? []
        : ["", `**Severity.** ${analysis.severity.toFixed(1)} of 3.`]),
      "",
      "**Evidence from the report.**",
      "",
      ...(analysis.evidenceQuotes.length === 0
        ? ["- (none recorded)"]
        : analysis.evidenceQuotes.map((quote) => `- ${codeSpan(quote)}`)),
      "",
      `**Runbook step.** ${analysis.suggestedFix}`,
    );
    if (jevFallback) {
      lines.push("", `_Rules answered: ${jevFallback}._`);
    }
  }
  return `${lines.join("\n")}\n`;
}
