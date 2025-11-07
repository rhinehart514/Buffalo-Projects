"use client";
import { Camera, Mail, MapPin, Briefcase, Calendar, TrendingUp, MessageSquare, FileText, Award } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { WorkspaceList } from "@/components/workspace/WorkspaceList";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/unified";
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
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [bio, setBio] = useState("");
  const [buffaloConnection, setBuffaloConnection] = useState("");

  // Settings state
  const [emailNotifications, setEmailNotifications] = useState<boolean>(true);
  const [mentorMode, setMentorMode] = useState<boolean>(false);
  const [saving, setSaving] = useState(false);
  const [mentorSaving, setMentorSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFirstName(user.firstName || "");
      setLastName(user.lastName || "");
      setBio(user.bio || "");
      setBuffaloConnection(user.buffaloConnection || "");
      setEmailNotifications(user.emailNotifications ?? user.notificationsEnabled ?? true);
      setMentorMode(Boolean(user.isMentor));
    }
  }, [user]);

  const displayName = useMemo(() => {
    if (!user) {return "";}
    if (user.displayName) {return user.displayName;}
    if (user.firstName || user.lastName) {
      return [user.firstName, user.lastName].filter(Boolean).join(" ");
    }
    if (user.email) {return user.email.split("@")[0] || "";}
    return "Anonymous User";
  }, [user]);

  const initials = useMemo(() => {
    if (!user) {return "?";}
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

  // Calculate statistics
  const stats = useMemo(() => {
    const userWorkspaces = workspaces.filter((w) => w.ownerId === user?.uid);
    const publicProjects = userWorkspaces.filter((w) => w.isPublic).length;
    const totalPivots = userWorkspaces.reduce((acc, w) => acc + (w.pivots?.length || 0), 0);
    const totalVersions = userWorkspaces.reduce((acc, w) => acc + (w.versions?.length || 0), 0);

    return {
      projects: userWorkspaces.length,
      publicProjects,
      pivots: totalPivots,
      versions: totalVersions,
      // Comments will be added when we have comment service integrated
      comments: 0,
    };
  }, [workspaces, user?.uid]);

  const memberSince = useMemo(() => {
    if (!user?.createdAt) {return "Recently";}
    try {
      const date = new Date(user.createdAt);
      return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    } catch {
      return "Recently";
    }
  }, [user?.createdAt]);

  const handleSaveProfile = async () => {
    if (!user) {return;}

    try {
      setSaving(true);
      const updates: Parameters<typeof updateProfile>[0] = {
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        bio: bio.trim() || undefined,
        buffaloConnection: buffaloConnection.trim() || undefined,
      };

      // Update displayName if first/last name changed
      if (updates.firstName || updates.lastName) {
        updates.displayName = [updates.firstName, updates.lastName].filter(Boolean).join(" ");
      }

      await updateProfile(updates);
      toast.success("Profile updated successfully");
      setIsEditing(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update profile";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEmailNotifications = async (nextValue: boolean) => {
    if (!user) {return;}

    try {
      setSaving(true);
      setEmailNotifications(nextValue);
      await updateProfile({
        emailNotifications: nextValue,
        notificationsEnabled: nextValue,
      });
      toast.success(
        nextValue ? "Email notifications enabled" : "Email notifications disabled"
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update preference";
      toast.error(message);
      setEmailNotifications(user.emailNotifications ?? user.notificationsEnabled ?? true);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMentorMode = async (nextValue: boolean) => {
    if (!user) {return;}

    try {
      setMentorSaving(true);
      setMentorMode(nextValue);
      await updateProfile({ isMentor: nextValue });
      toast.success(nextValue ? "Mentor mode enabled" : "Mentor mode disabled");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update mentor status";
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

  const handleDeleteWorkspace = async (workspace: Workspace) => {
    if (!confirm(`Are you sure you want to delete "${workspace.projectName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      // TODO: Implement delete in workspaceStore
      toast.info("Delete functionality coming soon");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to delete project";
      toast.error(message);
    }
  };

  const handleViewPublicWorkspace = (workspace: Workspace) => {
    if (workspace.slug) {
      window.open(`/p/${workspace.slug}`, "_blank", "noopener,noreferrer");
    }
  };

  // Filter workspaces for current user
  const userWorkspaces = useMemo(
    () => workspaces.filter((w) => w.ownerId === user?.uid),
    [workspaces, user?.uid]
  );

  if (!user && !loading) {
    return (
      <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center gap-4 px-4 py-24 text-center">
        <h1 className="font-display text-3xl text-foreground">Sign in to view your profile</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Your profile shows your Buffalo Projects activity, preferences, and connections. Sign in to get started.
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
      <div className="mx-auto flex h-full max-w-4xl items-center justify-center px-4 py-24">
        <div className="text-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8">
      {/* Header with Profile Info */}
      <div className="space-y-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-6">
            {/* Avatar */}
            <div className="relative">
              <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 text-3xl font-bold text-white">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    className="h-full w-full rounded-2xl object-cover"
                  />
                ) : (
                  initials
                )}
              </div>
              {/* Future: Add photo upload button */}
              <button
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground opacity-0 transition-opacity hover:opacity-100"
                title="Change photo (coming soon)"
                disabled
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>

            {/* Name and info */}
            <div className="flex flex-col justify-center space-y-2">
              <h1 className="font-display text-3xl font-bold text-foreground">{displayName}</h1>
              <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
                {user.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-4 w-4" />
                    {user.email}
                  </div>
                )}
                {buffaloConnection && (
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" />
                    {buffaloConnection}
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4" />
                  Member since {memberSince}
                </div>
              </div>
            </div>
          </div>

          {/* Edit Button */}
          {!isEditing && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsEditing(true)}
              className="w-full sm:w-auto"
            >
              Edit Profile
            </Button>
          )}
        </div>

        {/* Bio */}
        {!isEditing && bio && (
          <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">{bio}</p>
        )}
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Card className="rounded-2xl border-white/10 bg-white/[0.02]">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <FileText className="h-6 w-6 text-blue-400 mb-2" />
            <div className="text-3xl font-bold text-foreground">{stats.projects}</div>
            <div className="text-xs text-muted-foreground">Projects</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-white/10 bg-white/[0.02]">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <TrendingUp className="h-6 w-6 text-purple-400 mb-2" />
            <div className="text-3xl font-bold text-foreground">{stats.pivots}</div>
            <div className="text-xs text-muted-foreground">Pivots</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-white/10 bg-white/[0.02]">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <Award className="h-6 w-6 text-green-400 mb-2" />
            <div className="text-3xl font-bold text-foreground">{stats.publicProjects}</div>
            <div className="text-xs text-muted-foreground">Public</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-white/10 bg-white/[0.02]">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <Briefcase className="h-6 w-6 text-orange-400 mb-2" />
            <div className="text-3xl font-bold text-foreground">{stats.versions}</div>
            <div className="text-xs text-muted-foreground">Versions</div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-white/10 bg-white/[0.02] opacity-50">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center">
            <MessageSquare className="h-6 w-6 text-pink-400 mb-2" />
            <div className="text-3xl font-bold text-foreground">-</div>
            <div className="text-xs text-muted-foreground">Comments</div>
          </CardContent>
        </Card>
      </div>

      {/* Edit Profile Form */}
      {isEditing && (
        <Card className="rounded-3xl border-white/10 bg-white/[0.04]">
          <CardHeader>
            <CardTitle className="text-xl text-foreground">Edit Profile</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              Update your personal information and Buffalo connection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">First Name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Enter first name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last Name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter last name"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell us about yourself..."
                rows={4}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground">
                Brief description about yourself and your entrepreneurial journey
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="buffaloConnection">Buffalo Connection</Label>
              <Input
                id="buffaloConnection"
                value={buffaloConnection}
                onChange={(e) => setBuffaloConnection(e.target.value)}
                placeholder="e.g., UB Student, Local Founder, Canisius Alumni"
              />
              <p className="text-xs text-muted-foreground">
                Your connection to the Buffalo entrepreneurship community
              </p>
            </div>

            <div className="flex gap-3">
              <Button onClick={() => { void handleSaveProfile(); }} disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setIsEditing(false);
                  // Reset form to current user values
                  setFirstName(user.firstName || "");
                  setLastName(user.lastName || "");
                  setBio(user.bio || "");
                  setBuffaloConnection(user.buffaloConnection || "");
                }}
                disabled={saving}
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preferences */}
      <Card className="rounded-3xl border-white/10 bg-white/[0.04]">
        <CardHeader>
          <CardTitle className="text-xl text-foreground">Preferences</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Manage your account settings and notification preferences
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Mentor Mode */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b0d0f]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Label htmlFor="mentor-mode" className="text-sm font-medium text-foreground">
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
              onCheckedChange={(v) => { void handleToggleMentorMode(v); }}
            />
          </div>

          {/* Email Notifications */}
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b0d0f]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <Label htmlFor="email-alerts" className="text-sm font-medium text-foreground">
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
              onCheckedChange={(v) => { void handleToggleEmailNotifications(v); }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Account Management */}
      <Card className="rounded-3xl border-white/10 bg-white/[0.04]">
        <CardHeader>
          <CardTitle className="text-xl text-foreground">Account Management</CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            Manage your account security and data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-[#0b0d0f]/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="text-sm font-medium text-foreground">Password</div>
              <p className="text-xs text-muted-foreground">
                Reset your password via email
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                // TODO: Implement password reset
                toast.info("Password reset coming soon");
              }}
            >
              Reset Password
            </Button>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-red-900/20 bg-red-950/20 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <div className="text-sm font-medium text-red-400">Danger Zone</div>
              <p className="text-xs text-muted-foreground">
                Permanently delete your account and all associated data
              </p>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                // TODO: Implement account deletion
                toast.error("Account deletion coming soon");
              }}
            >
              Delete Account
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Workspaces Section */}
      <div className="space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              My Projects
            </h2>
            <p className="text-sm text-muted-foreground">
              {userWorkspaces.length === 0
                ? "You haven't created any projects yet"
                : `${userWorkspaces.length} ${userWorkspaces.length === 1 ? "project" : "projects"}`}
            </p>
          </div>

          {/* Quick Actions */}
          {userWorkspaces.length > 0 && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => router.push("/workspace/new")}
                className="rounded-full"
              >
                Add Project
              </Button>
              {stats.publicProjects > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => router.push("/projects")}
                  className="rounded-full"
                >
                  View Public Projects
                </Button>
              )}
            </div>
          )}
        </div>

        <WorkspaceList
          workspaces={userWorkspaces}
          onEdit={handleEditWorkspace}
          onDelete={handleDeleteWorkspace}
          onViewPublic={handleViewPublicWorkspace}
          showCreateButton={true}
        />
      </div>
    </div>
  );
}
