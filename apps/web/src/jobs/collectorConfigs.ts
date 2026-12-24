import { z } from "zod";

import {
  JOB_COLLECTORS,
  type JobAdapter,
  type RuntimeCollectorConfig,
} from "./collectorAdapters";
import { SectorSchema, SourceTierSchema } from "./schema";
import definitions from "./sourceDefinitions.json";
import { isAutomaticJobSource } from "./sourceRegistry";

/** A definition's `collector` block, checked against the adapter it names. */
const AdapterNameSchema = z.object({
  adapter: z
    .string()
    .refine((name): name is JobAdapter => Object.hasOwn(JOB_COLLECTORS, name), {
      error: "Unknown job collector adapter",
    }),
});

const SourceSchema = z.strictObject({
  sourceId: z.string(),
  organization: z.string(),
  sourceUrl: z.string(),
  sourceTier: SourceTierSchema,
  sector: SectorSchema,
  geography: z.string(),
  platform: z.string(),
  verifiedAt: z.string().optional(),
});

/** Every reviewed, unpaused source an adapter can read. */
export const JOB_COLLECTOR_CONFIGS: readonly (RuntimeCollectorConfig &
  z.infer<typeof SourceSchema>)[] = definitions.flatMap(
  ({ source: rawSource, collector: rawCollector, paused }) => {
    if (paused || !rawCollector) {
      return [];
    }
    const source = SourceSchema.parse(rawSource);
    const collector =
      JOB_COLLECTORS[
        AdapterNameSchema.parse(rawCollector).adapter
      ].schema.parse(rawCollector);
    return [
      {
        ...source,
        canonicalSourceId: source.sourceId,
        ...collector,
        source,
      },
    ];
  },
);

export const AUTOMATED_COLLECTOR_CONFIGS = JOB_COLLECTOR_CONFIGS.filter(
  (config) => isAutomaticJobSource(config.sourceId),
);
