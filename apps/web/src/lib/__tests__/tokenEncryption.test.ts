import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  decryptField,
  decryptToken,
  encryptField,
  encryptToken,
} from "../tokenEncryption";

const originalOauthKey = process.env["OAUTH_ENCRYPTION_KEY"];
const originalSessionSecret = process.env["SESSION_SECRET"];

describe("token encryption", () => {
  beforeEach(() => {
    process.env["OAUTH_ENCRYPTION_KEY"] = "test-oauth-encryption-key";
    delete process.env["SESSION_SECRET"];
  });

  afterEach(() => {
    if (originalOauthKey === undefined) {
      delete process.env["OAUTH_ENCRYPTION_KEY"];
    } else {
      process.env["OAUTH_ENCRYPTION_KEY"] = originalOauthKey;
    }

    if (originalSessionSecret === undefined) {
      delete process.env["SESSION_SECRET"];
    } else {
      process.env["SESSION_SECRET"] = originalSessionSecret;
    }
  });

  it("round-trips OAuth tokens without storing plaintext", () => {
    const plaintext = "refresh-token-with-sensitive-data";
    const ciphertext = encryptToken(plaintext);

    expect(ciphertext).not.toContain(plaintext);
    expect(decryptToken(ciphertext)).toBe(plaintext);
  });

  it("rejects a tampered OAuth token", () => {
    const ciphertext = encryptToken("refresh-token");
    const bytes = Buffer.from(ciphertext, "base64");
    bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 1;

    expect(() => decryptToken(bytes.toString("base64"))).toThrow();
  });

  it("binds encrypted project fields to the owning UID", () => {
    const ciphertext = encryptField("private project context", "owner-1");

    expect(decryptField(ciphertext, "owner-1")).toBe("private project context");
    expect(() => decryptField(ciphertext, "different-owner")).toThrow();
  });

  it("fails closed when no encryption secret is configured", () => {
    delete process.env["OAUTH_ENCRYPTION_KEY"];
    delete process.env["SESSION_SECRET"];

    expect(() => encryptToken("secret")).toThrow(
      "Missing OAUTH_ENCRYPTION_KEY or SESSION_SECRET",
    );
    expect(() => encryptField("secret", "owner-1")).toThrow(
      "Missing OAUTH_ENCRYPTION_KEY or SESSION_SECRET",
    );
  });

  it("uses SESSION_SECRET when the OAuth-specific key is absent", () => {
    delete process.env["OAUTH_ENCRYPTION_KEY"];
    process.env["SESSION_SECRET"] = "fallback-session-secret";

    const ciphertext = encryptToken("session-backed-token");

    expect(decryptToken(ciphertext)).toBe("session-backed-token");
  });

  it("uses a fresh nonce so equal plaintexts do not produce equal ciphertexts", () => {
    const first = encryptToken("same-refresh-token");
    const second = encryptToken("same-refresh-token");

    expect(second).not.toBe(first);
    expect(decryptToken(first)).toBe("same-refresh-token");
    expect(decryptToken(second)).toBe("same-refresh-token");
  });

  it.each(["", "not-base64", Buffer.from("too-short").toString("base64")])(
    "fails closed for malformed OAuth ciphertext: %s",
    (ciphertext) => {
      expect(() => decryptToken(ciphertext)).toThrow();
    },
  );

  it("rejects a field ciphertext after its server secret changes", () => {
    const ciphertext = encryptField("private project context", "owner-1");
    process.env["OAUTH_ENCRYPTION_KEY"] = "a-different-server-secret";

    expect(() => decryptField(ciphertext, "owner-1")).toThrow();
  });

  it("does not cross the token and per-user field encryption boundaries", () => {
    const fieldCiphertext = encryptField("private project context", "owner-1");

    expect(() => decryptToken(fieldCiphertext)).toThrow();
  });
});
