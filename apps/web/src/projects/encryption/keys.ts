import type { EncryptedVault } from "./contracts";
import { decryptContent, encryptContent } from "./envelope";

const encoder = new TextEncoder();
const checkText = "Buffalo Projects: private sync key check v1";

export function createRecoveryKey() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
  const key = `bp1_${globalThis
    .btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")}`;
  bytes.fill(0);
  return key;
}

export async function importRecoveryKey(value: string): Promise<CryptoKey> {
  if (!/^bp1_[A-Za-z0-9_-]{43}$/.test(value.trim())) {
    throw new Error("Enter the complete recovery key beginning with bp1_.");
  }
  const binary = globalThis.atob(
    value.trim().slice(4).replaceAll("-", "+").replaceAll("_", "/") + "=",
  );
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  try {
    return await globalThis.crypto.subtle.importKey(
      "raw",
      bytes,
      "HKDF",
      false,
      ["deriveKey"],
    );
  } finally {
    bytes.fill(0);
  }
}

export async function projectKey(root: CryptoKey, uid: string, id: string) {
  return globalThis.crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode(`buffalo-projects/account/v1/${uid}`),
      info: encoder.encode(`buffalo-projects/project/v1/${id}`),
    },
    root,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function createVault(
  root: CryptoKey,
  uid: string,
): Promise<EncryptedVault> {
  const id = globalThis.crypto.randomUUID();
  return {
    id,
    version: 1,
    keyCheck: await encryptContent(
      encoder.encode(checkText),
      await projectKey(root, uid, id),
      { projectId: id, recordId: id, revision: 1, kind: "key-check" },
    ),
  };
}

export async function verifyVaultKey(
  root: CryptoKey,
  uid: string,
  vault: EncryptedVault,
) {
  const result = await decryptContent(
    vault.keyCheck,
    await projectKey(root, uid, vault.id),
    {
      projectId: vault.id,
      recordId: vault.id,
      revision: 1,
      kind: "key-check",
    },
  );
  if (new TextDecoder().decode(result) !== checkText) {
    throw new Error("The recovery key does not unlock these Projects.");
  }
}
