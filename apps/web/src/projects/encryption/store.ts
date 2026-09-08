import "server-only";

import {
  encryptedProjectRecordSchema,
  encryptedVaultSchema,
} from "./contracts";
import { EncryptedSyncConflict } from "./sync";
import type { EncryptedProjectStore } from "./sync";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { adminDb } from "@/services/firebaseAdmin";

function vaultRef(uid: string) {
  return adminDb
    .collection("builders")
    .doc(uid)
    .collection("encryptedSync")
    .doc("v1");
}

export const encryptedProjectStore: EncryptedProjectStore = {
  async remove(uid, deletion) {
    const vault = vaultRef(uid);
    const ref = vault.collection("projects").doc(deletion.id);
    await adminDb.runTransaction(async (tx) => {
      const owner = await tx.get(adminDb.collection("builders").doc(uid));
      const manifest = await tx.get(vault);
      const current = await tx.get(ref);
      const stored = manifest.data();
      if (
        !owner.exists ||
        isBuilderAccountDisabled(owner.data() ?? {}) ||
        !stored ||
        !current.exists ||
        encryptedVaultSchema.parse(stored["vault"]).id !== deletion.vaultId ||
        encryptedProjectRecordSchema.parse(current.data()).revision !==
          deletion.revision
      ) {
        throw new EncryptedSyncConflict();
      }
      tx.delete(ref);
      tx.update(vault, { count: Math.max(0, Number(stored["count"]) - 1) });
    });
  },
  async read(uid) {
    const ref = vaultRef(uid);
    const vault = await ref.get();
    if (!vault.exists) {
      return { vault: null, records: [] };
    }
    const parsedVault = encryptedVaultSchema.parse(vault.data()?.["vault"]);
    const records = await ref.collection("projects").limit(100).get();
    return {
      vault: parsedVault,
      records: records.docs.map((doc) =>
        encryptedProjectRecordSchema.parse(doc.data()),
      ),
    };
  },
  async initialize(uid, vault) {
    const ref = vaultRef(uid);
    await adminDb.runTransaction(async (tx) => {
      const owner = await tx.get(adminDb.collection("builders").doc(uid));
      if (!owner.exists || isBuilderAccountDisabled(owner.data() ?? {})) {
        throw new EncryptedSyncConflict();
      }
      const existing = await tx.get(ref);
      if (existing.exists) {
        throw new EncryptedSyncConflict();
      }
      tx.create(ref, { vault, count: 0 });
    });
  },
  async save(uid, record) {
    const vault = vaultRef(uid);
    const ref = vault.collection("projects").doc(record.id);
    await adminDb.runTransaction(async (tx) => {
      const owner = await tx.get(adminDb.collection("builders").doc(uid));
      if (!owner.exists || isBuilderAccountDisabled(owner.data() ?? {})) {
        throw new EncryptedSyncConflict();
      }
      const [vaultSnapshot, current] = await Promise.all([
        tx.get(vault),
        tx.get(ref),
      ]);
      const stored = vaultSnapshot.data();
      if (
        !stored ||
        encryptedVaultSchema.parse(stored["vault"]).id !== record.vaultId
      ) {
        throw new EncryptedSyncConflict();
      }
      const currentRevision = current.exists
        ? encryptedProjectRecordSchema.parse(current.data()).revision
        : 0;
      if (record.revision !== currentRevision + 1) {
        throw new EncryptedSyncConflict();
      }
      if (!current.exists) {
        const count = Number(stored["count"]);
        if (!Number.isSafeInteger(count) || count >= 100) {
          throw new EncryptedSyncConflict();
        }
        tx.update(vault, { count: count + 1 });
      }
      tx.set(ref, record);
    });
  },
};
