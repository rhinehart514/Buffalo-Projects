import {
  offlineDb,
  getPendingOps,
  updateOpStatus,
  removeOp,
  type PendingOperation,
} from "./offlineDb";

import { logger } from "@/utils/logger";

const MAX_RETRIES = 3;
const SYNC_TAG = "buffalo-sync";

/**
 * API endpoints for each resource type.
 */
const ENDPOINTS: Record<
  PendingOperation["resource"],
  {
    create: string;
    update: (id: string) => string;
    delete: (id: string) => string;
  }
> = {
  workEntry: {
    create: "/api/builder/me/workEntries",
    update: (id) => `/api/builder/me/workEntries/${id}`,
    delete: (id) => `/api/builder/me/workEntries/${id}`,
  },
  milestone: {
    create: "/api/builder/me/milestones",
    update: (id) => `/api/builder/me/milestones/${id}`,
    delete: (id) => `/api/builder/me/milestones/${id}`,
  },
  metric: {
    create: "/api/builder/me/metrics",
    update: (id) => `/api/builder/me/metrics/${id}`,
    delete: (id) => `/api/builder/me/metrics/${id}`,
  },
  project: {
    create: "/api/builder/me/projects",
    update: (id) => `/api/builder/me/projects/${id}`,
    delete: (id) => `/api/builder/me/projects/${id}`,
  },
};

/**
 * Sync status for UI consumption.
 */
export interface SyncStatus {
  isSyncing: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncAt: Date | null;
  lastError: string | null;
}

let syncStatus: SyncStatus = {
  isSyncing: false,
  pendingCount: 0,
  failedCount: 0,
  lastSyncAt: null,
  lastError: null,
};

const statusListeners: Set<(status: SyncStatus) => void> = new Set();

/**
 * Subscribe to sync status updates.
 */
export function subscribeSyncStatus(
  listener: (status: SyncStatus) => void,
): () => void {
  statusListeners.add(listener);
  listener(syncStatus);
  return () => statusListeners.delete(listener);
}

function updateSyncStatus(updates: Partial<SyncStatus>): void {
  syncStatus = { ...syncStatus, ...updates };
  statusListeners.forEach((listener) => listener(syncStatus));
}

/**
 * Request a background sync via the service worker.
 */
export async function requestSync(): Promise<void> {
  if (
    "serviceWorker" in navigator &&
    "sync" in (window as unknown as { sync: unknown })
  ) {
    try {
      const registration = await navigator.serviceWorker.ready;
      // Type assertion for Background Sync API
      await (
        registration as ServiceWorkerRegistration & {
          sync: { register: (tag: string) => Promise<void> };
        }
      ).sync.register(SYNC_TAG);
    } catch {
      // Background sync not available, sync immediately
      await processQueue();
    }
  } else {
    // Fallback: process immediately
    await processQueue();
  }
}

/**
 * Process the pending operations queue.
 */
export async function processQueue(): Promise<void> {
  if (!navigator.onLine) {
    return;
  }

  if (syncStatus.isSyncing) {
    return;
  }

  updateSyncStatus({ isSyncing: true, lastError: null });

  try {
    const pending = await getPendingOps();
    updateSyncStatus({ pendingCount: pending.length });

    for (const op of pending) {
      try {
        await updateOpStatus(op.id, "syncing");
        await syncOperation(op);
        await removeOp(op.id);
        updateSyncStatus({ pendingCount: (await getPendingOps()).length });
      } catch (error) {
        const errorMessage =
          error instanceof Error ? error.message : "Unknown error";
        logger.error("[SyncManager] Operation failed:", op.id, errorMessage);

        if (op.retryCount >= MAX_RETRIES - 1) {
          await updateOpStatus(op.id, "failed", errorMessage);
        } else {
          await updateOpStatus(op.id, "pending", errorMessage);
        }
      }
    }

    const failedCount = await offlineDb.pendingOps
      .where("status")
      .equals("failed")
      .count();
    updateSyncStatus({
      isSyncing: false,
      lastSyncAt: new Date(),
      failedCount,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Sync failed";
    updateSyncStatus({
      isSyncing: false,
      lastError: errorMessage,
    });
    logger.error("[SyncManager] Sync error:", error);
  }
}

/**
 * Execute a single sync operation.
 */
async function syncOperation(op: PendingOperation): Promise<void> {
  const endpoint = ENDPOINTS[op.resource];
  if (!endpoint) {
    throw new Error(`Unknown resource type: ${op.resource}`);
  }

  const payload = op.payload as Record<string, unknown>;

  switch (op.type) {
    case "create": {
      const response = await fetch(endpoint.create, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`Create failed: ${response.status}`);
      }
      break;
    }
    case "update": {
      const id = payload["id"] as string;
      if (!id) {
        throw new Error("Update requires payload.id");
      }
      const response = await fetch(endpoint.update(id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        throw new Error(`Update failed: ${response.status}`);
      }
      break;
    }
    case "delete": {
      const id = payload["id"] as string;
      if (!id) {
        throw new Error("Delete requires payload.id");
      }
      const response = await fetch(endpoint.delete(id), {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(`Delete failed: ${response.status}`);
      }
      break;
    }
  }
}

/**
 * Initialize sync manager - call on app startup.
 */
export async function initSyncManager(): Promise<void> {
  // Update initial counts
  const pendingCount = await offlineDb.pendingOps
    .where("status")
    .equals("pending")
    .count();
  const failedCount = await offlineDb.pendingOps
    .where("status")
    .equals("failed")
    .count();
  updateSyncStatus({ pendingCount, failedCount });

  // Listen for service worker messages
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener(
      "message",
      (event: MessageEvent<{ type?: string }>) => {
        if (event.data?.type === "PROCESS_SYNC_QUEUE") {
          void processQueue();
        }
      },
    );
  }

  // Process queue if online
  if (navigator.onLine) {
    await processQueue();
  }
}

/**
 * Get current sync status.
 */
export function getSyncStatus(): SyncStatus {
  return syncStatus;
}
