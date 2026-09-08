import { webcrypto } from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EncryptedProjectRecord, EncryptedVault } from "./contracts";
import {
  encryptContent,
  importProjectSecret,
  generateProjectSecret,
} from "./envelope";
import { createRecoveryKey, createVault, importRecoveryKey } from "./keys";
import { EncryptedSyncConflict, encryptedSyncHandlers } from "./sync";
import type { EncryptedProjectStore } from "./sync";

beforeEach(() => vi.stubGlobal("crypto", webcrypto));
afterEach(() => vi.unstubAllGlobals());

function request(method: string, body?: unknown, uid = "owner") {
  return new Request("https://example.test/api/builder/encrypted-projects", {
    method,
    headers: { Authorization: uid },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

function fixture() {
  const accounts = new Map<
    string,
    { vault: EncryptedVault; records: EncryptedProjectRecord[] }
  >();
  const store: EncryptedProjectStore = {
    remove: vi.fn(async (uid, record) => {
      const account = accounts.get(uid);
      const existing = account?.records.find((item) => item.id === record.id);
      if (
        !account ||
        !existing ||
        account.vault.id !== record.vaultId ||
        existing.revision !== record.revision
      ) {
        throw new EncryptedSyncConflict();
      }
      account.records = account.records.filter((item) => item.id !== record.id);
    }),
    read: vi.fn(
      async (uid) => accounts.get(uid) ?? { vault: null, records: [] },
    ),
    initialize: vi.fn(async (uid, vault) => {
      if (accounts.has(uid)) {
        throw new EncryptedSyncConflict();
      }
      accounts.set(uid, { vault, records: [] });
    }),
    save: vi.fn(async (uid, record) => {
      const account = accounts.get(uid);
      const existing = account?.records.find((item) => item.id === record.id);
      if (
        !account ||
        account.vault.id !== record.vaultId ||
        (existing?.revision ?? 0) + 1 !== record.revision
      ) {
        throw new EncryptedSyncConflict();
      }
      account.records = [
        ...account.records.filter((item) => item.id !== record.id),
        record,
      ];
    }),
  };
  const handle = encryptedSyncHandlers({
    identify: async (req) => req.headers.get("Authorization"),
    store,
  });
  return { handle, store, accounts };
}

describe("encrypted sync boundary", () => {
  it("does not read any storage for an unauthenticated request", async () => {
    const { handle, store } = fixture();
    expect((await handle(request("GET", undefined, ""))).status).toBe(401);
    expect(store.read).not.toHaveBeenCalled();
  });

  it("accepts only ciphertext, isolates accounts, and rejects stale writes", async () => {
    const { handle, accounts } = fixture();
    const recovery = await createRecoveryKey();
    const vault = await createVault(await importRecoveryKey(recovery), "owner");
    expect((await handle(request("POST", vault))).status).toBe(201);
    expect((await handle(request("POST", vault))).status).toBe(409);
    const id = globalThis.crypto.randomUUID();
    const content = await encryptContent(
      new TextEncoder().encode("Never reach the server"),
      await importProjectSecret(generateProjectSecret()),
      {
        projectId: id,
        recordId: id,
        revision: 1,
        kind: "project",
      },
    );
    const record = { id, vaultId: vault.id, revision: 1, content };
    expect(
      (await handle(request("PUT", { ...record, title: "Leaked title" })))
        .status,
    ).toBe(400);
    expect((await handle(request("PUT", record))).status).toBe(200);
    expect((await handle(request("PUT", record))).status).toBe(409);
    expect((await handle(request("PUT", record, "other"))).status).toBe(409);
    const own = await handle(request("GET"));
    expect(own.headers.get("Cache-Control")).toContain("no-store");
    expect((await own.json()).records).toHaveLength(1);
    expect(
      (await (await handle(request("GET", undefined, "other"))).json()).records,
    ).toHaveLength(0);
    expect(JSON.stringify([...accounts.values()])).not.toContain(recovery);
    expect(JSON.stringify([...accounts.values()])).not.toContain(
      "Never reach the server",
    );
    const deletion = { id, vaultId: vault.id, revision: 1 };
    expect((await handle(request("DELETE", deletion, "other"))).status).toBe(
      409,
    );
    expect(
      (await handle(request("DELETE", { ...deletion, revision: 2 }))).status,
    ).toBe(409);
    expect((await handle(request("DELETE", deletion))).status).toBe(200);
    expect((await (await handle(request("GET"))).json()).records).toHaveLength(
      0,
    );
  });

  it("bounds untrusted request bodies before parsing", async () => {
    const { handle, store } = fixture();
    expect((await handle(request("PUT", "x".repeat(720_001)))).status).toBe(
      413,
    );
    expect(store.save).not.toHaveBeenCalled();
  });
});
