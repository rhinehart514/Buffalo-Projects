import { z } from "zod";

import { encryptedEnvelopeSchema } from "./envelope";

// Stay below Firestore's per-document limit, including JSON/base64 overhead.
const storedEnvelope = encryptedEnvelopeSchema
  .extend({
    ciphertext: encryptedEnvelopeSchema.shape.ciphertext.max(700_000),
  })
  .strict();

export const encryptedVaultSchema = z
  .object({
    id: z.string().uuid(),
    version: z.literal(1),
    keyCheck: storedEnvelope,
  })
  .strict();

export const encryptedProjectRecordSchema = z
  .object({
    id: z.string().uuid(),
    vaultId: z.string().uuid(),
    revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    content: storedEnvelope,
  })
  .strict();

export const privateProjectDetailsSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().max(50_000),
    links: z.string().max(10_000),
  })
  .strict();

export type EncryptedVault = z.infer<typeof encryptedVaultSchema>;
export type EncryptedProjectRecord = z.infer<
  typeof encryptedProjectRecordSchema
>;
export type PrivateProjectDetails = z.infer<typeof privateProjectDetailsSchema>;

export const encryptedProjectDeleteSchema = encryptedProjectRecordSchema
  .omit({ content: true })
  .strict();
export type EncryptedProjectDeletion = z.infer<
  typeof encryptedProjectDeleteSchema
>;
