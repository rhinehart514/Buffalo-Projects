import { z } from "zod";

// A job, an event or a funding program named by the address of its page here,
// and what its source said. What a project adds and what a person saves both
// read it. Safe in the browser and on the server.

/** The page of something that can be added: one listing, never a list of them. */
export const addedPathSchema = z
  .string()
  .max(300)
  .regex(/^(?:\/(?:jobs|events|funding)\/[a-z0-9][a-z0-9-]*|\/tuesdays)$/u);

export const aroundItemSchema = z.object({
  path: addedPathSchema,
  kind: z.enum(["job", "event", "funding"]),
  title: z.string(),
  organization: z.string(),
  /** The day it happens or closes, YYYY-MM-DD; null when the source gives none. */
  date: z.iso.date().nullable(),
  /** The day a program not taking applications yet says it opens, YYYY-MM-DD. */
  opensAt: z.iso.date().nullable().optional(),
  /** The amount or pay its source states; null when it states none. */
  detail: z.string().nullable(),
});
export type AroundItem = z.infer<typeof aroundItemSchema> & {
  /** The organization's own logo, when we hold one. */
  readonly mark?: string | null | undefined;
};

/**
 * The day a listing stands under: the day a program not taking applications
 * yet says it opens, else the day it happens or closes. Null when its source
 * gives neither.
 */
export const aheadDay = (
  item: Pick<AroundItem, "date" | "opensAt">,
): string | null => item.opensAt ?? item.date;
