import {
  defineQueryProjection,
  type ProjectionEvidence,
  type QueryProjection,
  type QueryProjectionScope,
} from "@buffalo/projection-contracts";

import type { BuffaloNowEvent, BuffaloNowJob } from "../../queries/buffaloNow";

export type ProjectFieldScope = Exclude<
  QueryProjectionScope,
  { readonly kind: "public" }
>;

/** Decision values, strongest first. Each has fixed copy in projectFieldCopy. */
export const PROJECT_FIELD_FITS = [
  "direct",
  "supporting",
  "conditional",
] as const;
export const MOVE_IMPACTS = ["high", "medium", "low"] as const;
export const MOVE_EFFORTS = ["low", "medium", "high"] as const;
export const MOVE_TIMINGS = ["now", "soon", "watch"] as const;

export type ProjectFieldFit = (typeof PROJECT_FIELD_FITS)[number];
export type MoveImpact = (typeof MOVE_IMPACTS)[number];
export type MoveEffort = (typeof MOVE_EFFORTS)[number];
export type MoveTiming = (typeof MOVE_TIMINGS)[number];

export interface ProjectFieldFact {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly evidenceSourceIds: readonly string[];
}

/**
 * A query-layer view over a record that was already admitted by its domain.
 * It is not a canonical cross-domain record or permission to bypass the module.
 */
interface ProjectFieldCandidateBase {
  readonly id: string;
  readonly recordId: string;
  readonly label: string;
  readonly summary: string;
  readonly detailPath: string | null;
  readonly source?: {
    readonly id: string;
    readonly name: string;
    readonly url: string | null;
    readonly observedAt: string;
  };
  readonly facts: readonly ProjectFieldFact[];
  readonly evidence: readonly ProjectionEvidence[];
  readonly capabilities: readonly ProjectFieldCapability[];
}

export interface ProjectFieldJobCandidate extends ProjectFieldCandidateBase {
  readonly moduleId: "jobs";
  readonly recordType: "jobs.opening";
  readonly payload: {
    readonly kind: "job";
    readonly record: BuffaloNowJob;
  };
}

export interface ProjectFieldEventCandidate extends ProjectFieldCandidateBase {
  readonly moduleId: "events";
  readonly recordType: "events.event";
  readonly payload: {
    readonly kind: "event";
    readonly record: BuffaloNowEvent;
  };
}

/**
 * A Project Field candidate preserves the domain record admitted by its owner.
 * The discriminator prevents downstream composition from flattening a Job and
 * an Event into a universal Opportunity record.
 */
export type ProjectFieldCandidate =
  | ProjectFieldJobCandidate
  | ProjectFieldEventCandidate;

export interface ProjectFieldCapability {
  readonly id: string;
  readonly kind: "inspect" | "open-source" | "watch" | "prepare";
  readonly label: string;
  readonly effect: "read" | "derived-read" | "requires-approval";
}

export interface ProjectFieldChangeCandidate {
  readonly id: string;
  readonly subjectCandidateId: string;
  readonly kind: string;
  readonly summary: string;
  readonly observedAt: string;
  readonly evidenceSourceIds: readonly string[];
}

/**
 * Typed decisions only; no generated text. Every value is an enum with fixed,
 * reviewed copy (projectFieldCopy.ts) or an id that was supplied as input.
 */
export interface ProjectFieldInterpretation {
  readonly matches: readonly {
    readonly candidateId: string;
    readonly fit: ProjectFieldFit;
    readonly evidenceSourceIds: readonly string[];
  }[];
  readonly meaningfulChanges: readonly {
    readonly changeId: string;
    readonly evidenceSourceIds: readonly string[];
  }[];
  /** Ordered strongest first. The compiler never turns these into Actions. */
  readonly moves: readonly {
    readonly candidateId: string;
    readonly capabilityId: string;
    readonly impact: MoveImpact;
    readonly effort: MoveEffort;
    readonly timing: MoveTiming;
    readonly evidenceSourceIds: readonly string[];
  }[];
}

