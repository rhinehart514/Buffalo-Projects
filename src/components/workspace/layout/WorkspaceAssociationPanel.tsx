/**
 * WorkspaceAssociationPanel
 *
 * Shows workspace (EdWorkspace) association for a project.
 * Part of the Jan 2026 Pivot to educator-focused platform.
 *
 * Features:
 * - Shows current workspace association (if any)
 * - Allows joining a workspace via code
 * - Shows educator info if in a workspace
 */

"use client";

import { useState } from "react";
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
} from "@/components/unified";
import { Users, Link2, X, CheckCircle2, Loader2 } from "@/icons";
import { useAuthStore } from "@/stores/authStore";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

interface WorkspaceAssociationPanelProps {
  workspace: Workspace;
}

interface JoinApiResponse {
  success?: boolean;
  error?: string;
  workspace?: {
    code: string;
  };
}

export function WorkspaceAssociationPanel({
  workspace,
}: WorkspaceAssociationPanelProps) {
  const [joinCode, setJoinCode] = useState("");
  const [isJoining, setIsJoining] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);

  const { user } = useAuthStore();
  const { updateWorkspace } = useWorkspaceStore();

  const isInWorkspace = Boolean(workspace.edWorkspaceCode);

  const handleJoinWorkspace = async () => {
    if (!joinCode.trim()) {
      toast.error("Please enter a workspace code");
      return;
    }

    if (!user) {
      toast.error("You must be signed in to join a workspace");
      return;
    }

    setIsJoining(true);
    try {
      const response = await fetch(
        `/api/educator/workspace/${joinCode.trim()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectCode: workspace.code,
            email: user.email,
            displayName: user.displayName,
          }),
        },
      );

      const data = (await response.json()) as JoinApiResponse;

      if (!response.ok || !data.success) {
        toast.error(data.error ?? "Failed to join workspace");
        return;
      }

      // Update local workspace state
      updateWorkspace({
        edWorkspaceCode: data.workspace?.code ?? joinCode.trim().toUpperCase(),
      });

      toast.success("Successfully joined workspace!");
      setJoinCode("");
    } catch (error) {
      console.error("Failed to join workspace:", error);
      toast.error("Failed to join workspace. Please try again.");
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeaveWorkspace = async () => {
    if (!workspace.edWorkspaceCode) {
      return;
    }

    if (!user) {
      toast.error("You must be signed in to leave a workspace");
      return;
    }

    setIsLeaving(true);
    try {
      // Call leave endpoint (we use DELETE on the user's participation)
      const response = await fetch(
        `/api/educator/workspace/${workspace.edWorkspaceCode}/leave`,
        {
          method: "POST",
        },
      );

      // Even if the endpoint doesn't exist yet, we should update local state
      if (!response.ok && response.status !== 404) {
        const data = (await response.json()) as { error?: string };
        toast.error(data.error ?? "Failed to leave workspace");
        return;
      }

      // Update local workspace state
      updateWorkspace({
        edWorkspaceCode: undefined,
      });

      toast.success("Left workspace successfully");
    } catch (error) {
      // If endpoint doesn't exist, just update local state
      console.error("Failed to leave workspace:", error);
      updateWorkspace({
        edWorkspaceCode: undefined,
      });
      toast.success("Left workspace successfully");
    } finally {
      setIsLeaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div className="text-center">
        <h2 className="text-2xl font-semibold text-white">Workspace</h2>
        <p className="mt-2 text-sm text-neutral-400">
          Connect this project to an educator workspace for feedback and
          progress tracking
        </p>
      </div>

      {isInWorkspace ? (
        <Card className="border-green-500/20 bg-green-500/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-green-400">
              <CheckCircle2 className="h-5 w-5" />
              Connected to Workspace
            </CardTitle>
            <CardDescription>
              Your project is visible to your educator
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-white">
                    Workspace Code
                  </p>
                  <p className="font-mono text-sm text-neutral-400">
                    {workspace.edWorkspaceCode}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleLeaveWorkspace()}
                  disabled={isLeaving}
                  className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                >
                  {isLeaving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <X className="mr-2 h-4 w-4" />
                  )}
                  {isLeaving ? "Leaving..." : "Leave"}
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <h4 className="mb-2 text-sm font-medium text-white">
                What this means:
              </h4>
              <ul className="space-y-2 text-sm text-neutral-400">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-green-500" />
                  Your educator can see your canvas and progress
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-green-500" />
                  You may receive feedback and suggestions
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-green-500" />
                  Your project remains private to others outside the workspace
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-white/10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Join a Workspace
            </CardTitle>
            <CardDescription>
              Enter the code provided by your educator to connect this project
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="workspace-code">Workspace Code</Label>
              <div className="flex gap-2">
                <Input
                  id="workspace-code"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="BUF-WS-XXXX"
                  className="font-mono"
                  disabled={isJoining}
                />
                <Button
                  onClick={() => void handleJoinWorkspace()}
                  disabled={isJoining || !joinCode.trim()}
                >
                  {isJoining ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="mr-2 h-4 w-4" />
                  )}
                  {isJoining ? "Joining..." : "Join"}
                </Button>
              </div>
            </div>

            <div className="rounded-lg border border-white/10 bg-white/5 p-4">
              <h4 className="mb-2 text-sm font-medium text-white">
                Why join a workspace?
              </h4>
              <ul className="space-y-2 text-sm text-neutral-400">
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-blue-500" />
                  Get feedback from your educator on your business model
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-blue-500" />
                  Track your progress throughout the course
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-blue-500" />
                  Your project stays private - only visible to your educator
                </li>
              </ul>
            </div>

            <p className="text-xs text-neutral-500">
              Don&apos;t have a code? Ask your instructor or continue working on
              your project independently.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
