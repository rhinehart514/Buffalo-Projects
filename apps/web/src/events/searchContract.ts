import { z } from "zod";

/** Hard event filters are source policy; model judgments cannot replace them. */
export const EventSearchCriteriaSchema = z
  .object({
    topic: z.enum(["all", "tech", "startup", "networking"]),
    from: z.iso.date(),
    to: z.iso.date(),
    admission: z.enum(["free", "paid"]).nullable().optional(),
    format: z.enum(["online", "in-person"]).nullable().optional(),
    purpose: z
      .enum(["meet-founders", "meet-investors", "meet-developers", "learn"])
      .optional(),
    reference: z
      .object({
        id: z.uuid(),
        sourceId: z.literal("wny-pulse"),
        title: z.string().min(1).max(250),
        organizer: z.string().max(150).nullable(),
        description: z.string().max(600).nullable(),
        tags: z.array(z.string().max(80)).max(10),
      })
      .strict()
      .optional(),
    distinct: z.boolean().optional(),
    /** Only Buffalo Projects' own build nights. */
    ours: z.boolean().optional(),
    limit: z.number().int().min(1).max(10).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.to >= value.from &&
      Date.parse(value.to) - Date.parse(value.from) <= 27 * 86400000,
    { message: "Choose a date window of at most 28 days." },
  );
export type EventSearchCriteria = z.infer<typeof EventSearchCriteriaSchema>;
