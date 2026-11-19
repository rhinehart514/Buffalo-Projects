import { z } from "zod";

import {
  OrganizationIdentitySchema,
  PlaceIdentitySchema,
  SourceIdentitySchema,
} from "@/publicData/identity";
import { SourceLedgerRunSchema } from "@/publicData/sourceLedger";

/** Shared by reader normalization in description.ts and record validation. */
export const MAX_DESCRIPTION_LENGTH = 600;

const isoDate = z.iso.date({ error: "Use a real date (YYYY-MM-DD)" });
const httpsUrl = z.url({
  protocol: /^https$/,
  error: "Use a full https:// link",
});

/**
 * Builder categories remain a subset of public-event relevance so broad
 * calendars can publish other event types without treating them as builder fits.
 */
export const BUILDER_RELEVANCE_CATEGORIES = [
  "startups",
  "small-business",
  "technology",
  "making",
  "careers",
] as const;

export const RELEVANCE_CATEGORIES = [
  ...BUILDER_RELEVANCE_CATEGORIES,
  "music",
  "arts-culture",
  "family",
  "festivals",
  "food-drink",
  "sports-outdoors",
  "community",
  "talks-learning",
] as const;

export type RelevanceCategory = (typeof RELEVANCE_CATEGORIES)[number];

export const RELEVANCE_CATEGORY_LABELS: Record<RelevanceCategory, string> = {
  startups: "Founders and startups",
  "small-business": "Small business",
  technology: "Technology",
  making: "Making and fabrication",
  careers: "Careers and skills",
  music: "Music and concerts",
  "arts-culture": "Arts, theater, and museums",
  family: "Family and kids",
  festivals: "Festivals and fairs",
  "food-drink": "Food and drink",
  "sports-outdoors": "Sports and outdoors",
  community: "Community and civic life",
  "talks-learning": "Talks, classes, and learning",
};

/**
 * What an Organization itself said about an event (ADR 0006): that its own
 * team posted it, or corrected the place or added a note to one a source
 * listed. Read from Organizations at read time; never stored in a source feed.
 */
export const EventOrganizationRecordSchema = z.strictObject({
  organizationId: z.string().min(1),
  organizationName: z.string().min(1),
  /** The Organization's own team posted this event; no source listed it. */
  posted: z.boolean(),
  /** When the Organization last said it. */
  statedAt: z.string(),
  /** Where the Organization says it is, in its words. */
  location: z.string().nullable(),
  /** A line the Organization put beside the event. */
  note: z.string().nullable(),
  /** The Organization closed the event; set only on a closed record. */
  closedAt: z.string().nullable(),
  /** A source also lists this event; its link, kept as a fallback. */
  alsoListedAt: z.string().nullable(),
  /**
   * A native event: people take a spot in its lineup on its Buffalo Projects
   * page, each spot about this many minutes.
   */
  lineup: z
    .strictObject({
      slotMinutes: z.number().int().min(1).max(30),
      /** When the first spot starts, with its offset. */
      startsAt: z.string(),
      endsAt: z.string().nullable(),
    })
    .optional(),
});

export const EventRelevanceSchema = z.strictObject({
  category: z.enum(RELEVANCE_CATEGORIES),
  /** Jev's probability that the event is public; it passed RELEVANCE_GATE. */
  probability: z.number().min(0).max(1),
  /**
   * A sentence of the event's own listing that Jev picked as the reason;
   * null when Jev picked none or was unavailable.
   */
  quote: z.string().min(1).nullable(),
});

/** Jev's expected score on the builder-fit rubric: 0 not useful, 3 core. */
export const BuilderFitSchema = z.number().min(0).max(3);

export type EventRelevance = z.infer<typeof EventRelevanceSchema>;

/**
 * The one contract every event reader must satisfy: curated CSV rows, calendar
 * feeds, AI extraction, and the admin event form all produce records of this
 * shape. Titles and descriptions are the admin form's labels and help text.
 */
