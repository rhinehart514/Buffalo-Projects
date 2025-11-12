"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { ShowcaseEditorScreen } from "../../../(studio)/showcase/[code]/ShowcaseEditorScreen";

import { ProjectDetailView } from "@/components/workspace/ProjectDetailView";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import type { Workspace } from "@/types";

interface UnifiedProjectEditorProps {
  workspaceCode: string;
}

/**
 * UnifiedProjectEditor Component
 *
 * Smart editor that renders the appropriate interface based on project type:
 * - "showcase" → Showcase profile editor (form-based)
 * - "workspace" or undefined → Full Business Model Canvas editor
 *
 * This replaces the old smart routing logic that redirected between URLs.
 * Now all editing happens at /edit/[code] with the UI adapting to the project type.
 */
export function UnifiedProjectEditor({
  workspaceCode,
}: UnifiedProjectEditorProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const projectType = searchParams.get("type") as
    | "showcase"
    | "workspace"
    | null;

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const currentWorkspace = useWorkspaceStore((state) => state.currentWorkspace);
  const loadWorkspace = useWorkspaceStore((state) => state.loadWorkspace);
  const createWorkspace = useWorkspaceStore((state) => state.createWorkspace);
  const loading = useWorkspaceStore((state) => state.loading);

  // Load workspace on mount
  useEffect(() => {
    void loadWorkspace(workspaceCode);
  }, [workspaceCode, loadWorkspace]);

  // Update local workspace when store updates
  useEffect(() => {
    if (currentWorkspace?.code === workspaceCode) {
      setWorkspace(currentWorkspace);
    }
  }, [currentWorkspace, workspaceCode]);

  // Handle "new" workspace creation
  useEffect(() => {
    if (workspaceCode === "new" && !workspace && !loading && !isCreatingNew) {
      setIsCreatingNew(true);

      const defaultProjectName =
        projectType === "showcase"
          ? "New Showcase Project"
          : "New Workspace Project";

      // Create new workspace automatically
      createWorkspace({
        projectName: defaultProjectName,
        description: "",
        projectType: projectType || "workspace",
        stage: "idea",
      })
        .then((newWorkspace) => {
          // Redirect to the new workspace's edit page
          router.replace(`/edit/${newWorkspace.code}`);
        })
        .catch((error) => {
          console.error("Failed to create workspace:", error);
          setIsCreatingNew(false);
          // Redirect back to dashboard on error
          router.push("/dashboard");
        });
    }
  }, [
    workspaceCode,
    workspace,
    loading,
    isCreatingNew,
    projectType,
    createWorkspace,
    router,
  ]);

  // Show loading state while workspace loads or is being created
  if (!workspace || isCreatingNew) {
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
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="h-32 bg-muted rounded-lg" />
            ))}
          </div>
          {/* Canvas grid skeleton */}
          <div className="h-96 bg-muted rounded-lg" />
        </div>
      </div>
    );
  }

  // Render appropriate editor based on project type
  if (workspace.projectType === "showcase") {
    return <ShowcaseEditorScreen workspaceCode={workspaceCode} />;
  }

  // Default to full BMC workspace editor
  return <ProjectDetailView workspace={workspace} />;
}
