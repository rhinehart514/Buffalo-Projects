import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getKey(): Buffer {
  const raw =
    process.env["OAUTH_ENCRYPTION_KEY"] || process.env["SESSION_SECRET"];
  if (!raw) {
    throw new Error(
      "Missing OAUTH_ENCRYPTION_KEY or SESSION_SECRET for token encryption",
    );
  }
  // Derive a 32-byte key via SHA-256 hash (handles keys of any length)
  return createHash("sha256").update(raw).digest();
}

/**
 * Derive a per-user encryption key using HMAC(server_key, uid).
 * Each user gets a unique key — browsing Firestore directly shows ciphertext,
 * and even with the server secret you can't bulk-decrypt without each user's UID.
 */
function getUserKey(uid: string): Buffer {
  const serverKey = getKey();
  return createHmac("sha256", serverKey).update(uid).digest();
}

/**
 * Encrypts a plaintext string using AES-256-GCM.
 * Returns a base64 string: IV (12) + ciphertext + authTag (16).
 */
export function encryptToken(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // Concatenate: IV + ciphertext + authTag
  return Buffer.concat([iv, encrypted, authTag]).toString("base64");
}

/**
 * Decrypts a base64 token string produced by encryptToken.
 */
export function decryptToken(ciphertext: string): string {
  const key = getKey();
  const data = Buffer.from(ciphertext, "base64");

  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(data.length - AUTH_TAG_LENGTH);
  const encrypted = data.subarray(IV_LENGTH, data.length - AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
    "utf8",
  );
}

// ── Per-user project field encryption ─────────────────────────────

/**
 * Encrypt a project field for a specific user.
 * Returns base64 ciphertext. Only decryptable with the same UID + server secret.
 */
export function encryptField(plaintext: string, uid: string): string {
  const key = getUserKey(uid);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return Buffer.concat([iv, encrypted, authTag]).toString("base64");
}

/**
 * Decrypt a project field for a specific user.
 * Throws if the UID doesn't match or data is corrupted.
 */
export function decryptField(ciphertext: string, uid: string): string {
  const key = getUserKey(uid);
  const data = Buffer.from(ciphertext, "base64");

  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(data.length - AUTH_TAG_LENGTH);
  const encrypted = data.subarray(IV_LENGTH, data.length - AUTH_TAG_LENGTH);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString(
    "utf8",
  );
}
