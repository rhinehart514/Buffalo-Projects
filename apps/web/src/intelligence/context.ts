import { z } from "zod";

import {
  discoverInputSchema,
  recordSchema,
  type PublicCorpusReader,
} from "./contracts";
import { eligible } from "./retrieval";

import { recordIdSchema } from "@/building/contracts";

export const contextInputSchema = z
  .object({
    id: recordIdSchema,
    limit: z.number().int().min(1).max(12).default(6),
  })
  .strict();
export const contextOutputSchema = z
  .object({
    record: recordSchema.nullable(),
    related: z.array(
      z
        .object({
          record: recordSchema,
          reason: z.string(),
          epistemicState: z.literal("derived"),
          sharedReferenceIds: z.array(z.string()),
        })
        .strict(),
    ),
    queriedAt: z.string().datetime(),
    boundary: z.string(),
  })
  .strict();
export type ContextInput = z.input<typeof contextInputSchema>;
export async function inspectContext(
  raw: ContextInput,
  reader: PublicCorpusReader,
  now = new Date(),
) {
  const input = contextInputSchema.parse(raw);
  const constraints = discoverInputSchema.parse({ request: "Inspect context" });
  const referencePredicates = new Set([
    "published_by",
    "hosted_by",
    "located_at",
  ]);
  const corpus = await reader.read(now);
  const found = corpus.records.find((record) => record.id === input.id);
  const record = found ? await reader.revalidate(found, now) : null;
  if (
    !record ||
    record.version !== found?.version ||
    !eligible(record, constraints, now)
  ) {
    return contextOutputSchema.parse({
      record: null,
      related: [],
      queriedAt: now.toISOString(),
      boundary:
        "Unavailable records are not reconstructed from earlier publication.",
    });
  }
  const targets = new Set(
    record.relations
      .filter((relation) => referencePredicates.has(relation.predicate))
      .map((relation) => relation.targetId),
  );
  const neighbors = corpus.records
    .filter(
      (candidate) =>
        candidate.id !== record.id && eligible(candidate, constraints, now),
    )
    .map((candidate) => ({
      candidate,
      shared: [
        ...new Set(
          candidate.relations
            .filter((relation) => referencePredicates.has(relation.predicate))
            .map((relation) => relation.targetId)
            .filter((target) => targets.has(target)),
        ),
      ],
    }))
    .filter((candidate) => candidate.shared.length > 0)
    .sort(
      (a, b) =>
        b.shared.length - a.shared.length ||
        a.candidate.id.localeCompare(b.candidate.id),
    )
    .slice(0, 24);
  const related = (
    await Promise.all(
      neighbors.map(async ({ candidate, shared }) => {
        try {
          const current = await reader.revalidate(candidate, now);
          if (current?.version !== candidate.version) {
            return null;
          }
          return {
            record: current,
            reason:
              "Shares a source-backed organization or place reference. This does not establish a partnership, invitation or personal relationship.",
            epistemicState: "derived" as const,
            sharedReferenceIds: shared,
          };
        } catch {
          return null;
        }
      }),
    )
  )
    .filter((value) => value !== null)
    .slice(0, input.limit);
  const stillCurrent = await reader.revalidate(record, now);
  return contextOutputSchema.parse({
    record: stillCurrent?.version === record.version ? stillCurrent : null,
    related: stillCurrent?.version === record.version ? related : [],
    queriedAt: now.toISOString(),
    boundary:
      "These connections are derived from published references, not a social graph of private people or intentions. Source owners retain authority.",
  });
}
