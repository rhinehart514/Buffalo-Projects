"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Skeleton,
  Badge,
} from "@/components/unified";
import {
  Plus,
  Users,
  Copy,
  ExternalLink,
  Loader2,
  ShieldCheck,
  AlertCircle,
  Lock,
} from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import type { EdWorkspace, EducatorVerification } from "@/types";

export default function WorkspacesPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const [ownedWorkspaces, setOwnedWorkspaces] = useState<EdWorkspace[]>([]);
  const [enrolledWorkspaces, setEnrolledWorkspaces] = useState<EdWorkspace[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState("");
  const [newWorkspaceDescription, setNewWorkspaceDescription] = useState("");
  const [newWorkspaceSemester, setNewWorkspaceSemester] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [verification, setVerification] = useState<EducatorVerification | null>(
    null,
  );

  useEffect(() => {
    const loadWorkspaces = async () => {
      if (!user?.uid) {
        return;
      }

      try {
        // Use API routes for all data fetching
        const [workspacesRes, verificationRes] = await Promise.all([
          fetch("/api/educator/workspace"),
          fetch(`/api/educator/verify/status?userId=${user.uid}`),
        ]);

        if (workspacesRes.ok) {
          const workspacesData = (await workspacesRes.json()) as {
            owned?: EdWorkspace[];
            enrolled?: EdWorkspace[];
          };
          setOwnedWorkspaces(workspacesData.owned ?? []);
          setEnrolledWorkspaces(workspacesData.enrolled ?? []);
        }

        if (verificationRes.ok) {
          const verificationData = (await verificationRes.json()) as {
            verification?: EducatorVerification;
          };
          setVerification(verificationData.verification ?? null);
        }
      } catch (error) {
        console.error("Failed to load workspaces:", error);
        toast.error("Failed to load workspaces");
      } finally {
        setLoading(false);
      }
    };

    if (user) {
      void loadWorkspaces();
    }
  }, [user]);

  const handleCreateWorkspace = async () => {
    if (!newWorkspaceName.trim()) {
      toast.error("Please enter a workspace name");
      return;
    }

    if (!user?.uid) {
      toast.error("You must be signed in to create a workspace");
      return;
    }

    setCreating(true);
    try {
      // Use API route instead of direct service call
      const response = await fetch("/api/educator/workspace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newWorkspaceName.trim(),
          description: newWorkspaceDescription.trim() || undefined,
          semester: newWorkspaceSemester.trim() || undefined,
        }),
      });

      const data = (await response.json()) as {
        success?: boolean;
        workspace?: EdWorkspace;
        error?: string;
      };

      if (!response.ok || !data.success || !data.workspace) {
        throw new Error(data.error ?? "Failed to create workspace");
      }

      const newWorkspace = data.workspace;
      setOwnedWorkspaces((prev) => [newWorkspace, ...prev]);
      setNewWorkspaceName("");
      setNewWorkspaceDescription("");
      setNewWorkspaceSemester("");
      setShowCreateForm(false);

      if (newWorkspace.canShareCode) {
        toast.success(
          `Workspace "${newWorkspace.name}" created! Code: ${newWorkspace.code}`,
        );
      } else {
        toast.success(`Workspace "${newWorkspace.name}" created!`, {
          description:
            "Verify your .edu email to share the code with students.",
        });
      }
    } catch (error) {
      console.error("Failed to create workspace:", error);
      toast.error(
        error instanceof Error ? error.message : "Failed to create workspace",
      );
    } finally {
      setCreating(false);
    }
  };

  const copyWorkspaceCode = (code: string) => {
    void navigator.clipboard.writeText(code);
    toast.success("Workspace code copied to clipboard");
  };

  if (loading) {
    return (
      <div className="container max-w-4xl space-y-6 py-8">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-48" />
          <Skeleton className="h-48" />
        </div>
      </div>
    );
  }

  const isVerified = verification?.isVerified === true;

  return (
    <div className="container max-w-4xl space-y-6 py-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">My Workspaces</h1>
          <p className="text-muted-foreground">
            Create workspaces and share codes with students to track their
            progress
          </p>
        </div>
        {!showCreateForm && (
          <Button
            variant="default"
            size="sm"
            onClick={() => setShowCreateForm(true)}
          >
            <Plus className="mr-2 h-4 w-4" />
            Create Workspace
          </Button>
        )}
      </div>

      {/* Privacy Notice */}
      <Card className="border-emerald-500/20 bg-emerald-500/5">
        <CardContent className="flex items-start gap-4 p-4">
          <Lock className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-500" />
          <div className="flex-1">
            <h3 className="font-medium text-emerald-400">
              Student projects are private and encrypted
            </h3>
            <p className="mt-1 text-sm text-neutral-400">
              Only you (the educator) and the student can see their project.
              Projects are never shared publicly and data is encrypted at rest.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Educator Verification Status */}
      {!isVerified && (
        <Card className="border-amber-500/20 bg-amber-500/5">
          <CardContent className="flex items-start gap-4 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-amber-500" />
            <div className="flex-1">
              <h3 className="font-medium text-amber-400">
                Verify your .edu email
              </h3>
              <p className="mt-1 text-sm text-neutral-400">
                To share workspace codes with students, verify your educator
                status with a .edu email address.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => router.push("/dashboard/settings?tab=educator")}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                Verify Email
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Create Workspace Form */}
      {showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Workspace</CardTitle>
            <CardDescription>
              Create a workspace for your class or cohort. Students will join
              using your workspace code.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workspaceName">Workspace Name</Label>
              <Input
                id="workspaceName"
                placeholder="e.g., Fall 2026 Entrepreneurship"
                value={newWorkspaceName}
                onChange={(e) => setNewWorkspaceName(e.target.value)}
                disabled={creating}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="workspaceDescription">
                  Description{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="workspaceDescription"
                  placeholder="e.g., ENT 101 students"
                  value={newWorkspaceDescription}
                  onChange={(e) => setNewWorkspaceDescription(e.target.value)}
                  disabled={creating}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="workspaceSemester">
                  Semester{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="workspaceSemester"
                  placeholder="e.g., Spring 2026"
                  value={newWorkspaceSemester}
                  onChange={(e) => setNewWorkspaceSemester(e.target.value)}
                  disabled={creating}
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowCreateForm(false);
                  setNewWorkspaceName("");
                  setNewWorkspaceDescription("");
                  setNewWorkspaceSemester("");
                }}
                disabled={creating}
              >
                Cancel
              </Button>
              <Button
                onClick={() => void handleCreateWorkspace()}
                disabled={creating || !newWorkspaceName.trim()}
              >
                {creating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  "Create Workspace"
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Owned Workspaces */}
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">
          Workspaces You Own{" "}
          {ownedWorkspaces.length > 0 && (
            <span className="text-muted-foreground">
              ({ownedWorkspaces.length})
            </span>
          )}
        </h2>

        {ownedWorkspaces.length === 0 && !showCreateForm ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Users className="mb-4 h-12 w-12 text-muted-foreground/50" />
              <h3 className="mb-2 text-lg font-semibold">No workspaces yet</h3>
              <p className="mb-4 max-w-sm text-muted-foreground">
                Create a workspace to get a shareable code. Students add this
                code to their projects so you can view their progress.
              </p>
              <Button onClick={() => setShowCreateForm(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create Your First Workspace
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {ownedWorkspaces.map((workspace) => (
              <Card key={workspace.id} className="overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {workspace.name}
                      </CardTitle>
                      {workspace.description && (
                        <CardDescription className="mt-1">
                          {workspace.description}
                        </CardDescription>
                      )}
                    </div>
                    <Badge
                      variant={workspace.canShareCode ? "default" : "secondary"}
                    >
                      {workspace.canShareCode ? "Active" : "Pending"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Workspace Code */}
                  <div className="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
                    <div className="flex-1">
                      <p className="mb-1 text-xs text-muted-foreground">
                        Workspace Code
                      </p>
                      <p className="font-mono text-lg font-bold tracking-widest">
                        {workspace.code}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => copyWorkspaceCode(workspace.code)}
                      title="Copy code"
                      disabled={!workspace.canShareCode}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Info row */}
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {workspace.semester && (
                      <span className="rounded bg-muted/50 px-2 py-0.5">
                        {workspace.semester}
                      </span>
                    )}
                    {workspace.institution && (
                      <span className="rounded bg-muted/50 px-2 py-0.5">
                        {workspace.institution}
                      </span>
                    )}
                  </div>

                  {/* Stats */}
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {workspace.participants?.length || 0} student
                      {(workspace.participants?.length || 0) !== 1 ? "s" : ""}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        router.push(`/dashboard/workspaces/${workspace.code}`)
                      }
                      className="text-primary"
                    >
                      View Students
                      <ExternalLink className="ml-2 h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Enrolled Workspaces (for students) */}
      {enrolledWorkspaces.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">
            Workspaces You&apos;ve Joined{" "}
            <span className="text-muted-foreground">
              ({enrolledWorkspaces.length})
            </span>
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            {enrolledWorkspaces.map((workspace) => (
              <Card key={workspace.id} className="overflow-hidden">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">
                        {workspace.name}
                      </CardTitle>
                      {workspace.institution && (
                        <CardDescription className="mt-1">
                          {workspace.institution}
                        </CardDescription>
                      )}
                    </div>
                    <Badge variant="outline">Student</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">
                    {workspace.semester || "Active workspace"}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
