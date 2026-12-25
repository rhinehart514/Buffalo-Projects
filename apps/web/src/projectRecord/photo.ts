import { z } from "zod";

/*
 * A dated photo on a project: what its people say they made, with the day.
 * Shared by the store, its routes and the browser. It is never evidence, so
 * nothing here reaches Stage, a chart or a public read.
 */

/**
 * The most bytes one picture may be. The proxy in front of the API keeps the
 * first 10 MB of a request body, so this leaves room for the form around it.
 */
export const PHOTO_MAX_BYTES = 9_000_000;
/** The most photos a project holds. */
export const PHOTOS_MAX = 200;
export const PHOTO_WORDS_MAX = 140;
/** What a file input offers; the server decides by the file's bytes. */
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

/** Files are kept at record-photos/{person}/{project}/{photo}.webp. */
export const PHOTO_FOLDER = "record-photos";

const EARLIEST_DAY = "1900-01-01";

/** The day in the picture, no later than `today`. */
export const photoDaySchema = (today: string) =>
  z.iso
    .date("Pick the day")
    .refine((day) => day <= today, "The day can’t be after today")
    .refine((day) => day >= EARLIEST_DAY, "Pick a later day");

/** One line, or null when nothing was typed. */
export const photoWordsSchema = z
  .string()
  .transform((words) => words.replace(/\s+/gu, " ").trim())
  .pipe(z.string().max(PHOTO_WORDS_MAX, "Use fewer words"))
  .transform((words) => words || null);

export interface ProjectPhoto {
  readonly id: string;
  /** YYYY-MM-DD, as its person gave it. */
  readonly day: string;
  readonly words: string | null;
  /** Whose photo it is: an account id, named in `people`. */
  readonly addedBy: string;
  readonly addedAt: string;
}
