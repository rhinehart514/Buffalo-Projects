/** Only non-extractable CryptoKeys are remembered; recovery strings are not stored. */
function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open("buffalo-project-keys", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("devices");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(new Error("This browser cannot remember encryption keys."));
  });
}

async function transaction<T>(
  uid: string,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore, uid: string) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("devices", mode);
      const request = operation(tx.objectStore("devices"), uid);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = tx.onerror = () =>
        reject(new Error("Could not update this device's encryption key."));
    });
  } finally {
    db.close();
  }
}

export function rememberedKey(
  uid: string,
): Promise<{ vaultId: string; key: CryptoKey } | undefined> {
  return transaction(uid, "readonly", (store, id) => store.get(id));
}

export async function rememberKey(
  uid: string,
  vaultId: string,
  key: CryptoKey,
) {
  if (key.extractable) {
    throw new Error("Only non-extractable keys may be remembered.");
  }
  await transaction(uid, "readwrite", (store, id) =>
    store.put({ vaultId, key }, id),
  );
}

export async function forgetKey(uid: string) {
  await transaction(uid, "readwrite", (store, id) => store.delete(id));
}
