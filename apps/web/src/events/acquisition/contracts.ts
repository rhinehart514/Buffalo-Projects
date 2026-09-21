import { z } from "zod";

import {
  calendarDaySchema,
  publicUrlSchema,
  recordIdSchema,
} from "@/building/contracts";

export const collectedEventSchema = z
  .object({
    id: recordIdSchema,
    name: z.string().trim().min(1).max(300),
    eventFamily: z.string().max(300),
    type: z.string().max(100),
    status: z.string().max(100),
    dateOrCadence: z.string().max(3000),
    host: z.string().trim().min(1).max(300),
    venue: z.string().max(500),
    audience: z.string().max(500),
    sourceUrl: publicUrlSchema,
    imagePath: z.null(),
    imageAlt: z.null(),
    imageSourceUrl: z.null(),
    startDate: calendarDaySchema,
    isRecurring: z.boolean(),
    sourceObservedAt: z.string().datetime(),
    sourceSeriesId: z.string().max(300),
    collectorSourceUrl: publicUrlSchema,
  })
  .strict();
export type CollectedEvent = z.infer<typeof collectedEventSchema>;

export const eventCollectorConfigSchema = z
  .object({
    id: recordIdSchema,
    organization: z.string().trim().min(1).max(300),
    url: publicUrlSchema,
    format: z.enum(["json-ld", "buffalo-events-v1"]),
    enabled: z.boolean(),
    allowEmptyComplete: z.boolean().default(false),
    approvedMetadataUse: z.literal(true),
  })
  .strict();
export type EventCollectorConfig = z.infer<typeof eventCollectorConfigSchema>;

export const observationSchema = z
  .object({
    sourceId: recordIdSchema,
    externalId: z.string().min(1).max(2048),
    firstSeenAt: z.string().datetime(),
    lastSeenAt: z.string().datetime(),
    record: collectedEventSchema,
  })
  .strict();
export type EventObservation = z.infer<typeof observationSchema>;
export const eventChangeSchema = z
  .object({
    id: recordIdSchema,
    sourceId: recordIdSchema,
    eventId: recordIdSchema,
    kind: z.enum(["appeared", "updated", "cancelled", "left-source"]),
    observedAt: z.string().datetime(),
    before: collectedEventSchema.nullable(),
    after: collectedEventSchema.nullable(),
  })
  .strict();
export type EventChange = z.infer<typeof eventChangeSchema>;
export const acquisitionRunSchema = z
  .object({
    sourceId: recordIdSchema,
    organization: z.string(),
    attemptedAt: z.string().datetime(),
    lastSuccessfulAt: z.string().datetime().nullable(),
    status: z.enum(["healthy", "partial", "retained", "failed"]),
    observed: z.number().int().min(0),
    retained: z.number().int().min(0),
    complete: z.boolean(),
    errors: z.array(z.string().max(500)).max(100),
  })
  .strict();
export const collectedEventsArtifactSchema = z
  .object({
    schemaVersion: z.literal(1),
    generatedAt: z.string().datetime().nullable(),
    observations: z.array(observationSchema).max(20_000),
    sourceRuns: z.array(acquisitionRunSchema).max(500),
    changes: z.array(eventChangeSchema).max(50_000),
  })
  .strict();
export type CollectedEventsArtifact = z.infer<
  typeof collectedEventsArtifactSchema
>;
export interface EventCollectionResult {
  readonly config: EventCollectorConfig;
  readonly observedAt: string;
  readonly complete: boolean;
  readonly events: readonly { externalId: string; record: CollectedEvent }[];
  readonly errors: readonly string[];
}
