import { z } from "zod";

import { buildJson } from "@/building/http";
import collected from "@/data/collected-events.json";
import { collectedEventsArtifactSchema } from "@/events/acquisition/contracts";
import { enforceApiRateLimit } from "@/middleware/rateLimit";

export const dynamic = "force-dynamic";
const querySchema = z
  .object({
    since: z.string().datetime().optional(),
    sourceId: z.string().max(128).optional(),
    offset: z.coerce.number().int().min(0).max(50_000).default(0),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export async function GET(request: Request) {
  const rate = await enforceApiRateLimit(request);
  if (!rate.allowed) {
    return rate.response ?? buildJson({ error: "Rate limited" }, 429);
  }
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!parsed.success) {
    return buildJson({ error: "Invalid query" }, 400);
  }
  const snapshot = collectedEventsArtifactSchema.parse(collected);
  const input = parsed.data;
  const filtered = snapshot.changes.filter(
    (change) =>
      (!input.since || change.observedAt > input.since) &&
      (!input.sourceId || change.sourceId === input.sourceId),
  );
  return buildJson({
    changes: filtered.slice(input.offset, input.offset + input.limit),
    nextOffset:
      input.offset + input.limit < filtered.length
        ? input.offset + input.limit
        : null,
    snapshotGeneratedAt: snapshot.generatedAt,
    historyStartsAt: snapshot.changes[0]?.observedAt ?? null,
    sourceRuns: snapshot.sourceRuns,
    guidance:
      "Changes record source observations, not a complete history of Buffalo. Leaving a source inventory is not proof that an organizer cancelled an event.",
  });
}