export const EventSourceRecordSchema = z
  .strictObject({
    id: z
      .string()
      .regex(/^[a-z0-9][a-z0-9-]*$/, {
        error: "Use lowercase letters, numbers, and dashes",
      })
      .meta({
        title: "Event id",
        description:
          "Becomes the public /events/<id> address. Lowercase with dashes, e.g. pitch-night-2026-10-14.",
      }),
    name: z
      .string()
      .min(1, { error: "Enter the event name" })
      .meta({ title: "Event name" }),
    eventFamily: z
      .string()
      .min(1, { error: "Enter the series or organizer family" })
      .meta({
        title: "Event family",
        description: "The series this belongs to, or the host's name.",
      }),
    type: z.string().meta({
      title: "Type",
      description: 'For example "founder meetup" or "workshop".',
    }),
    status: z.string().meta({
      title: "Status",
      description: 'Usually "upcoming". "Past" or "inactive" hides it.',
    }),
    dateOrCadence: z.string().meta({
      title: "Date or cadence",
      description:
        'The source\'s own date or cadence wording, never a derived date, e.g. "2026-10-14 6:00 PM to 8:00 PM" or "first Tuesday monthly".',
    }),
    host: z
      .string()
      .min(1, { error: "Enter who hosts the event" })
      .meta({ title: "Host" }),
    venue: z.string().meta({ title: "Venue or channel" }),
    audience: z.string().meta({ title: "Audience" }),
    sourceUrl: httpsUrl.meta({
      title: "Source link",
      description:
        "The organizer's public page people use to register or learn more; the organizer remains authoritative.",
    }),
    imagePath: z
      .string()
      .startsWith("/events/")
      .nullable()
      .meta({ title: "Image path" }),
    imageAlt: z.string().min(1).nullable().meta({ title: "Image alt text" }),
    imageSourceUrl: httpsUrl.nullable().meta({ title: "Image source link" }),
    sourceImageUrl: httpsUrl.optional().meta({
      title: "Source-published image URL",
      description:
        "An external image published in the official event data; independent of locally curated imagePath.",
    }),
    ticketUrl: httpsUrl.optional().meta({
      title: "Ticket link",
      description:
        "The official source's published offer URL. Reading a venue never authorizes fetching its ticket vendor.",
    }),
    startDate: isoDate.nullable().meta({
      title: "Start date",
      description: "Sort key. Leave empty for recurring or undated entries.",
    }),
    isRecurring: z.boolean().meta({ title: "Recurring" }),
    feedId: z.string().min(1).nullable().meta({
      title: "Feed id",
      description: "Feed that produced the record; null for hand-curated rows.",
    }),
    relevance: EventRelevanceSchema.optional().meta({
      title: "Relevance",
      description:
        "Set only for events from broad calendars that passed classification.",
    }),
    sourceCheckedAt: z.iso.datetime().optional().meta({
      title: "Source checked at",
      description:
        "The last time a refresh successfully read this event's source: its organizer's feed, or for a hand-curated row its cited page. A failed read never sets it; a row kept after a failed read keeps its last successful time. Empty when no successful read has been recorded.",
    }),
    admission: z.enum(["free", "paid"]).optional().meta({
      title: "Admission",
      description:
        'Set only when the source itself states the cost: "free" for a stated free or $0 event, "paid" for a stated price. Empty when the source is silent.',
    }),
    description: z
      .string()
      .min(1)
      .max(MAX_DESCRIPTION_LENGTH)
      .nullable()
      .optional()
      .meta({
        title: "Description",
        description:
          "The event's own description from its source, as plain text, at most 600 characters. Null when the source states none.",
      }),
    builderFit: BuilderFitSchema.optional().meta({
      title: "Builder fit",
      description:
        "How useful the event is to Buffalo builders, 0 to 3, scored by Jev; used to rank, never shown as a fact.",
    }),
    organizationRecord: EventOrganizationRecordSchema.optional().meta({
      title: "Organization record",
      description:
        "What the hosting Organization itself said on Buffalo Projects: that it posted the event, or a corrected place or a note. Never written by a feed.",
    }),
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

/**
 * A source record after identity resolution: the shape Buffalo publishes.
 * Ingestion is strict (EventSourceRecordSchema rejects unknown keys), but the
 * published contract stays open so adding a field never breaks a consumer's
 * validator, and agent responses can add fields on top of it.
 */
export const PublishedEventSchema = EventSourceRecordSchema.safeExtend({
  checkedAt: z.iso
    .datetime()
    .describe("When Buffalo Projects last read the source."),
  occurrenceDates: z
    .array(isoDate)
    .describe("Every occurrence start date in dateOrCadence, ascending."),
  rangeEndDate: isoDate
    .nullable()
    .describe("Last date of a continuous multi-day event, if any."),
  seriesId: z.string().min(1),
  source: SourceIdentitySchema,
  organization: OrganizationIdentitySchema,
  place: PlaceIdentitySchema.nullable().describe(
    "Null when online or unknown.",
  ),
})
  .strip()
  .meta({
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
