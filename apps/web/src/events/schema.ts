import { z } from "zod";

import {
  OrganizationIdentitySchema,
  PlaceIdentitySchema,
  SourceIdentitySchema,
} from "@/publicData/identity";
import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";

const isoDate = z.iso.date();

/**
 * The one contract every event reader must satisfy: curated CSV rows, calendar
 * feeds, and AI extraction all produce records of this shape.
 */
export const EventSourceRecordSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    name: z.string().min(1),
    eventFamily: z.string().min(1),
    type: z.string(),
    status: z.string(),
    dateOrCadence: z
      .string()
      .describe(
        "The source's own date or cadence wording; never a derived date.",
      ),
    host: z.string().min(1),
    venue: z.string(),
    audience: z.string(),
    sourceUrl: z
      .url({ protocol: /^https$/ })
      .describe("The organizer's page; the organizer remains authoritative."),
    imagePath: z.string().startsWith("/events/").nullable(),
    imageAlt: z.string().min(1).nullable(),
    imageSourceUrl: z.url({ protocol: /^https$/ }).nullable(),
    startDate: isoDate.nullable().describe("Derived sort key only."),
    isRecurring: z.boolean(),
    feedId: z
      .string()
      .min(1)
      .nullable()
      .describe("Feed that produced the record; null for hand-curated rows."),
  })
  .refine(
    (record) =>
      (record.imagePath === null) === (record.imageAlt === null) &&
      (record.imagePath === null || record.imageSourceUrl !== null),
    { message: "an image needs imagePath, imageAlt, and imageSourceUrl" },
  );

export type EventSourceRecord = z.infer<typeof EventSourceRecordSchema>;

export const EventsArtifactSchema = z.object({
  generatedAt: z.iso.datetime(),
  records: z.array(EventSourceRecordSchema),
});

export type EventsArtifact = z.infer<typeof EventsArtifactSchema>;

/** A source record after identity resolution: the shape Buffalo publishes. */
export const PublishedEventSchema = EventSourceRecordSchema.safeExtend({
  checkedAt: z.iso
    .datetime()
    .describe("When Buffalo Projects last read the source."),
  occurrenceDates: z
    .array(isoDate)
    .describe("Every date named in dateOrCadence, ascending."),
  seriesId: z.string().min(1),
  source: SourceIdentitySchema,
  organization: OrganizationIdentitySchema,
  place: PlaceIdentitySchema.nullable().describe(
    "Null when online or unknown.",
  ),
}).meta({
  title: "Buffalo Projects published event",
  description:
    "An independently organized Buffalo or Western New York event as Buffalo Projects publishes it. The credited organizer remains authoritative; missing facts stay empty instead of being guessed.",
});

export type PublishedEvent = z.infer<typeof PublishedEventSchema>;

export const EventsSnapshotCoverageSchema = z.object({
  inputRecordCount: z.number().int().min(0),
  publishedEventCount: z.number().int().min(0),
  quarantinedRecordCount: z.number().int().min(0),
  inactiveRecordCount: z.number().int().min(0),
  sourceCount: z.number().int().min(0),
  healthySourceCount: z.number().int().min(0),
  partialSourceCount: z.number().int().min(0),
  failedSourceCount: z.number().int().min(0),
  organizationCount: z.number().int().min(0),
  placeCount: z.number().int().min(0),
});

export type EventsSnapshotCoverage = z.infer<
  typeof EventsSnapshotCoverageSchema
>;

export const PublishedEventsSnapshotSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.iso.datetime(),
  events: z.array(PublishedEventSchema),
  coverage: EventsSnapshotCoverageSchema,
  sourceRuns: z.array(SourceLedgerRunSchema),
});

export type PublishedEventsSnapshot = z.infer<
  typeof PublishedEventsSnapshotSchema
>;
