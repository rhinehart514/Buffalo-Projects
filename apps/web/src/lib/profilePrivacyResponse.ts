import { z } from "zod";

import { builderPrivacySchema } from "@/domain/builderPrivacy";

export const profilePrivacyResponseSchema = z.object({
  privacy: builderPrivacySchema,
  shareToken: z.string().min(1).optional(),
});
