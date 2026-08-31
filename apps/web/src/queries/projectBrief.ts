import {
  defineQueryProjection,
  type ProjectionEvidence,
  type QueryProjection,
} from "@buffalo/projection-contracts";

import type {
  CompiledProjectField,
  MeaningfulChangesProjectionData,
  ObjectInspectorProjection,
  ObjectInspectorProjectionData,
  ProjectFieldProjectionData,
  StrongestMovesProjectionData,
} from "./projectField";

export interface ProjectBriefProjectionData {
  readonly contextSummary: string;
  readonly localPaths: ProjectFieldProjectionData["matches"];
  readonly meaningfulChanges: MeaningfulChangesProjectionData["changes"];
  readonly recommendations: StrongestMovesProjectionData["moves"];
  readonly selectedInspector: ObjectInspectorProjectionData | null;
  readonly boundary: {
    readonly kind: "work-product";
    readonly possession: "owner";
    readonly actions: "not-performed";
    readonly results: "not-claimed";
  };
}

export type ProjectBriefProjection = QueryProjection<
  "project-brief",
  ProjectBriefProjectionData
>;

export interface CompileProjectBriefInput {
  readonly compiled: CompiledProjectField;
  readonly selectedInspector?: ObjectInspectorProjection | null;
}

export interface CompiledProjectBrief {
  readonly projectBrief: ProjectBriefProjection;
  readonly markdown: string;
  readonly json: string;
}

export class InvalidProjectBriefInputError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Project Brief input:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidProjectBriefInputError";
    this.issues = issues;
  }
}

function requireConsistentCompilation(input: CompileProjectBriefInput): void {
  const projections = [
    input.compiled.projectField,
    input.compiled.meaningfulChanges,
    input.compiled.strongestMoves,
    ...(input.selectedInspector ? [input.selectedInspector] : []),
  ];
  const generatedAt = input.compiled.projectField.generatedAt;
  if (
    projections.some((projection) => projection.generatedAt !== generatedAt)
  ) {
    throw new InvalidProjectBriefInputError([
      "all projections must share generatedAt",
    ]);
  }
  const scope = JSON.stringify(input.compiled.projectField.scope);
  if (
    projections.some((projection) => JSON.stringify(projection.scope) !== scope)
  ) {
    throw new InvalidProjectBriefInputError([
      "all projections must share scope",
    ]);
  }
  if (input.selectedInspector) {
    const match = input.compiled.projectField.data.matches.find(
      (item) => item.candidate.id === input.selectedInspector?.data.object.id,
    );
    const expectedRelevance = match
      ? (({ candidate: _candidate, ...relevance }) => relevance)(match)
      : null;
    const expectedChanges = match
      ? input.compiled.meaningfulChanges.data.changes.filter(
          (item) => item.subject.id === match.candidate.id,
        )
      : [];
    if (
      !match ||
      JSON.stringify(match.candidate) !==
        JSON.stringify(input.selectedInspector.data.object) ||
      JSON.stringify(expectedRelevance) !==
        JSON.stringify(input.selectedInspector.data.relevance) ||
      JSON.stringify(expectedChanges) !==
        JSON.stringify(input.selectedInspector.data.recentChanges)
    ) {
      throw new InvalidProjectBriefInputError([
        "selected Inspector must come from the compiled Project Field",
      ]);
    }
  }
}

function evidenceKey(evidence: ProjectionEvidence): string {
  return `${evidence.sourceId}:${evidence.observedAt}:${evidence.claimIds?.join(",") ?? ""}`;
}

function collectEvidence(
  input: CompileProjectBriefInput,
): readonly ProjectionEvidence[] {
  return [
    ...new Map(
      [
        ...input.compiled.projectField.evidence,
        ...input.compiled.meaningfulChanges.evidence,
        ...input.compiled.strongestMoves.evidence,
      ].map((evidence) => [evidenceKey(evidence), evidence]),
    ).values(),
  ];
}

function inline(value: string): string {
  const normalized = value.replace(/\s+/gu, " ").trim();
  return [..."\\`*_{}[]<>#"].reduce(
    (result, character) => result.replaceAll(character, `\\${character}`),
    normalized,
  );
}

function code(value: string): string {
  return value.replace(/`/gu, "'").replace(/\s+/gu, " ").trim();
}

function sourceLines(
  sourceIds: readonly string[],
  evidence: readonly ProjectionEvidence[],
): readonly string[] {
  const allowed = new Set(sourceIds);
  return [
    ...new Map(
      evidence
        .filter((entry) => allowed.has(entry.sourceId))
        .map((entry) => [
          `${entry.sourceId}:${entry.observedAt}`,
          `- Source \`${code(entry.sourceId)}\` — observed ${entry.observedAt}`,
        ]),
    ).values(),
  ];
}

