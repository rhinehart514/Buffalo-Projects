import { webcrypto } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  decryptContent,
  encryptContent,
  encryptedEnvelopeSchema,
  generateProjectSecret,
  importProjectSecret,
} from "./envelope";
import type { EncryptionContext } from "./envelope";

const context: EncryptionContext = {
  projectId: "067240a7-b8a7-4079-8e54-fcb5f6cb7b94",
  recordId: "2e8145b5-1280-4848-9f41-8c8f56f96527",
  revision: 1,
  kind: "project",
};
const privateRecord = new TextEncoder().encode(
  JSON.stringify({
    title: "Unannounced project",
    description: "Private details 🦬",
    links: ["https://private.example/secret"],
    filenames: ["private-plan.pdf"],
  }),
);

describe("private content envelopes", () => {
  beforeEach(() => vi.stubGlobal("crypto", webcrypto));
  afterEach(() => vi.unstubAllGlobals());

  it("round trips all private fields on a second device with the same secret", async () => {
    const secret = generateProjectSecret();
    const firstDevice = await importProjectSecret(secret);
    const secondDevice = await importProjectSecret(secret);
    const envelope = await encryptContent(privateRecord, firstDevice, context);
    expect(
      Array.from(await decryptContent(envelope, secondDevice, context)),
    ).toEqual(Array.from(privateRecord));
    expect(JSON.stringify(envelope)).not.toContain("Unannounced");
    expect(Object.keys(envelope).sort()).toEqual([
      "algorithm",
      "ciphertext",
      "nonce",
      "version",
    ]);
    await expect(
      globalThis.crypto.subtle.exportKey("raw", firstDevice),
    ).rejects.toThrow();
  });

  it("rejects another device without the Project secret", async () => {
    const key = await importProjectSecret(generateProjectSecret());
    const otherKey = await importProjectSecret(generateProjectSecret());
    const envelope = await encryptContent(privateRecord, key, context);
    await expect(decryptContent(envelope, otherKey, context)).rejects.toThrow();
  });

  it("authenticates the ciphertext and nonce", async () => {
    const key = await importProjectSecret(generateProjectSecret());
    const envelope = await encryptContent(privateRecord, key, context);
    for (const field of ["nonce", "ciphertext"] as const) {
      const bytes = Buffer.from(envelope[field], "base64");
      bytes[0] = bytes[0]! ^ 1;
      await expect(
        decryptContent(
          { ...envelope, [field]: bytes.toString("base64") },
          key,
          context,
        ),
      ).rejects.toThrow();
    }
  });

  it("rejects substitution between projects, records, revisions, and content types", async () => {
    const key = await importProjectSecret(generateProjectSecret());
    const envelope = await encryptContent(privateRecord, key, context);
    for (const changed of [
      { projectId: "315a4f96-2d7a-42d0-b31b-a0c59f4db442" },
      { recordId: "315a4f96-2d7a-42d0-b31b-a0c59f4db442" },
      { revision: 2 },
      { kind: "attachment" as const },
    ]) {
      await expect(
        decryptContent(envelope, key, { ...context, ...changed }),
      ).rejects.toThrow();
    }
  });

  it("uses fresh nonces for repeated content", async () => {
    const key = await importProjectSecret(generateProjectSecret());
    const first = await encryptContent(privateRecord, key, context);
    const second = await encryptContent(privateRecord, key, context);
    expect(first.nonce).not.toBe(second.nonce);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it("rejects plaintext fields and unknown envelope versions", async () => {
    const key = await importProjectSecret(generateProjectSecret());
    const envelope = await encryptContent(privateRecord, key, context);
    expect(
      encryptedEnvelopeSchema.safeParse({ ...envelope, title: "Leaked" })
        .success,
    ).toBe(false);
    await expect(
      decryptContent({ ...envelope, version: 2 }, key, context),
    ).rejects.toThrow();
    await expect(importProjectSecret(new Uint8Array(16))).rejects.toThrow();
    await expect(
      encryptContent(new Uint8Array(8 * 1024 * 1024 + 1), key, context),
    ).rejects.toThrow();
  });
});
