import Dexie, { type Table } from "dexie";

import { logger } from "@/utils/logger";

/**
 * Pending operation to sync with server when online.
 */
export interface PendingOperation {
  id: string;
  type: "create" | "update" | "delete";
  resource: "workEntry" | "milestone" | "metric" | "project";
  payload: unknown;
  createdAt: Date;
  retryCount: number;
  lastError?: string;
  status: "pending" | "syncing" | "failed";
}

/**
 * Local draft for work entries and other content.
 */
export interface LocalDraft {
  id: string;
  serverId?: string;
  type: "workEntry" | "milestone" | "project";
  data: unknown;
  createdAt: Date;
  updatedAt: Date;
  syncedAt?: Date;
  dirty: boolean;
}

/**
 * Cached API response data.
 */
export interface CachedData {
  key: string;
  data: unknown;
  fetchedAt: Date;
  expiresAt: Date;
}

/**
 * Offline database using Dexie.js (IndexedDB wrapper).
 */
class OfflineDatabase extends Dexie {
  pendingOps!: Table<PendingOperation>;
  localDrafts!: Table<LocalDraft>;
  cachedData!: Table<CachedData>;

  constructor() {
    super("buffalo-offline");

    this.version(1).stores({
      pendingOps: "id, type, resource, status, createdAt",
      localDrafts: "id, serverId, type, dirty, updatedAt",
      cachedData: "key, expiresAt",
    });
  }
}

export const offlineDb = new OfflineDatabase();

// --- Pending Operations API ---

/**
 * Add an operation to the pending queue.
 */
export async function enqueuePendingOp(
  type: PendingOperation["type"],
  resource: PendingOperation["resource"],
  payload: unknown,
): Promise<string> {
  const id = globalThis.crypto.randomUUID();

  await offlineDb.pendingOps.add({
    id,
    type,
    resource,
    payload,
    createdAt: new Date(),
    retryCount: 0,
    status: "pending",
  });

  return id;
}

/**
 * Get all pending operations.
 */
export async function getPendingOps(): Promise<PendingOperation[]> {
  return offlineDb.pendingOps
    .where("status")
    .equals("pending")
    .sortBy("createdAt");
}

/**
 * Get count of pending operations.
 */
export async function getPendingOpsCount(): Promise<number> {
  return offlineDb.pendingOps.where("status").equals("pending").count();
}

/**
 * Get count of failed operations.
 */
export async function getFailedOpsCount(): Promise<number> {
  return offlineDb.pendingOps.where("status").equals("failed").count();
}

/**
 * Update operation status.
 */
export async function updateOpStatus(
  id: string,
  status: PendingOperation["status"],
  error?: string,
): Promise<void> {
  const op = await offlineDb.pendingOps.get(id);
  if (!op) {
    return;
  }

  await offlineDb.pendingOps.update(id, {
    status,
    retryCount: status === "pending" ? op.retryCount + 1 : op.retryCount,
    lastError: error,
  });
}

/**
 * Remove a completed operation.
 */
export async function removeOp(id: string): Promise<void> {
  await offlineDb.pendingOps.delete(id);
}

/**
 * Retry all failed operations.
 */
export async function retryFailedOps(): Promise<void> {
  await offlineDb.pendingOps.where("status").equals("failed").modify({
    status: "pending",
    retryCount: 0,
    lastError: undefined,
  });
}

// --- Local Drafts API ---

/**
 * Save a local draft.
 */
export async function saveDraft(
  id: string,
  type: LocalDraft["type"],
  data: unknown,
): Promise<void> {
  const existing = await offlineDb.localDrafts.get(id);
  const now = new Date();

  if (existing) {
    await offlineDb.localDrafts.update(id, {
      data,
      updatedAt: now,
      dirty: true,
    });
  } else {
    await offlineDb.localDrafts.add({
      id,
      type,
      data,
      createdAt: now,
      updatedAt: now,
      dirty: true,
    });
  }
}

/**
 * Get a local draft by ID.
 */
export async function getDraft(id: string): Promise<LocalDraft | undefined> {
  return offlineDb.localDrafts.get(id);
}

/**
 * Delete a local draft.
 */
export async function deleteDraft(id: string): Promise<void> {
  await offlineDb.localDrafts.delete(id);
}

/**
 * Mark a draft as synced.
 */
export async function markDraftSynced(
  id: string,
  serverId: string,
): Promise<void> {
  await offlineDb.localDrafts.update(id, {
    serverId,
    syncedAt: new Date(),
    dirty: false,
  });
}

/**
 * Get all dirty (unsaved) drafts.
 */
export async function getDirtyDrafts(): Promise<LocalDraft[]> {
  return offlineDb.localDrafts.where("dirty").equals(1).toArray();
}

// --- Cached Data API ---

const DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Get cached data, respecting TTL.
 */
export async function getCachedData<T>(key: string): Promise<T | undefined> {
  const cached = await offlineDb.cachedData.get(key);

  if (!cached) {
    return undefined;
  }

  // Return even if expired when offline
  if (cached.expiresAt < new Date() && navigator.onLine) {
    return undefined;
  }

  return cached.data as T;
}

/**
 * Set cached data with TTL.
 */
export async function setCachedData(
  key: string,
  data: unknown,
  ttl: number = DEFAULT_TTL,
): Promise<void> {
  const now = new Date();

  await offlineDb.cachedData.put({
    key,
    data,
    fetchedAt: now,
    expiresAt: new Date(now.getTime() + ttl),
  });
}

/**
 * Delete cached data.
 */
export async function deleteCachedData(key: string): Promise<void> {
  await offlineDb.cachedData.delete(key);
}

/**
 * Clear all expired cache entries.
 */
export async function pruneExpiredCache(): Promise<number> {
  const now = new Date();
  return offlineDb.cachedData.where("expiresAt").below(now).delete();
}

/**
 * Clear all cached data older than a given age.
 */
export async function pruneOldCache(
  maxAgeMs: number = 7 * 24 * 60 * 60 * 1000,
): Promise<number> {
  const cutoff = new Date(Date.now() - maxAgeMs);
  return offlineDb.cachedData.where("fetchedAt").below(cutoff).delete();
}

// --- Storage Management ---

/**
 * Check storage quota and usage.
 */
export async function getStorageInfo(): Promise<{
  usedMB: number;
  quotaMB: number;
  percentUsed: number;
} | null> {
  if (!("storage" in navigator) || !("estimate" in navigator.storage)) {
    return null;
  }

  const { usage, quota } = await navigator.storage.estimate();
  const usedMB = (usage || 0) / 1024 / 1024;
  const quotaMB = (quota || 0) / 1024 / 1024;
  const percentUsed = quotaMB > 0 ? (usedMB / quotaMB) * 100 : 0;

  return { usedMB, quotaMB, percentUsed };
}

/**
 * Request persistent storage to prevent eviction.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!("storage" in navigator) || !("persist" in navigator.storage)) {
    return false;
  }

  return navigator.storage.persist();
}

/**
 * Cleanup storage if approaching quota limit.
 */
export async function cleanupStorageIfNeeded(): Promise<void> {
  const info = await getStorageInfo();
  if (!info) {
    return;
  }

  if (info.percentUsed > 80) {
    logger.warn(
      "[OfflineDB] Storage at",
      info.percentUsed.toFixed(1),
      "%, pruning old cache",
    );
    await pruneOldCache();
    await pruneExpiredCache();
  }
}
