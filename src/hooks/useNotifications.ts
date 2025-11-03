import { useCallback, useEffect, useMemo, useState } from "react";

import { isFirebaseConfigured } from "@/services/firebase";
import { notificationService } from "@/services/notificationService";
import type { Notification } from "@/types";

export interface UseNotificationsResult {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

export function useNotifications(userId?: string | null): UseNotificationsResult {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId || !isFirebaseConfigured) {
      setNotifications([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = notificationService.subscribeToNotifications(
      userId,
      (incoming) => {
        setNotifications(incoming);
        setLoading(false);
      },
    );

    return () => {
      unsubscribe();
    };
  }, [userId]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.read).length,
    [notifications],
  );

  const markAsRead = useCallback(
    async (notificationId: string) => {
      await notificationService.markAsRead(notificationId);
    },
    [],
  );

  const markAllAsRead = useCallback(async () => {
    if (!userId) {
      return;
    }
    await notificationService.markAllAsRead(userId);
  }, [userId]);

  return {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
  };
}
