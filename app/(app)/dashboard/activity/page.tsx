"use client";

import { Card, CardContent } from "@/components/unified";
import { Bell } from "@/icons";
import { useAuthStore } from "@/stores/authStore";

export const dynamic = "force-dynamic";

/**
 * Activity Page
 *
 * Shows notifications, project updates, and activity feed.
 * Part of the unified dashboard experience.
 *
 * TODO: Expand beyond just notifications to include:
 * - Recent comments on your projects
 * - Updates from projects you follow
 * - Community highlights
 */
export default function ActivityPage() {
  const user = useAuthStore((state) => state.user);

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-foreground">Activity</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Stay updated on your projects and community activity
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-start gap-4">
              <div className="rounded-full bg-primary/10 p-3">
                <Bell className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <h2 className="text-lg font-semibold text-foreground">
                  Notifications
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Comments, mentions, and updates on your projects
                </p>
                <div className="mt-6">
                  {/* TODO: Create an inline notification list component */}
                  <p className="text-sm text-muted-foreground">
                    Notification feed coming soon. Use the notification bell in
                    the header to view your notifications.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* TODO: Add more activity sections */}
        {/*
        <Card className="mt-6">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-foreground">Recent Updates</h2>
            <p className="text-sm text-muted-foreground">From projects you follow</p>
          </CardContent>
        </Card>
        */}
      </div>
    </div>
  );
}
