/**
 * Browser-side content encryption. This module has no persistence, analytics,
 * network, authentication-secret, or server-key dependencies.
 *
 * This primitive is not an enabled end-to-end Project workflow. Key custody,
 * recipient verification, sync, and migration must be connected before rollout.
 */
import { z } from "zod";

const MAX_CONTENT_BYTES = 8 * 1024 * 1024;
const base64 = z
  .string()
  .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/);

export const encryptedEnvelopeSchema = z
  .object({
    version: z.literal(1),
    algorithm: z.literal("AES-256-GCM"),
    nonce: base64.length(16),
    ciphertext: base64.min(24).max(Math.ceil((MAX_CONTENT_BYTES + 16) / 3) * 4),
  })
  .strict();

export type EncryptedEnvelope = z.infer<typeof encryptedEnvelopeSchema>;

const contextSchema = z
  .object({
    projectId: z.string().uuid(),
    recordId: z.string().uuid(),
    revision: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    kind: z.enum(["project", "attachment", "key-check"]),
  })
  .strict();

export type EncryptionContext = z.infer<typeof contextSchema>;

function encode(bytes: Uint8Array): string {
  // Avoid exceeding the argument limit for large attachments.
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return globalThis.btoa(binary);
}

function decode(value: string): Uint8Array<ArrayBuffer> {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  if (encode(bytes) !== value) {
    throw new Error("Non-canonical encrypted data");
  }
  return bytes;
}

function authenticatedContext(
  context: EncryptionContext,
): Uint8Array<ArrayBuffer> {
  const parsed = contextSchema.parse(context);
  return new TextEncoder().encode(
    JSON.stringify([
      "buffalo-projects/content/v1",
      parsed.projectId,
      parsed.recordId,
      parsed.revision,
      parsed.kind,
    ]),
  );
}

/** Caller must arrange device custody and recovery before discarding the secret. */
export function generateProjectSecret(): Uint8Array<ArrayBuffer> {
  return globalThis.crypto.getRandomValues(new Uint8Array(32));
}

export async function importProjectSecret(
  secret: Uint8Array,
): Promise<CryptoKey> {
  if (secret.byteLength !== 32) {
    throw new Error("A Project secret must contain exactly 32 random bytes");
  }
  return globalThis.crypto.subtle.importKey(
    "raw",
    new Uint8Array(secret),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

function validateKey(key: CryptoKey) {
  if (
    key.type !== "secret" ||
    key.algorithm.name !== "AES-GCM" ||
    (key.algorithm as AesKeyAlgorithm).length !== 256
  ) {
    throw new Error("Expected an AES-256-GCM Project key");
  }
}

/** Encrypt the entire serialized private record, including titles and filenames. */
export async function encryptContent(
  plaintext: Uint8Array,
  key: CryptoKey,
  context: EncryptionContext,
): Promise<EncryptedEnvelope> {
  validateKey(key);
  if (plaintext.byteLength > MAX_CONTENT_BYTES) {
    throw new Error("Private content exceeds the encrypted record limit");
  }
  const nonce = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await globalThis.crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv: nonce,
      tagLength: 128,
      additionalData: authenticatedContext(context),
    },
    key,
    new Uint8Array(plaintext),
  );
  return {
    version: 1,
    algorithm: "AES-256-GCM",
    nonce: encode(nonce),
    ciphertext: encode(new Uint8Array(encrypted)),
  };
}

/** The expected context must come from the requested record, not the ciphertext. */
export async function decryptContent(
  input: unknown,
  key: CryptoKey,
  expectedContext: EncryptionContext,
): Promise<Uint8Array<ArrayBuffer>> {
  validateKey(key);
  const envelope = encryptedEnvelopeSchema.parse(input);
  const plaintext = await globalThis.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: decode(envelope.nonce),
      tagLength: 128,
      additionalData: authenticatedContext(expectedContext),
    },
    key,
    decode(envelope.ciphertext),
  );
  return new Uint8Array(plaintext);
}
