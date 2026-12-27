import { z } from "zod";

import { openingKeySchema, PRODUCTS } from "@/openings/contracts";

/**
 * What /sell asks with. Nothing here is kept: the answers live on the
 * person's own device and come along with each ask. Client-safe.
 */
export const heldAnswerSchema = z.object({
  key: openingKeySchema,
  title: z.string().max(200),
  organization: z.string().max(200),
  askedOn: z.iso.date(),
  said: z.enum(["yes", "no"]).nullable(),
  answeredOn: z.iso.date().nullable(),
  /** Only on the device: it is never sent. */
  note: z.string().max(280).nullable().default(null),
});
export type HeldAnswer = z.infer<typeof heldAnswerSchema>;

export const firstSaleRequestSchema = z
  .object({
    product: z.enum(PRODUCTS),
    by: z.iso.date().nullable().default(null),
    answers: z
      .array(heldAnswerSchema.omit({ note: true }))
      .max(100)
      .default([]),
  })
  .strict();
export type FirstSaleRequest = z.input<typeof firstSaleRequestSchema>;
