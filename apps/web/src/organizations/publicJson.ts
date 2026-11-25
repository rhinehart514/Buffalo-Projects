import { z } from "zod";

import { organizationPublicProjectionSchema } from "./contracts";

import {
  engagementRoleSchema,
  type PublicEngagementCredit,
} from "@/projectEngagements/contracts";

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

/**
 * One credit in the shape agents already read. The party is always this
 * Organization, so its id, name and slug keep their old fields.
 */
export function organizationCreditJson(
  credit: PublicEngagementCredit,
): z.infer<typeof organizationCreditJsonSchema> {
  const slug = credit.party.path?.split("/").pop();
  return {
    id: credit.id,
    role: credit.role,
    label: credit.label,
    organizationId: credit.party.id,
    organizationName: credit.party.name,
    organizationSlug: slug ? decodeURIComponent(slug) : null,
    projectTitle: credit.projectTitle,
    projectPath: credit.projectPath,
    creditedAt: credit.creditedAt,
  };
}
