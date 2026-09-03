import { z } from "zod";

import { findPublicJob } from "@/jobs/publicIndex";
import type { PublishedJob } from "@/jobs/publishedSnapshot";

const findOpeningInputSchema = z.object({ slug: z.string() });

/**
 * Input accepted by the public Jobs read capability.
 * @public Referenced by the Jobs module manifest as a contract type.
 */
export type FindOpeningInput = z.infer<typeof findOpeningInputSchema>;

/** Result deliberately preserves the published record; no facts are inferred. */
export type FindOpeningResult =
  | { readonly found: true; readonly opening: PublishedJob }
  | { readonly found: false; readonly opening: null };

/**
 * Resolve a public opening through the existing publication index.
 *
 * This is intentionally a read-only implementation. It delegates active
 * publication and slug identity to the Jobs module's existing canonical
 * helpers, so the capability cannot bypass source, freshness, or regional
 * publication gates.
 */
export function findPublishedOpening(input: unknown): FindOpeningResult {
  const parsed = findOpeningInputSchema.safeParse(input);
  if (!parsed.success) {
    return { found: false, opening: null };
  }
  const slug = parsed.data.slug.trim();
  if (!slug) {
    return { found: false, opening: null };
  }
  const opening = findPublicJob(slug);
  return opening ? { found: true, opening } : { found: false, opening: null };
}
