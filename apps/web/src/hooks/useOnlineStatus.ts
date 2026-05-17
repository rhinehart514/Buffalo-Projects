"use client";

import { useState, useEffect, useCallback } from "react";

import { processQueue } from "@/lib/syncManager";
import { logger } from "@/utils/logger";

/**
 * Hook for tracking online/offline status.
 *
 * Automatically triggers sync when coming back online.
 *
 * Usage:
 * ```tsx
 * const isOnline = useOnlineStatus();
 *
 * if (!isOnline) {
 *   return <OfflineBanner />;
 * }
 * ```
 */
export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      // Trigger sync when back online
      processQueue().catch((error) => {
        logger.error("[useOnlineStatus] Sync on reconnect failed:", error);
      });
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  return isOnline;
}

/**
 * Hook for more detailed online status with manual sync trigger.
 */
export function useOnlineStatusWithSync() {
  const isOnline = useOnlineStatus();
  const [lastOnlineAt, setLastOnlineAt] = useState<Date | null>(null);

  useEffect(() => {
    if (isOnline) {
      setLastOnlineAt(new Date());
    }
  }, [isOnline]);

  const triggerSync = useCallback(async () => {
    if (!isOnline) {
      return;
    }
    await processQueue();
  }, [isOnline]);

  return {
    isOnline,
    lastOnlineAt,
    triggerSync,
  };
}
