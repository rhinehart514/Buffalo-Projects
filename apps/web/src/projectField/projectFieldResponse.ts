import { z } from "zod";

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

const text = z.string().trim().min(1);
const localPath = z.string().trim().startsWith("/").nullable();

const evidenceSchema = z.object({
  sourceId: text,
  observedAt: z.iso.datetime(),
});

const sourceSchema = z.object({
  id: text,
  name: text,
  url: z.url().nullable(),
  observedAt: z.iso.datetime(),
});

const candidateSchema = z.object({
  id: text,
  recordType: text,
  label: text,
  summary: text,
  detailPath: localPath,
  source: sourceSchema.optional(),
  facts: z.array(
    z.object({
      id: text,
      label: text,
      value: text,
      evidenceSourceIds: z.array(text),
    }),
  ),
  evidence: z.array(evidenceSchema),
});

const matchSchema = z.object({
  candidate: candidateSchema,
  fit: z.enum(["direct", "supporting", "conditional"]),
  whyItMatters: text,
  evidenceSourceIds: z.array(text),
  uncertainties: z.array(text),
});

const subjectSchema = z.object({
  id: text,
  label: text,
  detailPath: localPath,
});

const moveSchema = z.object({
  rank: z.number().int().positive(),
  subject: subjectSchema,
  title: text,
  rationale: text,
  impact: z.enum(["high", "medium", "low"]),
  effort: z.enum(["low", "medium", "high"]),
  timing: z.enum(["now", "soon", "watch"]),
  evidenceSourceIds: z.array(text),
  uncertainty: text.nullable(),
  status: z.literal("recommendation"),
});

const changeSchema = z.object({
  change: z.object({
    id: text,
    summary: text,
    observedAt: z.iso.datetime(),
  }),
  subject: subjectSchema,
  whyItMatters: text,
  evidenceSourceIds: z.array(text),
});

const workingScopeSchema = z.object({
  kind: z.literal("working-context"),
  contextId: text,
  retention: z.literal("ephemeral"),
});

const projectFieldProjectionSchema = z.object({
  kind: z.literal("project-field"),
  generatedAt: z.iso.datetime(),
  scope: workingScopeSchema,
  data: z.object({
    contextSummary: text,
    matches: z.array(matchSchema),
  }),
});

const strongestMovesProjectionSchema = z.object({
  kind: z.literal("strongest-moves"),
  scope: workingScopeSchema,
  data: z.object({ moves: z.array(moveSchema) }),
});

const meaningfulChangesProjectionSchema = z.object({
  kind: z.literal("meaningful-changes"),
  scope: workingScopeSchema,
  data: z.object({ changes: z.array(changeSchema) }),
});

const projectBriefProjectionSchema = z.object({
  kind: z.literal("project-brief"),
  generatedAt: z.iso.datetime(),
  scope: workingScopeSchema,
  data: z.object({
    contextSummary: text,
    localPaths: z.array(matchSchema),
    meaningfulChanges: z.array(changeSchema),
    recommendations: z.array(moveSchema),
    selectedInspector: z.unknown().nullable(),
    boundary: z.object({
      kind: z.literal("work-product"),
      possession: z.literal("owner"),
      actions: z.literal("not-performed"),
      results: z.literal("not-claimed"),
    }),
  }),
});

const responseSchema = z.object({
  contextId: text,
  projections: z.object({
    projectField: projectFieldProjectionSchema,
    strongestMoves: strongestMovesProjectionSchema,
    meaningfulChanges: meaningfulChangesProjectionSchema.optional(),
    projectBrief: projectBriefProjectionSchema,
  }),
  markdown: text.nullable().optional(),
});

export type FieldCandidate = z.infer<typeof candidateSchema>;
export type FieldMatch = z.infer<typeof matchSchema>;
export type FieldChange = z.infer<typeof changeSchema>;

export interface ProjectFieldResponse {
  readonly contextId: string;
  readonly contextSummary: string;
  readonly generatedAt: string;
  readonly matches: readonly FieldMatch[];
  readonly moves: readonly z.infer<typeof moveSchema>[];
  readonly changes: readonly FieldChange[];
  readonly projectBrief: z.infer<typeof projectBriefProjectionSchema>["data"];
  readonly markdown: string | null;
}

/** Reduce endpoint JSON to the fields this authored surface is allowed to show. */
export function parseProjectFieldResponse(
  value: JsonValue,
): ProjectFieldResponse {
  const parsed = responseSchema.parse(value);
  const { contextId, projections } = parsed;
  if (
    projections.projectField.scope.contextId !== contextId ||
    projections.strongestMoves.scope.contextId !== contextId ||
    (projections.meaningfulChanges !== undefined &&
      projections.meaningfulChanges.scope.contextId !== contextId) ||
    projections.projectBrief.scope.contextId !== contextId
  ) {
    throw new Error("Projection context does not match the response context");
  }
  return {
    contextId,
    contextSummary: projections.projectField.data.contextSummary,
    generatedAt: projections.projectField.generatedAt,
    matches: projections.projectField.data.matches,
    moves: projections.strongestMoves.data.moves,
    changes: projections.meaningfulChanges?.data.changes ?? [],
    projectBrief: projections.projectBrief.data,
    markdown: parsed.markdown ?? null,
  };
}
