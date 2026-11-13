import { z } from "zod";

import { wantKindSchema } from "@/wants/contracts";

/**
 * An event coming up that a project could be brought to. Client-safe: the
 * wire shape of `/api/builder/calls`. Everything in it is what the event's
 * own source says.
 */
export const callEventSchema = z.object({
  id: z.string(),
  name: z.string(),
  host: z.string(),
  /** The next day it happens, as YYYY-MM-DD. */
  date: z.string(),
  href: z.string(),
  /** Its picture on our own site, when the calendar has one. */
  image: z.string().nullable(),
  /** Where it happens, as the calendar says it. */
  place: z.string().nullable().optional(),
  /** The want it serves, when its own words say so. */
  serves: wantKindSchema.nullable().optional(),
});
export type CallEvent = z.infer<typeof callEventSchema>;
