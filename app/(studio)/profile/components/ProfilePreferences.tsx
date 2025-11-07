"use client";

import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/unified";

interface ProfilePreferencesProps {
  emailNotifications: boolean;
  mentorMode: boolean;
  onToggleEmail: (value: boolean) => Promise<void>;
  onToggleMentor: (value: boolean) => Promise<void>;
  saving?: boolean;
  mentorSaving?: boolean;
}

export function ProfilePreferences({
  emailNotifications,
  mentorMode,
  onToggleEmail,
  onToggleMentor,
  saving = false,
  mentorSaving = false,
}: ProfilePreferencesProps) {
  return (
    <Card className="rounded-lg border border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg text-foreground">Preferences</CardTitle>
        <CardDescription className="text-xs text-muted-foreground">
          Manage your account settings and notification preferences
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Mentor Mode */}
        <div className="flex flex-col gap-2 rounded border border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <Label
              htmlFor="mentor-mode"
              className="text-sm font-medium text-foreground"
            >
              Mentor mode
            </Label>
            <p className="text-xs text-muted-foreground">
              Access mentor dashboard and provide feedback to Buffalo builders
            </p>
          </div>
          <Switch
            id="mentor-mode"
            checked={mentorMode}
            disabled={mentorSaving}
            onCheckedChange={(v) => {
              void onToggleMentor(v);
            }}
          />
        </div>

        {/* Email Notifications */}
        <div className="flex flex-col gap-2 rounded border border-border bg-background/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <Label
              htmlFor="email-alerts"
              className="text-sm font-medium text-foreground"
            >
              Email notifications
            </Label>
            <p className="text-xs text-muted-foreground">
              Receive emails for comments, mentions, and project activity
            </p>
          </div>
          <Switch
            id="email-alerts"
            checked={emailNotifications}
            disabled={saving}
            onCheckedChange={(v) => {
              void onToggleEmail(v);
            }}
          />
        </div>
      </CardContent>
    </Card>
  );
}
