import { webcrypto } from "node:crypto";

import { afterEach, beforeEach, expect, it, vi } from "vitest";

import {
  createRecoveryKey,
  createVault,
  importRecoveryKey,
  projectKey,
  verifyVaultKey,
} from "./keys";
import { decryptContent, encryptContent } from "./envelope";

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => vi.unstubAllGlobals());

it("recovers on a fresh device without the server holding the recovery secret", async () => {
  const recovery = await createRecoveryKey();
  const original = await importRecoveryKey(recovery);
  const manifest = await createVault(original, "owner");
  const recovered = await importRecoveryKey(recovery);
  await expect(
    verifyVaultKey(recovered, "owner", manifest),
  ).resolves.toBeUndefined();
  expect(JSON.stringify(manifest)).not.toContain(recovery);
  await expect(
    globalThis.crypto.subtle.exportKey("raw", original),
  ).rejects.toThrow();
  const id = globalThis.crypto.randomUUID();
  const context = {
    projectId: id,
    recordId: id,
    revision: 1,
    kind: "project" as const,
  };
  const plaintext = new TextEncoder().encode("private plan");
  const encrypted = await encryptContent(
    plaintext,
    await projectKey(original, "owner", id),
    context,
  );
  const restored = await decryptContent(
    encrypted,
    await projectKey(recovered, "owner", id),
    context,
  );
  expect(new TextDecoder().decode(restored)).toBe("private plan");
});

it("rejects incorrect recovery keys and account substitution", async () => {
  const key = await importRecoveryKey(await createRecoveryKey());
  const manifest = await createVault(key, "owner");
  const wrong = await importRecoveryKey(await createRecoveryKey());
  await expect(verifyVaultKey(wrong, "owner", manifest)).rejects.toThrow();
  await expect(
    verifyVaultKey(key, "another-account", manifest),
  ).rejects.toThrow();
  await expect(
    importRecoveryKey("user chosen weak password"),
  ).rejects.toThrow();
});