export interface CompileProjectFieldInput {
  readonly scope: ProjectFieldScope;
  readonly generatedAt: string;
  readonly contextSummary: string;
  readonly candidates: readonly ProjectFieldCandidate[];
  readonly changes: readonly ProjectFieldChangeCandidate[];
  readonly interpretation: ProjectFieldInterpretation;
}

interface ProjectFieldMatch {
  readonly candidate: ProjectFieldCandidate;
  readonly fit: ProjectFieldFit;
  readonly evidenceSourceIds: readonly string[];
}

export interface ProjectFieldProjectionData {
  readonly contextSummary: string;
  readonly matches: readonly ProjectFieldMatch[];
}

export interface MeaningfulChangesProjectionData {
  readonly changes: readonly {
    readonly change: ProjectFieldChangeCandidate;
    readonly subject: Pick<
      ProjectFieldCandidate,
      "id" | "moduleId" | "recordId" | "recordType" | "label" | "detailPath"
    >;
    readonly evidenceSourceIds: readonly string[];
  }[];
}

export interface StrongestMovesProjectionData {
  readonly moves: readonly {
    readonly rank: number;
    readonly subject: Pick<
      ProjectFieldCandidate,
      "id" | "moduleId" | "recordId" | "recordType" | "label" | "detailPath"
    >;
    readonly capability: ProjectFieldCapability;
    readonly impact: MoveImpact;
    readonly effort: MoveEffort;
    readonly timing: MoveTiming;
    readonly evidenceSourceIds: readonly string[];
    readonly status: "recommendation";
  }[];
}

export interface ObjectInspectorProjectionData {
  readonly object: ProjectFieldCandidate;
  readonly relevance: Omit<ProjectFieldMatch, "candidate"> | null;
  readonly recentChanges: readonly MeaningfulChangesProjectionData["changes"][number][];
}

export type ProjectFieldProjection = QueryProjection<
  "project-field",
  ProjectFieldProjectionData
>;
export type MeaningfulChangesProjection = QueryProjection<
  "meaningful-changes",
  MeaningfulChangesProjectionData
>;
export type StrongestMovesProjection = QueryProjection<
  "strongest-moves",
  StrongestMovesProjectionData
>;
export type ObjectInspectorProjection = QueryProjection<
  "object-inspector",
  ObjectInspectorProjectionData
>;

export class InvalidProjectFieldInterpretationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(`Invalid Project Field interpretation:\n- ${issues.join("\n- ")}`);
    this.name = "InvalidProjectFieldInterpretationError";
    this.issues = issues;
  }
}

function uniqueById<T extends { readonly id: string }>(
  values: readonly T[],
  label: string,
  issues: string[],
): ReadonlyMap<string, T> {
  const result = new Map<string, T>();
  for (const value of values) {
    if (!value.id.trim()) {
      issues.push(`${label} contains an empty id`);
    } else if (result.has(value.id)) {
      issues.push(`${label} contains duplicate id ${value.id}`);
    } else {
      result.set(value.id, value);
    }
  }
  return result;
}

function referencedEvidence(
  sourceIds: readonly string[],
  allowed: ReadonlySet<string>,
  label: string,
  issues: string[],
): void {
  if (sourceIds.length === 0) {
    issues.push(`${label} requires source evidence`);
  }
  for (const sourceId of sourceIds) {
    if (!allowed.has(sourceId)) {
      issues.push(`${label} references unavailable evidence ${sourceId}`);
    }
  }
}

export function projectFieldEvidenceKey(evidence: ProjectionEvidence): string {
  return `${evidence.sourceId}:${evidence.observedAt}:${evidence.claimIds?.join(",") ?? ""}`;
}

export const MAX_PROJECT_FIELD_CANDIDATES = 24;

