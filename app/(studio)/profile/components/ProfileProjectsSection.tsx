"use client";

import { Button } from "@/components/unified";
import { WorkspaceList } from "@/components/workspace/WorkspaceList";
import type { Workspace } from "@/types";

interface ProfileProjectsSectionProps {
  projects: Workspace[];
  publicProjectsCount: number;
  onEdit: (workspace: Workspace) => void;
  onDelete: (workspace: Workspace) => void;
  onViewPublic: (workspace: Workspace) => void;
  onCreateNew: () => void;
  onViewPublicProjects: () => void;
}

export function ProfileProjectsSection({
  projects,
  publicProjectsCount,
  onEdit,
  onDelete,
  onViewPublic,
  onCreateNew,
  onViewPublicProjects,
}: ProfileProjectsSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-foreground">
            My Projects
          </h2>
          <p className="text-sm text-muted-foreground">
            {projects.length === 0
              ? "You haven't created any projects yet"
              : `${projects.length} ${projects.length === 1 ? "project" : "projects"}`}
          </p>
        </div>

        {/* Quick Actions */}
        {projects.length > 0 && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onCreateNew}
              className="rounded-full"
            >
              Add Project
            </Button>
            {publicProjectsCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onViewPublicProjects}
                className="rounded-full"
              >
                View Public Projects
              </Button>
            )}
          </div>
        )}
      </div>

      <WorkspaceList
        workspaces={projects}
        onEdit={onEdit}
        onDelete={onDelete}
        onViewPublic={onViewPublic}
        showCreateButton={true}
      />
    </div>
  );
}
