"use client";
/* eslint-disable @typescript-eslint/no-unsafe-assignment */

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { ProjectDetailView } from "@/components/workspace/ProjectDetailView";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

interface ProjectWorkspaceScreenProps {
  workspaceId: string;
}

/**
 * Project detail page - shows comprehensive project information
 * Smart routing: Redirects showcase projects to /showcase/[code]
 * Workspace projects stay here for full BMC editor
 */
export function ProjectWorkspaceScreen({
  workspaceId,
}: ProjectWorkspaceScreenProps) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const loadWorkspace = useWorkspaceStore((state) => state.loadWorkspace);

  // Load workspace on mount
  useEffect(() => {
    void loadWorkspace(workspaceId);
  }, [workspaceId, loadWorkspace]);

  // Update local workspace when store updates
  useEffect(() => {
    if (currentWorkspace?.code === workspaceId) {
      setWorkspace(currentWorkspace);
    }
  }, [currentWorkspace, workspaceId]);

  // Smart routing: Redirect showcase projects to showcase editor
  useEffect(() => {
    if (workspace?.projectType === "showcase") {
      router.replace(`/showcase/${workspaceId}`);
    }
  }, [workspace, workspaceId, router]);

  // Show loading state while workspace loads
  if (!workspace) {
    return (
      <div className="mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse space-y-6">
          {/* Header skeleton */}
          <div className="space-y-4">
            <div className="h-10 w-2/3 bg-muted rounded" />
            <div className="h-6 w-1/2 bg-muted/70 rounded" />
            <div className="flex gap-2">
              <div className="h-8 w-24 bg-muted/70 rounded" />
              <div className="h-8 w-32 bg-muted/70 rounded" />
            </div>
          </div>
          {/* Stats grid skeleton */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-32 bg-muted rounded-lg" />
            ))}
          </div>
          {/* Canvas grid skeleton */}
          <div className="h-96 bg-muted rounded-lg" />
        </div>
      </div>
    );
  }

  return <ProjectDetailView workspace={workspace} />;
}
