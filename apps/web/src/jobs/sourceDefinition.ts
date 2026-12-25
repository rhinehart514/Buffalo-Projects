/** The shape of one entry in `sourceDefinitions.json`, before its adapter reads it. */
import { z } from "zod";

export const SourceDefinitionSchema = z.looseObject({
  source: z.looseObject({
    sourceId: z.string().min(1),
    // A few paused entries name only their id.
    organization: z.string().default(""),
    sourceUrl: z.string().default(""),
  }),
  collector: z.looseObject({ adapter: z.string() }).optional(),
  policy: z.looseObject({}),
  paused: z
    .looseObject({ pausedOn: z.string(), reason: z.string() })
    .optional(),
});

export type SourceDefinition = z.output<typeof SourceDefinitionSchema>;
