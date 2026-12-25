import { z } from "zod";

import { OpportunityKindSchema } from "../schema";

import type { CollectorResult, CollectorSourceOptions } from "./types";

import type { CollectorFetchOptions } from "@/lib/http/collectionTypes";

export const strings = z.array(z.string()).readonly();
export const count = z.number().int().positive();

/** What one adapter reads: its own fields, plus the source they belong to. */
export type CollectorConfig<S extends z.ZodRawShape> = CollectorSourceOptions &
  z.output<z.ZodObject<S>>;

interface CollectorDescription<N extends string, S extends z.ZodRawShape> {
  name: N;
  /** The adapter's fields in a source definition's `collector` block. */
  config: S;
  collect: (
    config: CollectorConfig<S>,
    options: CollectorFetchOptions,
  ) => Promise<CollectorResult>;
  /**
   * Sources sharing a lane are served by one rate-limited service and are
   * read one after another; every other source gets a lane of its own.
   */
  lane?: string;
  /**
   * The listings worth a detail read, by their stated location. A source
   * whose whole inventory is local reads every listing.
   */
  listingScope?: (locationsText: string | null) => boolean;
  /**
   * The system republishes employers' postings, so its listings are what it
   * reported and not a read of the employer's own page.
   */
  syndicated?: boolean;
}

/**
 * Everything the refresh needs to know about one hiring system, kept next to
 * the code that reads it. An unknown adapter or key fails at load, not
 * mid-refresh.
 */
export function defineCollector<
  const N extends string,
  S extends z.ZodRawShape,
>(description: CollectorDescription<N, S>) {
  return {
    ...description,
    schema: z.strictObject({
      adapter: z.literal(description.name),
      opportunityKind: OpportunityKindSchema.optional(),
      organizationAliases: strings.optional(),
      ...description.config,
    }),
  };
}
