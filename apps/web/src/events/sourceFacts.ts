import { z } from "zod";

export const PageEventFactsSchema = z.object({
  name: z.string().nullable(),
  url: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  status: z.enum([
    "scheduled",
    "cancelled",
    "postponed",
    "moved-online",
    "other",
  ]),
  attendance: z.enum(["online", "offline", "mixed"]).nullable(),
  place: z.string().nullable(),
});
export type PageEventFacts = z.infer<typeof PageEventFactsSchema>;
