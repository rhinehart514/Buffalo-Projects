import { z } from "zod";

import { organizationPublicProjectionSchema } from "./contracts";

import { engagementRoleSchema } from "@/projectEngagements/contracts";

/** Public credit fields only: private messages, identity and source records never cross this wire. */
export const organizationCreditJsonSchema = z.object({
  id: z.string(),
  role: engagementRoleSchema,
  label: z.string(),
  organizationId: z.string(),
  organizationName: z.string(),
  organizationSlug: z.string().nullable(),
  projectTitle: z.string(),
  projectPath: z.string().nullable(),
  creditedAt: z.string(),
});

/** The public API composes current, consent-checked credits beside the canonical identity projection. */
export const organizationPublicJsonSchema =
  organizationPublicProjectionSchema.extend({
    organizationCredits: z.array(organizationCreditJsonSchema),
  });
export type OrganizationPublicJson = z.infer<
  typeof organizationPublicJsonSchema
>;