function evidenceForSources(
  candidates: readonly ProjectFieldCandidate[],
  sourceIds: ReadonlySet<string>,
  additionalEvidence: readonly ProjectionEvidence[] = [],
): readonly ProjectionEvidence[] {
  const evidence = [
    ...candidates.flatMap((candidate) => candidate.evidence),
    ...additionalEvidence,
  ];
  return [
    ...new Map(
      evidence
        .filter((entry) => sourceIds.has(entry.sourceId))
        .map((entry) => [projectFieldEvidenceKey(entry), entry]),
    ).values(),
  ];
}

function subject(candidate: ProjectFieldCandidate) {
  return {
    id: candidate.id,
    moduleId: candidate.moduleId,
    recordId: candidate.recordId,
    recordType: candidate.recordType,
    label: candidate.label,
    detailPath: candidate.detailPath,
  } as const;
}

export interface CompiledProjectField {
  readonly projectField: ProjectFieldProjection;
  readonly meaningfulChanges: MeaningfulChangesProjection;
  readonly strongestMoves: StrongestMovesProjection;
}

/**
 * Turn typed Jev decisions into immutable read projections. Dynamic
 * identifiers are checked here because an enum cannot know which candidates,
 * evidence, and capabilities were supplied.
 */
export function compileProjectField(
  input: CompileProjectFieldInput,
): CompiledProjectField {
  const issues: string[] = [];
  const candidates = uniqueById(input.candidates, "candidates", issues);
  const changes = uniqueById(input.changes, "changes", issues);
  const matched = new Set<string>();
  const interpretedChanges = new Set<string>();
  const moveKeys = new Set<string>();

  if (!input.contextSummary.trim()) {
    issues.push("contextSummary is required");
  }
  if (input.interpretation.matches.length > MAX_PROJECT_FIELD_CANDIDATES) {
    issues.push("matches must contain at most 24 items");
  }
  if (input.interpretation.meaningfulChanges.length > 12) {
    issues.push("meaningfulChanges must contain at most 12 items");
  }
  if (input.interpretation.moves.length > 3) {
    issues.push("moves must contain at most 3 items");
  }

  const matches: ProjectFieldMatch[] = [];
  for (const match of input.interpretation.matches) {
    const candidate = candidates.get(match.candidateId);
    if (!candidate) {
      issues.push(`match references unknown candidate ${match.candidateId}`);
      continue;
    }
    if (matched.has(match.candidateId)) {
      issues.push(`matches repeat candidate ${match.candidateId}`);
      continue;
    }
    matched.add(match.candidateId);
    referencedEvidence(
      match.evidenceSourceIds,
      new Set(candidate.evidence.map((entry) => entry.sourceId)),
      `match ${match.candidateId}`,
      issues,
    );
    matches.push({ candidate, ...match });
  }

  const compiledChanges: MeaningfulChangesProjectionData["changes"][number][] =
    [];
  for (const interpretation of input.interpretation.meaningfulChanges) {
    const change = changes.get(interpretation.changeId);
    if (!change) {
      issues.push(
        `meaningful change references unknown change ${interpretation.changeId}`,
      );
      continue;
    }
    if (interpretedChanges.has(change.id)) {
      issues.push(`meaningful changes repeat ${change.id}`);
      continue;
    }
    interpretedChanges.add(change.id);
    const candidate = candidates.get(change.subjectCandidateId);
    if (!candidate) {
      issues.push(
        `change ${change.id} references unknown candidate ${change.subjectCandidateId}`,
      );
      continue;
    }
    const allowedEvidence = new Set([
      ...change.evidenceSourceIds,
      ...candidate.evidence.map((entry) => entry.sourceId),
    ]);
    referencedEvidence(
      interpretation.evidenceSourceIds,
      allowedEvidence,
      `meaningful change ${change.id}`,
      issues,
    );
    compiledChanges.push({
      change,
      subject: subject(candidate),
      evidenceSourceIds: interpretation.evidenceSourceIds,
    });
  }

  const moves: StrongestMovesProjectionData["moves"][number][] = [];
  input.interpretation.moves.forEach((move, index) => {
    const candidate = candidates.get(move.candidateId);
    if (!candidate) {
      issues.push(`move references unknown candidate ${move.candidateId}`);
      return;
    }
    if (!matched.has(move.candidateId)) {
      issues.push(`move references unmatched candidate ${move.candidateId}`);
      return;
    }
    const capability = candidate.capabilities.find(
      (item) => item.id === move.capabilityId,
    );
    if (!capability) {
      issues.push(
        `move for ${move.candidateId} references unavailable capability ${move.capabilityId}`,
      );
      return;
    }
    const moveKey = `${move.candidateId}:${move.capabilityId}`;
    if (moveKeys.has(moveKey)) {
      issues.push(`moves repeat ${moveKey}`);
      return;
    }
    moveKeys.add(moveKey);
    referencedEvidence(
      move.evidenceSourceIds,
      new Set(candidate.evidence.map((entry) => entry.sourceId)),
      `move ${moveKey}`,
      issues,
    );
    moves.push({
      rank: index + 1,
      subject: subject(candidate),
      capability,
      impact: move.impact,
      effort: move.effort,
      timing: move.timing,
      evidenceSourceIds: move.evidenceSourceIds,
      status: "recommendation",
    });
  });

  if (issues.length > 0) {
    throw new InvalidProjectFieldInterpretationError(issues);
  }

  const allSourceIds = new Set([
    ...matches.flatMap((match) => match.evidenceSourceIds),
    ...compiledChanges.flatMap((change) => change.evidenceSourceIds),
    ...moves.flatMap((move) => move.evidenceSourceIds),
  ]);
  const changeEvidence = input.changes.flatMap((change) =>
    change.evidenceSourceIds.map((sourceId) => ({
      sourceId,
      observedAt: change.observedAt,
    })),
  );
  const evidence = evidenceForSources(
    input.candidates,
    allSourceIds,
    changeEvidence,
  );
  const base = {
    contractVersion: "1.0.0" as const,
    version: "1.0.0" as const,
    generatedAt: input.generatedAt,
    scope: input.scope,
    evidence,
  };

  return {
    projectField: defineQueryProjection({
      ...base,
      id: "context.project-field",
      kind: "project-field",
      data: { contextSummary: input.contextSummary, matches },
    }),
    meaningfulChanges: defineQueryProjection({
      ...base,
      id: "context.meaningful-changes",
      kind: "meaningful-changes",
      data: { changes: compiledChanges },
    }),
    strongestMoves: defineQueryProjection({
      ...base,
      id: "context.strongest-moves",
      kind: "strongest-moves",
      data: { moves },
    }),
  };
}

export function compileObjectInspector(
  compiled: CompiledProjectField,
  candidateId: string,
): ObjectInspectorProjection | null {
  const match = compiled.projectField.data.matches.find(
    (item) => item.candidate.id === candidateId,
  );
  if (!match) {
    return null;
  }
  const { candidate, ...relevance } = match;
  const recentChanges = compiled.meaningfulChanges.data.changes.filter(
    (item) => item.subject.id === candidateId,
  );
  const sourceIds = new Set([
    ...relevance.evidenceSourceIds,
    ...recentChanges.flatMap((item) => item.evidenceSourceIds),
  ]);

  return defineQueryProjection({
    contractVersion: "1.0.0",
    id: "context.object-inspector",
    kind: "object-inspector",
    version: "1.0.0",
    generatedAt: compiled.projectField.generatedAt,
    scope: compiled.projectField.scope,
    evidence: evidenceForSources(
      [candidate],
      sourceIds,
      compiled.meaningfulChanges.evidence,
    ),
    data: { object: candidate, relevance, recentChanges },
  });
}
