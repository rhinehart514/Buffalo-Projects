// What the record's routes send to a screen. Client-safe: zod and the shared
// record contracts only, so screens decode every response instead of trusting it.

import { agentKeySchema } from "@buffalo/schema";
import { z } from "zod";

/** One recorded day of a project. */
export const trendDaySchema = z.object({
  day: z.string(),
  stage: z.number(),
  open: z.number(),
  serious: z.number(),
  opened: z.number(),
  closed: z.number(),
  pass: z.number(),
  checks: z.number(),
  activity: z.number(),
});
export const trendSchema = z.array(trendDaySchema).catch([]);

/** Who a uid is, for a face and a name beside what they did. */
export const personSchema = z.object({
  name: z.string(),
  initials: z.string(),
  photo: z.string().nullable(),
});
export const peopleSchema = z.record(z.string(), personSchema);
export type People = z.infer<typeof peopleSchema>;

export const agentKeysResponseSchema = z.object({
  keys: z.array(agentKeySchema.omit({ secretHash: true })),
});
export const mintedKeySchema = z.object({
  key: agentKeySchema.omit({ secretHash: true }),
  token: z.string(),
});

/**
 * A check's name for people: "smoke" reads "Smoke", "seo-audit" reads "SEO
 * audit". A word of three letters or fewer is taken for an acronym.
 */
export function checkName(name: string): string {
  return name
    .split(/[-_\s]+/u)
    .filter(Boolean)
    .map((word, index) =>
      word.length <= 3
        ? word.toUpperCase()
        : index === 0
          ? `${word.charAt(0).toUpperCase()}${word.slice(1)}`
          : word,
    )
    .join(" ");
}
