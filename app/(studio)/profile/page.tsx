"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAuthStore } from "@/stores/authStore";

export default function ProfileSettingsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const updateProfile = useAuthStore((state) => state.updateProfile);

  const [emailNotifications, setEmailNotifications] = useState<boolean>(
    user?.emailNotifications ?? user?.notificationsEnabled ?? true,
  );
  const [mentorMode, setMentorMode] = useState<boolean>(Boolean(user?.isMentor));
  const [saving, setSaving] = useState(false);
  const [mentorSaving, setMentorSaving] = useState(false);

  useEffect(() => {
    setEmailNotifications(
      user?.emailNotifications ?? user?.notificationsEnabled ?? true,
    );
    setMentorMode(Boolean(user?.isMentor));
  }, [user?.emailNotifications, user?.notificationsEnabled, user?.isMentor]);

  const userName = useMemo(() => {
    if (!user) {
      return "";
    }

    if (user.displayName) {
      return user.displayName;
    }

    if (user.email) {
      return user.email.split("@")[0] ?? "";
    }

    return "";
  }, [user]);

  const handleToggleEmailNotifications = async (nextValue: boolean) => {
    if (!user) {
      router.push("/signin?redirect=/profile");
      return;
    }

    try {
      setSaving(true);
      setEmailNotifications(nextValue);
      await updateProfile({
        emailNotifications: nextValue,
        notificationsEnabled: nextValue,
      });
      toast.success(
        nextValue
          ? "Email notifications enabled"
          : "Email notifications disabled",
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unable to update preference";
      toast.error(reason);
      setEmailNotifications(
        user.emailNotifications ?? user.notificationsEnabled ?? true,
      );
    } finally {
      setSaving(false);
    }
  };

  if (!user && !loading) {
    return (
      <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <h1 className="font-display text-3xl text-foreground">Sign in to manage your profile</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Profile preferences are available once you join Buffalo Projects. Sign in to enable email alerts, mentor mode, and more.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            className="rounded-full px-5 text-xs uppercase tracking-[0.24em]"
            onClick={() => {
              router.push("/signin?redirect=/profile");
            }}
          >
            Sign in
          </Button>
          <Button
            variant="outline"
            className="rounded-full px-5 text-xs uppercase tracking-[0.24em]"
            onClick={() => {
              router.push("/signup");
            }}
          >
            Create account
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8">
      <header className="space-y-2">
        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
          Profile
        </p>
        <h1 className="font-display text-3xl text-foreground sm:text-4xl">
          Profile preferences
        </h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Tune how Buffalo Projects keeps you in the loop. Control mentor visibility and email alerts for new comments and mentions.
        </p>
      </header>

      <Card className="rounded-3xl border-white/10 bg-white/[0.04]">
        <CardHeader>
          <CardTitle className="text-xl text-foreground">Mentor mode</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            {mentorMode
              ? "Mentor tools are enabled for your account."
              : "Enable mentor mode to triage projects and leave guided feedback."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b0d0f]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Label htmlFor="mentor-mode" className="text-sm font-medium text-foreground">
                Mentor mode access
              </Label>
              <p className="text-xs text-muted-foreground">
                Toggle on to unlock the mentor dashboard, shortlist tools, and mentorship notifications.
              </p>
            </div>
            <Switch
              id="mentor-mode"
              checked={mentorMode}
              disabled={mentorSaving}
              onCheckedChange={(next) => {
                if (!user) {
                  router.push("/signin?redirect=/profile");
                  return;
                }
                setMentorSaving(true);
                setMentorMode(next);
                void updateProfile({ isMentor: next })
                  .then(() => {
                    toast.success(
                      next
                        ? "Mentor mode enabled"
                        : "Mentor mode disabled",
                    );
                  })
                  .catch((error) => {
                    const reason =
                      error instanceof Error
                        ? error.message
                        : "Unable to update mentor status";
                    toast.error(reason);
                    setMentorMode(Boolean(user?.isMentor));
                  })
                  .finally(() => {
                    setMentorSaving(false);
                  });
              }}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Mentor mode is optional. When disabled, your account behaves like a builder-only profile and mentor tools are hidden from navigation.
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border-white/10 bg-white/[0.04]">
        <CardHeader>
          <CardTitle className="text-xl text-foreground">Email alerts</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            {userName ? `${userName} receives email when new feedback arrives.` : "Manage comment activity emails."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b0d0f]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Label htmlFor="email-alerts" className="text-sm font-medium text-foreground">
                Comment alerts
              </Label>
              <p className="text-xs text-muted-foreground">
                Get an email when someone comments on your project or mentions you in public feedback.
              </p>
            </div>
            <Switch
              id="email-alerts"
              checked={emailNotifications}
              disabled={saving}
              onCheckedChange={(next) => {
                void handleToggleEmailNotifications(next);
              }}
            />
          </div>

          <p className="text-xs text-muted-foreground">
            Emails are sent from Buffalo Projects with quick links to your project pages. You can opt out anytime. Updating this toggle also controls in-app email preferences.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
