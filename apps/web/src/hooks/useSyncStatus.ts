"use client";

import { useState, useEffect } from "react";

import { retryFailedOps } from "@/lib/offlineDb";
import {
  subscribeSyncStatus,
  getSyncStatus,
  processQueue,
  type SyncStatus,
} from "@/lib/syncManager";

/**
 * Hook for tracking sync status.
 *
 * Usage:
 * ```tsx
 * const { pendingCount, failedCount, isSyncing, retryFailed } = useSyncStatus();
 *
 * if (failedCount > 0) {
 *   return <button onClick={retryFailed}>Retry {failedCount} failed</button>;
 * }
 * ```
 */
export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>(getSyncStatus);

  useEffect(() => {
    return subscribeSyncStatus(setStatus);
  }, []);

  const retryFailed = async () => {
    await retryFailedOps();
    await processQueue();
  };

  const triggerSync = async () => {
    await processQueue();
  };

  return {
    ...status,
    retryFailed,
    triggerSync,
  };
}