function scopeLine(projectBrief: ProjectBriefProjection): string {
  const { scope } = projectBrief;
  if (scope.kind === "working-context") {
    return `Ephemeral working context \`${code(scope.contextId)}\`; compiling this Brief does not retain it.`;
  }
  if (scope.kind === "project") {
    return `Owner-controlled Project \`${code(scope.projectId)}\`; compiling this Brief does not alter it.`;
  }
  return "Public scope.";
}

function renderMarkdown(projectBrief: ProjectBriefProjection): string {
  const { data, evidence } = projectBrief;
  const lines = [
    "# Buffalo Project Brief",
    "",
    `Generated: ${projectBrief.generatedAt}`,
    `Scope: ${scopeLine(projectBrief)}`,
    "",
    "## Project",
    "",
    inline(data.contextSummary),
    "",
    "## Possible local paths from current sources",
    "",
  ];

  if (data.localPaths.length === 0) {
    lines.push("No supported local paths were identified.", "");
  } else {
    for (const path of data.localPaths) {
      lines.push(
        `### ${inline(path.candidate.label)}`,
        "",
        inline(path.candidate.summary),
        "",
        `Why it may matter: ${inline(path.whyItMatters)}`,
        `Fit: ${path.fit}`,
      );
      if (path.candidate.detailPath) {
        lines.push(`Record: \`${code(path.candidate.detailPath)}\``);
      }
      for (const fact of path.candidate.facts) {
        lines.push(`- ${inline(fact.label)}: ${inline(fact.value)}`);
      }
      lines.push(...sourceLines(path.evidenceSourceIds, evidence));
      for (const uncertainty of path.uncertainties) {
        lines.push(`Uncertainty: ${inline(uncertainty)}`);
      }
      lines.push("");
    }
  }

  lines.push("## Meaningful changes", "");
  if (data.meaningfulChanges.length === 0) {
    lines.push("No comparative changes were established.", "");
  } else {
    for (const item of data.meaningfulChanges) {
      lines.push(
        `### ${inline(item.subject.label)}`,
        "",
        inline(item.change.summary),
        "",
        `Why it may matter: ${inline(item.whyItMatters)}`,
        `Observed: ${item.change.observedAt}`,
        ...sourceLines(item.evidenceSourceIds, evidence),
        "",
      );
    }
  }

  lines.push("## Recommended next moves", "");
  if (data.recommendations.length === 0) {
    lines.push("No grounded next move was recommended.", "");
  } else {
    for (const recommendation of data.recommendations) {
      lines.push(
        `${recommendation.rank}. **${inline(recommendation.title)}** — ${inline(recommendation.subject.label)}`,
        "",
        inline(recommendation.rationale),
        "",
        `Impact: ${recommendation.impact} · Effort: ${recommendation.effort} · Timing: ${recommendation.timing}`,
        `Available capability: ${inline(recommendation.capability.label)} (${recommendation.capability.effect})`,
        ...sourceLines(recommendation.evidenceSourceIds, evidence),
      );
      if (recommendation.uncertainty) {
        lines.push(`Uncertainty: ${inline(recommendation.uncertainty)}`);
      }
      lines.push("");
    }
  }

  if (data.selectedInspector) {
    lines.push(
      "## Selected object",
      "",
      `### ${inline(data.selectedInspector.object.label)}`,
      "",
      inline(data.selectedInspector.object.summary),
      "",
    );
  }

  lines.push(
    "## Boundaries",
    "",
    "This is a recommendation. No Action has been performed and no Result is claimed.",
    "Source Owners and Decision Owners retain authority over their records and decisions.",
    "",
  );

  return lines.join("\n");
}

/**
 * Package grounded Project Field projections into a portable Work Product.
 * This formatter performs no Action, claims no Result, and persists nothing.
 */
export function compileProjectBrief(
  input: CompileProjectBriefInput,
): CompiledProjectBrief {
  requireConsistentCompilation(input);
  const { compiled, selectedInspector = null } = input;
  const projectBrief = defineQueryProjection({
    contractVersion: "1.0.0",
    id: "context.project-brief",
    kind: "project-brief",
    version: "1.0.0",
    generatedAt: compiled.projectField.generatedAt,
    scope: compiled.projectField.scope,
    evidence: collectEvidence(input),
    data: {
      contextSummary: compiled.projectField.data.contextSummary,
      localPaths: compiled.projectField.data.matches,
      meaningfulChanges: compiled.meaningfulChanges.data.changes,
      recommendations: compiled.strongestMoves.data.moves,
      selectedInspector: selectedInspector?.data ?? null,
      boundary: {
        kind: "work-product",
        possession: "owner",
        actions: "not-performed",
        results: "not-claimed",
      },
    },
  });

  return Object.freeze({
    projectBrief,
    markdown: renderMarkdown(projectBrief),
    json: JSON.stringify(projectBrief, null, 2),
  });
}
