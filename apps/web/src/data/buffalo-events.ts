import { z } from "zod";

import artifact from "./buffalo-events.json";
import collectedArtifact from "./collected-events.json";

import { collectedEventsArtifactSchema } from "@/events/acquisition/contracts";

const sourceRecordSchema = z.object({
  id: z.string(),
  name: z.string(),
  eventFamily: z.string(),
  type: z.string(),
  status: z.string(),
  dateOrCadence: z.string(),
  host: z.string(),
  venue: z.string(),
  audience: z.string(),
  sourceUrl: z.string(),
  imagePath: z.string().nullable(),
  imageAlt: z.string().nullable(),
  imageSourceUrl: z.string().nullable(),
  startDate: z.string().nullable(),
  isRecurring: z.boolean(),
  sourceObservedAt: z.string().datetime().optional(),
  sourceSeriesId: z.string().optional(),
  collectorSourceUrl: z.string().url().optional(),
});

/** Source cadence remains verbatim; startDate is only a derived sort key. */
export type EventSourceRecord = z.infer<typeof sourceRecordSchema>;

const curated = z
  .object({
    generatedAt: z.string().datetime(),
    records: z.array(sourceRecordSchema),
  })
  .parse(artifact);
const collected = collectedEventsArtifactSchema.parse(collectedArtifact);
export const EVENTS_SOURCE_GENERATED_AT = curated.generatedAt;

/** One input to existing Event projections. No source is refreshed at query time. */
export const EVENT_SOURCE_RECORDS: EventSourceRecord[] = [
  ...curated.records,
  ...collected.observations.map((observation) => observation.record),
];
