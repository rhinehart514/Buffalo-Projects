import { z } from "zod";

const isoDate = z.iso.date({ error: "Use a real date (YYYY-MM-DD)" });
const httpsUrl = z.url({
  protocol: /^https$/,
  error: "Use a full https:// link",
});

/**
 * The one contract every event reader must satisfy: curated CSV rows, calendar
 * feeds, AI extraction, and the admin event form all produce records of this
 * shape. Titles and descriptions are the admin form's labels and help text.
 */
export const EventSourceRecordSchema = z
  .object({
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
    /** Original source cadence text; never replace it with a derived date. */
    dateOrCadence: z.string().meta({
      title: "Date or cadence",
      description:
        'As the source states it, e.g. "2026-10-14 6:00 PM to 8:00 PM" or "first Tuesday monthly".',
    }),
    host: z
      .string()
      .min(1, { error: "Enter who hosts the event" })
      .meta({ title: "Host" }),
    venue: z.string().meta({ title: "Venue or channel" }),
    audience: z.string().meta({ title: "Audience" }),
    sourceUrl: httpsUrl.meta({
      title: "Source link",
      description: "The public page people use to register or learn more.",
    }),
    imagePath: z
      .string()
      .startsWith("/events/")
      .nullable()
      .meta({ title: "Image path" }),
    imageAlt: z.string().min(1).nullable().meta({ title: "Image alt text" }),
    imageSourceUrl: httpsUrl.nullable().meta({ title: "Image source link" }),
    /** Derived sort key only. */
    startDate: isoDate.nullable().meta({
      title: "Start date",
      description: "Sort key. Leave empty for recurring or undated entries.",
    }),
    isRecurring: z.boolean().meta({ title: "Recurring" }),
    /** Feed that produced the record; null for hand-curated rows. */
    feedId: z.string().min(1).nullable().meta({ title: "Feed id" }),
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
