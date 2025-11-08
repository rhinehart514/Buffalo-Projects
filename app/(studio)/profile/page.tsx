"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { ProfileAccountDanger } from "./components/ProfileAccountDanger";
import { ProfileCompletionCard } from "./components/ProfileCompletionCard";
import { ProfileEditDialog } from "./components/ProfileEditDialog";
import { ProfileHeader } from "./components/ProfileHeader";
import { ProfilePreferences } from "./components/ProfilePreferences";
import { ProfileProjectsSection } from "./components/ProfileProjectsSection";
import { ProfileQuickActions } from "./components/ProfileQuickActions";
import { ProfileStats } from "./components/ProfileStats";
import { useProfileStats } from "./hooks/useProfileStats";

import { Button } from "@/components/unified";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

export default function ProfilePage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const updateProfile = useAuthStore((state) => state.updateProfile);
  const { workspaces } = useWorkspaceStore();

  // Profile editing state
  const [isEditing, setIsEditing] = useState(false);

  // Settings state
  const [emailNotifications, setEmailNotifications] = useState<boolean>(true);
  const [mentorMode, setMentorMode] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [mentorSaving, setMentorSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setEmailNotifications(
        user.emailNotifications ?? user.notificationsEnabled ?? true,
      );
      setMentorMode(Boolean(user.isMentor));
    }
  }, [user]);

  const displayName = useMemo(() => {
    if (!user) {
      return "";
    }
    if (user.displayName) {
      return user.displayName;
    }
    if (user.firstName || user.lastName) {
      return [user.firstName, user.lastName].filter(Boolean).join(" ");
    }
    if (user.email) {
      return user.email.split("@")[0] || "";
    }
    return "Anonymous User";
  }, [user]);

  const initials = useMemo(() => {
    if (!user) {
      return "?";
    }
    if (user.firstName && user.lastName) {
      return `${user.firstName[0]}${user.lastName[0]}`.toUpperCase();
    }
    if (user.displayName) {
      const parts = user.displayName.split(" ");
      return parts.length > 1
        ? `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase()
        : parts[0]!.substring(0, 2).toUpperCase();
    }
    if (user.email) {
      return user.email[0]!.toUpperCase();
    }
    return "?";
  }, [user]);

  // BUG FIX: Improved memberSince calculation
  const memberSince = useMemo(() => {
    if (!user?.createdAt) {
      return "Recently";
    }
    try {
      // Handle both Date objects and timestamp strings/numbers
      const createdAt = user.createdAt as unknown;
      const date =
        createdAt instanceof Date
          ? createdAt
          : new Date(createdAt as string | number);

      // Check if date is valid
      if (isNaN(date.getTime())) {
        return "Recently";
      }

      return date.toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      });
    } catch {
      return "Recently";
    }
  }, [user?.createdAt]);

  // Use custom hook for statistics
  const stats = useProfileStats(workspaces, user?.uid);

  const handleSaveProfile = async (updates: Parameters<typeof updateProfile>[0]) => {
    if (!user) {
      return;
    }

    try {
      setSaving(true);
      await updateProfile(updates);
      toast.success("Profile updated successfully");
      setIsEditing(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update profile";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEmailNotifications = async (nextValue: boolean) => {
    if (!user) {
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
      const message =
        error instanceof Error ? error.message : "Unable to update preference";
      toast.error(message);
      setEmailNotifications(
        user.emailNotifications ?? user.notificationsEnabled ?? true,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMentorMode = async (nextValue: boolean) => {
    if (!user) {
      return;
    }

    try {
      setMentorSaving(true);
      setMentorMode(nextValue);
      await updateProfile({ isMentor: nextValue });
      toast.success(nextValue ? "Mentor mode enabled" : "Mentor mode disabled");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to update mentor status";
      toast.error(message);
      setMentorMode(Boolean(user.isMentor));
    } finally {
      setMentorSaving(false);
    }
  };

  // Workspace action handlers
  const handleEditWorkspace = (workspace: Workspace) => {
    router.push(`/project/${workspace.code}`);
  };

  const handleDeleteWorkspace = (workspace: Workspace) => {
    // TODO: Implement delete in workspaceStore
    toast.info(`Delete functionality for ${workspace.projectName} is coming soon.`);
  };

  const handleViewPublicWorkspace = (workspace: Workspace) => {
    if (workspace.slug) {
      window.open(`/p/${workspace.slug}`, "_blank", "noopener,noreferrer");
    }
  };

  const handlePasswordReset = () => {
    // TODO: Implement password reset
    toast.info("Password reset coming soon");
  };

  const handleAccountDelete = () => {
    // TODO: Implement account deletion
    toast.error("Account deletion coming soon");
  };

  // Filter workspaces for current user
  const userWorkspaces = useMemo(
    () => workspaces.filter((w) => w.ownerId === user?.uid),
    [workspaces, user?.uid],
  );

  if (!user && !loading) {
    return (
      <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <h1 className="font-display text-3xl text-foreground">
          Sign in to view your profile
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Your profile shows your Buffalo Projects activity, preferences, and
          connections. Sign in to get started.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            className="rounded-full px-5 text-xs uppercase tracking-[0.24em]"
            onClick={() => router.push("/signin?redirect=/profile")}
          >
            Sign in
          </Button>
          <Button
            variant="secondary"
            className="rounded-full px-5 text-xs uppercase tracking-[0.24em]"
            onClick={() => router.push("/join")}
          >
            Create account
          </Button>
        </div>
      </div>
    );
  }

  if (loading || !user) {
    return (
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header Skeleton */}
        <div className="mb-8 animate-pulse">
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 rounded-full bg-muted" />
            <div className="flex-1 space-y-3">
              <div className="h-6 w-48 rounded bg-muted" />
              <div className="h-4 w-64 rounded bg-muted" />
              <div className="h-4 w-32 rounded bg-muted" />
            </div>
          </div>
        </div>

        {/* Content Skeleton */}
        <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
          {/* Main Content Skeleton */}
          <main className="flex flex-col gap-8">
            {/* Quick Actions Skeleton */}
            <div className="h-32 rounded-lg border border-border bg-card animate-pulse" />

            {/* Stats Grid Skeleton */}
            <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-28 rounded-lg border border-border bg-card animate-pulse"
                />
              ))}
            </div>

            {/* Projects Skeleton */}
            <div className="h-64 rounded-lg border border-border bg-card animate-pulse" />
          </main>

          {/* Sidebar Skeleton */}
          <aside className="flex flex-col gap-6">
            <div className="h-48 rounded-lg border border-border bg-card animate-pulse" />
            <div className="h-40 rounded-lg border border-border bg-card animate-pulse" />
          </aside>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Profile Header - Full Width */}
      <div className="mb-8">
        <ProfileHeader
          displayName={displayName}
          initials={initials}
          email={user.email}
          photoURL={user.photoURL}
          buffaloConnection={user.buffaloConnection}
          memberSince={memberSince}
          bio={user.bio}
          isEditing={isEditing}
          onEditClick={() => setIsEditing(true)}
        />
      </div>

      {/* Edit Profile Form */}
      <ProfileEditDialog
        user={user}
        isOpen={isEditing}
        onClose={() => setIsEditing(false)}
        onSave={handleSaveProfile}
        saving={saving}
      />

      {/* 2-Column Layout: Main Content + Sidebar */}
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        {/* Main Content */}
        <main className="flex flex-col gap-8">
          {/* Quick Actions */}
          <ProfileQuickActions
            hasProjects={stats.projects > 0}
            hasPublicProjects={stats.publicProjects > 0}
          />

          {/* Statistics Cards */}
          <ProfileStats
            projects={stats.projects}
            pivots={stats.pivots}
            publicProjects={stats.publicProjects}
            versions={stats.versions}
            comments={stats.comments}
          />

          {/* Projects Section */}
          <div id="profile-projects">
            <ProfileProjectsSection
              projects={userWorkspaces}
              publicProjectsCount={stats.publicProjects}
              onEdit={handleEditWorkspace}
              onDelete={handleDeleteWorkspace}
              onViewPublic={handleViewPublicWorkspace}
              onCreateNew={() => router.push("/studio/new")}
              onViewPublicProjects={() => router.push("/projects")}
            />
          </div>
        </main>

        {/* Sidebar: Profile Health & Settings */}
        <aside className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          {/* Profile Completion - Only show if incomplete */}
          <ProfileCompletionCard user={user} />

          {/* Preferences - Collapsible */}
          <ProfilePreferences
            emailNotifications={emailNotifications}
            mentorMode={mentorMode}
            onToggleEmail={handleToggleEmailNotifications}
            onToggleMentor={handleToggleMentorMode}
            saving={saving}
            mentorSaving={mentorSaving}
          />

          {/* Account Management */}
          <ProfileAccountDanger
            onPasswordReset={handlePasswordReset}
            onAccountDelete={handleAccountDelete}
          />
        </aside>
      </div>
    </div>
  );
}
