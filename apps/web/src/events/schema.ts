import { z } from "zod";

const isoDate = z.iso.date();

/** Why a broad-calendar event belongs in a directory for Buffalo builders. */
export const RELEVANCE_CATEGORIES = [
  "startups",
  "small-business",
  "technology",
  "making",
  "careers",
] as const;

export const RELEVANCE_CATEGORY_LABELS: Record<
  (typeof RELEVANCE_CATEGORIES)[number],
  string
> = {
  startups: "Founders and startups",
  "small-business": "Small business",
  technology: "Technology",
  making: "Making and fabrication",
  careers: "Careers and skills",
};

export const EventRelevanceSchema = z.object({
  category: z.enum(RELEVANCE_CATEGORIES),
  /** Text from the event's own listing, checked by code before publishing. */
  quote: z.string().min(1),
});

export type EventRelevance = z.infer<typeof EventRelevanceSchema>;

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
    /** Original source cadence text; never replace it with a derived date. */
    dateOrCadence: z.string(),
    host: z.string().min(1),
    venue: z.string(),
    audience: z.string(),
    sourceUrl: z.url({ protocol: /^https$/ }),
    imagePath: z.string().startsWith("/events/").nullable(),
    imageAlt: z.string().min(1).nullable(),
    imageSourceUrl: z.url({ protocol: /^https$/ }).nullable(),
    /** Derived sort key only. */
    startDate: isoDate.nullable(),
    isRecurring: z.boolean(),
    /** Feed that produced the record; null for hand-curated rows. */
    feedId: z.string().min(1).nullable(),
    /** Set only for events from broad calendars that passed classification. */
    relevance: EventRelevanceSchema.optional(),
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
