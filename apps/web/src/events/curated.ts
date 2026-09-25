import { parse } from "csv-parse/sync";
import { z } from "zod";

import { EventSourceRecordSchema, type EventSourceRecord } from "./schema";

/**
 * Columns read from gtm/local-events-directory.csv. Internal-only columns
 * (evidence_count, directory_value, directory_role, next_harvest) are not read
 * and never reach the page.
 */
const CuratedRowSchema = z.object({
  id: z.string(),
  event_name: z.string(),
  event_family: z.string(),
  type: z.string(),
  status: z.string(),
  date_or_cadence: z.string(),
  host: z.string(),
  venue_or_channel: z.string(),
  audience: z.string(),
  source_url: z.string(),
  // Rows without an image omit the trailing image columns entirely.
  image_path: z.string().default(""),
  image_alt: z.string().default(""),
  image_source_url: z.string().default(""),
});

function startDate(dateOrCadence: string): string | null {
  return /\d{4}-\d{2}-\d{2}/.exec(dateOrCadence)?.[0] ?? null;
}

function isRecurring(status: string, dateOrCadence: string): boolean {
  if (/\b(past|stale|inactive|closed|archive)\b/i.test(status)) {
    return false;
  }
  // An active directory, organization, or feed is not automatically an event.
  // Require public cadence evidence and reject unresolved placeholders.
  if (/\btbd\b/i.test(dateOrCadence)) {
    return false;
  }
  return /\b(recurring|weekly|monthly|rolling|annual|quarterly|bi-weekly|every other|each semester|semesters?|tuesdays?|wednesdays?|regular meetings|ongoing)\b/i.test(
    `${status} ${dateOrCadence}`,
  );
}

/** Parses the hand-curated directory; throws on the first invalid row. */
export function parseCuratedEvents(
  csv: string,
  imageExists: (publicPath: string) => boolean,
): EventSourceRecord[] {
  const rows = z.array(CuratedRowSchema).parse(
    parse(csv, {
      columns: true,
      relax_column_count_less: true,
      skip_empty_lines: true,
      trim: true,
    }),
  );
  const ids = new Set<string>();
  return rows.map((row) => {
    if (ids.has(row.id)) {
      throw new Error(`Duplicate curated event id: ${row.id}`);
    }
    ids.add(row.id);
    const imagePath = row.image_path || null;
    if (imagePath && !imageExists(imagePath)) {
      throw new Error(
        `Row ${row.id} references a missing local event image: ${imagePath}`,
      );
    }
    const result = EventSourceRecordSchema.safeParse({
      id: row.id,
      name: row.event_name,
      eventFamily: row.event_family || row.event_name,
      type: row.type,
      status: row.status,
      dateOrCadence: row.date_or_cadence,
      host: row.host,
      venue: row.venue_or_channel,
      audience: row.audience,
      sourceUrl: row.source_url,
      imagePath,
      imageAlt: row.image_alt || null,
      imageSourceUrl: row.image_source_url || null,
      startDate: startDate(row.date_or_cadence),
      isRecurring: isRecurring(row.status, row.date_or_cadence),
      feedId: null,
    });
    if (!result.success) {
      throw new Error(`Row ${row.id}: ${z.prettifyError(result.error)}`);
    }
    return result.data;
  });
}
