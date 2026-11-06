import { z } from "zod";

import { embedConfigurationSchema, embedThemeSchema } from "./contracts";
import { normalizeExactHttpsOrigin } from "./origins";

const exactOriginSchema = z
  .string()
  .trim()
  .refine(
    (value) => normalizeExactHttpsOrigin(value) !== null,
    "Use an exact HTTPS origin, such as https://example.org, without a path.",
  )
  .transform((value) => new URL(value).origin);

export const organizationEmbedCommandSchema = z
  .object({
    expectedOrganizationRevision: z.number().int().nonnegative(),
    expectedUpdatedAt: z.string().datetime().nullable(),
    enabled: z.boolean(),
    allowedOrigins: z.array(exactOriginSchema).max(32),
    theme: embedThemeSchema,
  })
  .strict()
  .superRefine((value, context) => {
    if (value.enabled && value.allowedOrigins.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["allowedOrigins"],
        message: "Add the website where the embed will appear.",
      });
    }
  });

export type OrganizationEmbedCommand = z.infer<
  typeof organizationEmbedCommandSchema
>;

export const organizationEmbedSettingsSchema = z.object({
  organizationId: z.string(),
  revision: z.number().int().nonnegative(),
  configuration: embedConfigurationSchema.nullable(),
});
export type OrganizationEmbedSettings = z.infer<
  typeof organizationEmbedSettingsSchema
>;
