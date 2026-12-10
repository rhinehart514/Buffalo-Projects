import { z } from "zod";

// Who is going is counted, never named: nothing about a builder is public
// (12/8). Private reads and writes require their session or an API key they
// issued.

export const presenceInputSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  /** The night, as YYYY-MM-DD in Buffalo time. */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** owner/repo of a project from the person's Grid; null to bring none. */
  projectRepo: z
    .string()
    .regex(/^[\w.-]+\/[\w.-]+$/)
    .nullable()
    .default(null),
  /**
   * Retired: names are never shown. Still accepted so an older client that
   * sends it keeps working; it is ignored and stored as false.
   */
  visible: z.boolean().optional(),
});

export type PresenceInput = z.infer<typeof presenceInputSchema>;

export const presenceMarkSchema = z.object({
  uid: z.string(),
  eventId: z.string(),
  date: z.string(),
  eventName: z.string(),
  eventPath: z.string(),
  host: z.string(),
  venue: z.string().nullable(),
  projectRepo: z.string().nullable(),
  projectTitle: z.string().nullable(),
  projectUrl: z.string().nullable(),
  /** Retired opt-in to be named; older marks may hold true, which shows nothing. */
  visible: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PresenceMark = z.infer<typeof presenceMarkSchema>;

export const bringableProjectSchema = z.object({
  repo: z.string(),
  title: z.string(),
  url: z.string().nullable(),
});
export type BringableProject = z.infer<typeof bringableProjectSchema>;

export const publicPresenceSchema = z.object({
  name: z.string(),
  handle: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  project: z
    .object({ title: z.string(), url: z.string().nullable() })
    .nullable(),
});

export const eventPresenceSchema = z.object({
  eventId: z.string(),
  date: z.string(),
  going: z.number(),
  /** Always empty: kept so older clients still parse the count. */
  people: z.array(publicPresenceSchema),
});
export type EventPresence = z.infer<typeof eventPresenceSchema>;

export const presenceNightsSchema = z.object({
  upcoming: z.array(presenceMarkSchema),
  past: z.array(presenceMarkSchema),
});
export const presenceOwnerSchema = presenceNightsSchema.extend({
  projects: z.array(bringableProjectSchema),
});
export const removePresenceSchema = presenceInputSchema.pick({
  eventId: true,
  date: true,
});

export function presenceId(uid: string, eventId: string, date: string): string {
  return `${uid}~${eventId.replace(/[^\w-]+/g, "-")}~${date}`;
}

export function upcoming(
  marks: readonly PresenceMark[],
  today: string,
): PresenceMark[] {
  return marks
    .filter((mark) => mark.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function past(
  marks: readonly PresenceMark[],
  today: string,
): PresenceMark[] {
  return marks
    .filter((mark) => mark.date < today)
    .sort((a, b) => b.date.localeCompare(a.date));
}
