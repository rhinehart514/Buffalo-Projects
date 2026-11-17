import { z } from "zod";

/**
 * A Socrata text field. The API omits blank fields and sends text as
 * strings; anything else in a field (a geocoded point) is not a field this
 * module reads, so it is dropped rather than coerced.
 */
export const socrataText = z.string().optional().catch(undefined);

/** A field's text with whitespace collapsed, or null when blank or absent. */
export function cleanText(value: string | undefined): string | null {
  const trimmed = value?.replace(/\s+/gu, " ").trim();
  return trimmed ? trimmed : null;
}

/**
 * The calendar day a Socrata floating timestamp names. New York's datasets
 * write local time with no zone ("2026-10-30T14:12:00.000"), so the date part
 * is the day; it is never shifted through UTC.
 */
export function sourceDay(value: string | null): string | null {
  const match = value ? /^(\d{4}-\d{2}-\d{2})(?:T|$)/u.exec(value) : null;
  return match?.[1] ?? null;
}
