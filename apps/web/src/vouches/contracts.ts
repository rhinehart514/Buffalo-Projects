import { z } from "zod";

export const DEFAULT_VOUCH_EXPIRY_DAYS = 30;
export const VOUCH_NOTE_MAX = 200;

const ownerLinkSchema = z.object({
  id: z.string(),
  token: z.string().nullable(),
  projectId: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  redeemed: z.boolean(),
  /** The witness took their vouch back. Older servers omit it. */
  withdrawn: z.boolean().default(false),
  revoked: z.boolean(),
});
export type OwnerVouchLink = z.infer<typeof ownerLinkSchema>;
export const ownerLinksResponseSchema = z.object({
  tokens: z.array(ownerLinkSchema),
});

const ownerVouchSchema = z.object({
  id: z.string(),
  projectId: z.string().nullable(),
  status: z.enum(["pending", "completed"]),
  completedAt: z.string().nullable(),
  authorName: z.string().nullable(),
  authorRole: z.string().nullable(),
  relationship: z.string().nullable(),
  contribution: z.string().nullable(),
  outcome: z.string().nullable(),
  text: z.string().nullable(),
  // Older servers omit it; absent means the vouch was never hidden.
  visible: z.boolean().default(true),
  hiddenBy: z.enum(["owner", "moderation"]).nullable().default(null),
});
export type OwnerVouch = z.infer<typeof ownerVouchSchema>;
export const ownerVouchesResponseSchema = z.object({
  vouches: z.array(ownerVouchSchema),
});

export interface VouchProject {
  id: string;
  title: string;
  privacy: "private" | "link" | "public" | "encrypted";
}

export const MAX_VOUCH_EXPIRY_DAYS = 90;
export const MAX_OUTSTANDING_VOUCH_TOKENS = 50;
export const OUTSTANDING_VOUCH_TOKEN_SCAN = 100;
export const vouchTokenRequestSchema = z
  .object({
    note: z.string().trim().max(VOUCH_NOTE_MAX).optional(),
    projectId: z.string().trim().min(1).optional(),
    expiresInDays: z
      .number()
      .int()
      .min(1)
      .max(MAX_VOUCH_EXPIRY_DAYS)
      .optional(),
  })
  .strict();
