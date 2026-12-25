import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

import { z } from "zod";

/*
 * Envelope encryption for the read-only keys builders bring, and what a
 * service gives us when they sign in there. Every key gets
 * its own random data key; the data key is sealed with a key-encryption key
 * derived (HKDF) from a server secret, and both seals are bound to the
 * project and source they belong to, so a sealed key copied onto another
 * source does not open. Nothing here ever leaves the server.
 *
 * Key-encryption keys, newest first. A new seal uses the first one present;
 * an old seal opens with the one it names, so adding SOURCE_KEYS_ENCRYPTION_KEY
 * later rotates without breaking what is stored. With neither secret set,
 * sealing and opening both refuse: a source then reads as not connected.
 */
const KEKS = [
  { id: "source-keys-v1", env: "SOURCE_KEYS_ENCRYPTION_KEY" },
  { id: "oauth-hkdf-v1", env: "OAUTH_ENCRYPTION_KEY" },
] as const;

const INFO = "buffalo-projects/source-keys/v1";
const SALT = "buffalo-projects/source-keys";

export const sealedSchema = z
  .object({
    v: z.literal(1),
    kek: z.string().min(1).max(40),
    /** iv(12) | tag(16) | data key, base64. */
    dek: z.string().min(40).max(200),
    /** iv(12) | tag(16) | the key itself, base64. Room for Square's two tokens. */
    data: z.string().min(30).max(6000),
  })
  .strict();
export type Sealed = z.infer<typeof sealedSchema>;

/** The server has no key to seal with: say so instead of storing anything. */
export class SealUnavailable extends Error {
  constructor() {
    super("Keys can't be stored safely on this server yet");
    this.name = "SealUnavailable";
  }
}

type Env = Readonly<Record<string, string | undefined>>;

function usable(value: string | undefined): value is string {
  return (
    typeof value === "string" &&
    value.trim().length >= 32 &&
    !/^\[?sensitive\]?$|generate_a_strong|^placeholder/iu.test(value.trim())
  );
}

function kekOf(id: string, env: Env): Buffer | null {
  const entry = KEKS.find((k) => k.id === id);
  const secret = entry ? env[entry.env] : undefined;
  if (!usable(secret)) {
    return null;
  }
  return Buffer.from(hkdfSync("sha256", secret.trim(), SALT, INFO, 32));
}

/** Whether this server can seal a key right now. */
export function canSeal(env: Env = process.env): boolean {
  return KEKS.some((k) => usable(env[k.env]));
}

function encrypt(key: Buffer, plain: Buffer, aad: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(aad));
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

function decrypt(key: Buffer, sealed: string, aad: string): Buffer {
  const raw = Buffer.from(sealed, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decipher.setAAD(Buffer.from(aad));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}

const bound = (projectId: string, sourceId: string) =>
  `${projectId}/${sourceId}`;

export function seal(
  secret: string,
  projectId: string,
  sourceId: string,
  env: Env = process.env,
): Sealed {
  const kek = KEKS.find((k) => usable(env[k.env]));
  const kekKey = kek ? kekOf(kek.id, env) : null;
  if (!kek || !kekKey) {
    throw new SealUnavailable();
  }
  const aad = bound(projectId, sourceId);
  const dataKey = randomBytes(32);
  return {
    v: 1,
    kek: kek.id,
    dek: encrypt(kekKey, dataKey, aad),
    data: encrypt(dataKey, Buffer.from(secret, "utf8"), aad),
  };
}

export function open(
  sealed: Sealed,
  projectId: string,
  sourceId: string,
  env: Env = process.env,
): string {
  const kekKey = kekOf(sealed.kek, env);
  if (!kekKey) {
    throw new SealUnavailable();
  }
  const aad = bound(projectId, sourceId);
  const dataKey = decrypt(kekKey, sealed.dek, aad);
  return decrypt(dataKey, sealed.data, aad).toString("utf8");
}

/** What a person sees of a stored key: its last four characters. */
export function lastFour(secret: string): string {
  return secret.trim().slice(-4);
}
