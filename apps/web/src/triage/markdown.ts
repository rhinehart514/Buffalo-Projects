import type { TriageEntry } from "./triage";

const BASIS_NOTE: Record<TriageEntry["analysis"]["basis"], string> = {
  model:
    "Model suggestion. Every quote below was checked against the report text.",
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
  modelConfigured: boolean;
}): string {
  const { entries, validationErrors } = input;
  const lines = [
    `# Data refresh triage (${input.generatedAt.slice(0, 10)})`,
    "",
    entries.length === 0 && validationErrors.length === 0
      ? "Every source published a complete read."
      : `${entries.length} source${entries.length === 1 ? "" : "s"} need${entries.length === 1 ? "s" : ""} attention.${input.modelConfigured ? "" : " No model key was set, so causes come from known failure patterns only."}`,
  ];
  if (validationErrors.length > 0) {
    lines.push(
      "",
      "## Snapshot validation errors",
      "",
      ...validationErrors.map((error) => `- ${codeSpan(error)}`),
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
  for (const { case: source, analysis, rejectedModelAnswer } of entries) {
    lines.push(
      "",
      `## ${source.organization}: ${source.status}`,
      "",
      `${codeSpan(source.sourceId)} via ${source.collector}. ${BASIS_NOTE[analysis.basis]}`,
      "",
      `**Likely cause.** ${analysis.likelyCause}`,
      "",
      "**Evidence from the report.**",
      "",
      ...(analysis.evidenceQuotes.length === 0
        ? ["- (none recorded)"]
        : analysis.evidenceQuotes.map((quote) => `- ${codeSpan(quote)}`)),
      "",
      `**Suggested fix.** ${analysis.suggestedFix}`,
    );
    if (rejectedModelAnswer) {
      lines.push("", `_Model answer discarded: ${rejectedModelAnswer}._`);
    }
  }
  return `${lines.join("\n")}\n`;
}
