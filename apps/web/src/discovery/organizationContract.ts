import { Timestamp } from "firebase-admin/firestore";
import { z } from "zod";

export const discoveryOrgSchema = z.object({
  type: z
    .enum(["recruiter", "accelerator", "investor", "grant", "mentor", "other"])
    .catch("other"),
  verified: z.boolean().catch(false),
  mcpEnabled: z.boolean().catch(false),
  queryCount: z.number().catch(0),
  queryLimit: z.number().catch(100),
  queryWindowStartedAt: z
    .union([z.date(), z.instanceof(Timestamp)])
    .nullable()
    .catch(null),
  queryWindowDays: z.number().catch(30),
});
