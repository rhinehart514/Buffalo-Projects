"use client";

import { formatDistanceToNow } from "date-fns";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from "@/components/unified";
import { useNotifications } from "@/hooks/useNotifications";
import { AtSign, Bell, CheckCircle2, MessageCircle, Users } from "@/icons";
import {
  blurIn,
  scaleIn,
  smoothTransition,
  staggerContainer,
  staggerItem,
} from "@/lib/animations";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import type { Notification, NotificationType } from "@/types";

export const dynamic = "force-dynamic";

/**
 * Activity Page
 *
 * Shows notifications, project updates, and activity feed.
 * Part of the unified dashboard experience.
 */

const NOTIFICATION_ICONS: Record<NotificationType, typeof MessageCircle> = {
  comment: MessageCircle,
  mention: AtSign,
  intro: Users,
};

const NOTIFICATION_COLORS: Record<NotificationType, string> = {
  comment: "text-blue-500 bg-blue-500/10",
  mention: "text-purple-500 bg-purple-500/10",
  intro: "text-green-500 bg-green-500/10",
};

interface NotificationItemProps {
  notification: Notification;
  onNavigate: (notificationId: string, link?: string) => Promise<void>;
}

function NotificationItem({ notification, onNavigate }: NotificationItemProps) {
  const Icon = NOTIFICATION_ICONS[notification.type] || Bell;
  const colorClass =
    NOTIFICATION_COLORS[notification.type] || "text-muted-foreground bg-muted";

  const timestamp = notification.createdAt
    ? formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })
    : "Just now";

  return (
    <motion.button
      onClick={() => void onNavigate(notification.id, notification.link)}
      // Press feedback - users feel IN CONTROL
      whileHover={{ backgroundColor: "rgba(255,255,255,0.03)" }}
      whileTap={{ scale: 0.995 }}
      transition={{ duration: 0.15 }}
      className={cn(
        "w-full text-left p-4 rounded-lg transition-colors",
        "focus:outline-none focus:ring-2 focus:ring-primary/20",
        !notification.read && "bg-primary/5 border-l-2 border-l-primary",
      )}
    >
      <div className="flex gap-3">
        <motion.div
          className={cn("rounded-full p-2 shrink-0", colorClass)}
          // Icon entrance animation
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.2, delay: 0.1 }}
        >
          <Icon className="h-4 w-4" />
        </motion.div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p
              className={cn(
                "text-sm",
                !notification.read
                  ? "font-medium text-foreground"
                  : "text-muted-foreground",
              )}
            >
              <span className="font-semibold">{notification.actorName}</span>{" "}
              {notification.message}
            </p>
            {!notification.read && (
              <motion.span
                className="shrink-0 h-2 w-2 rounded-full bg-primary mt-1.5"
                // Pulse for unread indicator
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            )}
          </div>
          <div className="flex items-center gap-2 mt-1">
            {notification.projectName && (
              <span className="text-xs text-muted-foreground truncate">
                {notification.projectName}
              </span>
            )}
            <span className="text-xs text-muted-foreground/60">
              {timestamp}
            </span>
          </div>
        </div>
      </div>
    </motion.button>
  );
}

function NotificationSkeleton() {
  return (
    <div className="p-4">
      <div className="flex gap-3">
        <Skeleton className="h-8 w-8 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
    </div>
  );
}

export default function ActivityPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } =
    useNotifications(user?.uid);

  const handleNavigate = useCallback(
    async (notificationId: string, link?: string) => {
      await markAsRead(notificationId);
      if (link) {
        router.push(link);
      }
    },
    [markAsRead, router],
  );

  if (!user) {
    return null;
  }

  const hasNotifications = notifications.length > 0;

  return (
    <div className="min-h-screen bg-background">
      {/* Page entrance animation - blurIn for premium feel */}
      <motion.div
        variants={blurIn}
        initial="initial"
        animate="animate"
        transition={smoothTransition}
        className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8"
      >
        {/* Header with staggered entrance */}
        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="mb-8 flex items-start justify-between"
        >
          <motion.div variants={staggerItem}>
            <h1 className="text-3xl font-bold text-foreground">Activity</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Comments, mentions, and updates on your projects
            </p>
          </motion.div>
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
              >
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void markAllAsRead()}
                  className="shrink-0"
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Mark all read
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Stats bar - animated */}
        <AnimatePresence>
          {hasNotifications && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="mb-6 flex items-center gap-4 text-sm text-muted-foreground"
            >
              <span>
                <strong className="text-foreground">
                  {notifications.length}
                </strong>{" "}
                notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-primary">
                  <strong>{unreadCount}</strong> unread
                </span>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Notification List */}
        <motion.div variants={staggerItem}>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-lg">Recent Activity</CardTitle>
              </div>
              <CardDescription>
                Stay updated on your projects and community interactions
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {loading ? (
                <div className="divide-y">
                  <NotificationSkeleton />
                  <NotificationSkeleton />
                  <NotificationSkeleton />
                </div>
              ) : hasNotifications ? (
                <motion.div
                  variants={staggerContainer}
                  initial="initial"
                  animate="animate"
                  className="divide-y"
                >
                  {notifications.map((notification, index) => (
                    <motion.div
                      key={notification.id}
                      variants={staggerItem}
                      custom={index}
                    >
                      <NotificationItem
                        notification={notification}
                        onNavigate={handleNavigate}
                      />
                    </motion.div>
                  ))}
                </motion.div>
              ) : (
                /* Empty State - Animated */
                <motion.div
                  variants={scaleIn}
                  initial="initial"
                  animate="animate"
                  transition={smoothTransition}
                  className="py-12 text-center"
                >
                  <motion.div
                    className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted"
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{
                      type: "spring",
                      stiffness: 300,
                      damping: 20,
                      delay: 0.1,
                    }}
                  >
                    <Bell className="h-6 w-6 text-muted-foreground" />
                  </motion.div>
                  <h3 className="text-lg font-medium text-foreground">
                    All caught up
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground max-w-sm mx-auto">
                    When someone comments on your projects or mentions you, it
                    will show up here.
                  </p>
                </motion.div>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {/* Tips section - staggered entrance */}
        <motion.div
          variants={staggerItem}
          initial="initial"
          animate="animate"
          transition={{ delay: 0.3 }}
          className="mt-6 rounded-lg border border-dashed p-4"
        >
          <h3 className="text-sm font-medium text-foreground mb-2">
            Get more activity
          </h3>
          <motion.ul
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="text-sm text-muted-foreground space-y-1"
          >
            <motion.li variants={staggerItem}>
              <span className="mr-2">1.</span>
              Publish your projects to the community gallery
            </motion.li>
            <motion.li variants={staggerItem}>
              <span className="mr-2">2.</span>
              Comment on other builders&apos; projects to start conversations
            </motion.li>
            <motion.li variants={staggerItem}>
              <span className="mr-2">3.</span>
              Add Give and Asks to help others find and help you
            </motion.li>
          </motion.ul>
        </motion.div>
      </motion.div>
    </div>
  );
}
