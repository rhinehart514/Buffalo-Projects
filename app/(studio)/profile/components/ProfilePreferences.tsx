"use client";

import { ChevronDown, Settings } from "lucide-react";
import { useState } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  Switch,
} from "@/components/unified";
import { cn } from "@/lib/utils";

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
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <Card variant="default" padding="md">
      <CardHeader
        className="cursor-pointer select-none transition-colors hover:bg-accent/5"
        onClick={() => setIsExpanded(!isExpanded)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsExpanded(!isExpanded);
          }
        }}
        aria-expanded={isExpanded}
        aria-controls="preferences-content"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-muted-foreground" />
            <CardTitle>
              Preferences
            </CardTitle>
          </div>
          <ChevronDown
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform duration-200",
              isExpanded && "rotate-180",
            )}
          />
        </div>
        <CardDescription>
          Manage your account settings and notification preferences
        </CardDescription>
      </CardHeader>

      {isExpanded && (
        <CardContent id="preferences-content" className="space-y-6 animate-in slide-in-from-top-2 duration-200">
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
      )}
    </Card>
  );
}
