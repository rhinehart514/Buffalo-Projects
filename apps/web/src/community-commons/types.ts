import { z } from "zod";

/**
 * Commons snapshots are written by the collector and read back from storage,
 * so every shape is a schema that the reader checks rather than trusts.
 */
const PersonSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  collector: z.string(),
  organization: z.string(),
  role: z.string(),
  location: z.string(),
  regional_tie: z.string(),
  evidence_date: z.string(),
  observed_at: z.string(),
  claimCount: z.number(),
});

export const IndexedPersonSchema = PersonSummarySchema.extend({
  searchFields: z.record(z.string(), z.string()),
});
export type IndexedPerson = z.infer<typeof IndexedPersonSchema>;

/** Source records keep the collector's own fields, shown as-is. */
const SourceValueSchema = z.json();
export type SourceValue = z.infer<typeof SourceValueSchema>;
const SourceRecordSchema = z.record(z.string(), SourceValueSchema);

export const PersonDetailSchema = z.object({
  id: z.string(),
  record: SourceRecordSchema,
  observations: z.array(SourceRecordSchema),
  relationships: z.array(SourceRecordSchema),
  claims: z.array(
    z.object({
      provider: z.string(),
      predicate: z.string(),
      value: SourceValueSchema,
      observed: z.number(),
      url: z.string(),
      sha256: z.string(),
    }),
  ),
});
export type PersonDetail = z.infer<typeof PersonDetailSchema>;

export const ManifestSchema = z.object({
  schemaVersion: z.literal(1),
  version: z.string().regex(/^[\w-]+$/),
  createdAt: z.string(),
  counts: z.record(z.string(), z.number()),
  collectors: z.record(z.string(), z.number()),
  files: z.record(
    z.string(),
    z.object({ sha256: z.string(), bytes: z.number(), chunks: z.number() }),
  ),
});
export type Manifest = z.infer<typeof ManifestSchema>;

export const SearchResultSchema = z.object({
  ranking: z
    .object({
      model: z.string(),
      candidateCount: z.number(),
      reviewed: z.number(),
      cached: z.boolean(),
    })
    .optional(),
  people: z.array(
    PersonSummarySchema.extend({
      matchedFields: z.array(z.string()),
      assessment: z
        .object({
          relevance: z.enum(["strong", "partial", "insufficient"]),
          confidence: z.number(),
          field: z.string(),
          excerpt: z.string(),
        })
        .optional(),
    }),
  ),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
  snapshot: ManifestSchema.pick({
    version: true,
    createdAt: true,
    counts: true,
    collectors: true,
  }),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;
