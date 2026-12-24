import { z } from "zod";

import { ALERT_LAYERS } from "./contracts";

export const EMAIL_FREQUENCIES = ["daily", "weekly"] as const;
export type EmailFrequency = (typeof EMAIL_FREQUENCIES)[number];

// eslint-disable-next-line no-control-regex -- control characters are the point
const LINK_LIKE = /https?:|www\.|@|\.[a-z]{2,}\/|[\u0000-\u001f\u007f]/iu;

/**
 * A search someone wants emailed, typed where they found it. The words are
 * quoted back in email, so they cannot carry links, addresses or line breaks.
 */
export const alertDoorPayloadSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .refine((query) => !LINK_LIKE.test(query)),
  layers: z
    .array(z.enum(ALERT_LAYERS))
    .min(1)
    .max(ALERT_LAYERS.length)
    .transform((layers) => [...new Set(layers)]),
  frequency: z.enum(EMAIL_FREQUENCIES).default("weekly"),
});
