"use client";

import {
  LayoutDashboard,
  Layers3,
  StickyNote,
  TrendingUp,
  FileArchive,
  Share2,
  ChevronLeft,
  ChevronRight,
  Settings,
  Download,
  Upload,
  History,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ProgressRingMini } from "@/components/motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";
import { calculateWorkspaceCompletion } from "@/utils/workspaceCompletion";

interface WorkspaceSidebarProps {
  workspace: Workspace;
  activeTab: WorkspaceTabId;
  onTabChange: (tab: WorkspaceTabId) => void;
  onSnapshotClick: () => void;
  onSaveClick: () => void;
  isSaving?: boolean;
  className?: string;
}

const TAB_ITEMS = [
  {
    id: "overview" as WorkspaceTabId,
    label: "Overview",
    icon: LayoutDashboard,
    description: "Dashboard & next steps",
  },
  {
    id: "canvas" as WorkspaceTabId,
    label: "Canvas",
    icon: Layers3,
    description: "Business model",
  },
  {
    id: "journal" as WorkspaceTabId,
    label: "Journal",
    icon: StickyNote,
    description: "Learnings & interviews",
  },
  {
    id: "pivots" as WorkspaceTabId,
    label: "Pivots",
    icon: TrendingUp,
    description: "Major shifts",
  },
  {
    id: "documents" as WorkspaceTabId,
    label: "Documents",
    icon: FileArchive,
    description: "Files & media",
  },
  {
    id: "share" as WorkspaceTabId,
    label: "Share",
    icon: Share2,
    description: "Publish project",
  },
];

export function WorkspaceSidebar({
  workspace,
  activeTab,
  onTabChange,
  onSnapshotClick,
  onSaveClick,
  isSaving = false,
  className,
}: WorkspaceSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const completion = calculateWorkspaceCompletion(workspace);

  const stats = {
    journalEntries: workspace.journal?.length || 0,
    pivots: workspace.pivots?.length || 0,
    documents: workspace.documents?.length || 0,
    versions: workspace.versions?.length || 0,
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-16 z-40 flex h-[calc(100vh-4rem)] flex-col border-r border-white/10 bg-[#0a0a0a] transition-all duration-300",
        isCollapsed ? "w-16" : "w-72",
        className,
      )}
    >
      {/* Sidebar Header */}
      <div className="flex items-center justify-between border-b border-white/10 p-4">
        {!isCollapsed && (
          <div className="flex-1 overflow-hidden">
            <h2 className="truncate font-display text-sm font-semibold text-foreground">
              {workspace.projectName}
            </h2>
            <p className="text-xs text-muted-foreground">{workspace.code}</p>
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => setIsCollapsed(!isCollapsed)}
          aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isCollapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <ChevronLeft className="h-4 w-4" />
          )}
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 p-2">
          {/* Progress Section */}
          {!isCollapsed && (
            <div className="mb-4 rounded-lg border border-white/10 bg-white/5 p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ProgressRingMini
                    value={completion.overall}
                    size={32}
                    strokeWidth={3}
                  />
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      {completion.overall}% Complete
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {workspace.stage || "No stage set"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Mini Stats */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-1 text-muted-foreground">
                  <StickyNote className="h-3 w-3" />
                  <span>{stats.journalEntries}</span>
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <TrendingUp className="h-3 w-3" />
                  <span>{stats.pivots}</span>
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <FileArchive className="h-3 w-3" />
                  <span>{stats.documents}</span>
                </div>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <History className="h-3 w-3" />
                  <span>{stats.versions}</span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Items */}
          <div className="space-y-0.5">
            {TAB_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-primary/15 text-foreground"
                      : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
                  )}
                  title={isCollapsed ? item.label : undefined}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-primary"
                        : "text-muted-foreground group-hover:text-foreground",
                    )}
                  />
                  {!isCollapsed && (
                    <div className="flex-1 overflow-hidden text-left">
                      <div className="truncate font-medium">{item.label}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {item.description}
                      </div>
                    </div>
                  )}
                  {!isCollapsed && isActive && (
                    <div className="h-1.5 w-1.5 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Separator */}
          <Separator className="my-4" />

          {/* Quick Actions */}
          <div className="space-y-0.5">
            {!isCollapsed && (
              <p className="mb-2 px-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Quick Actions
              </p>
            )}

            <button
              onClick={onSnapshotClick}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
              title={isCollapsed ? "Create snapshot" : undefined}
            >
              <History className="h-4 w-4 shrink-0" />
              {!isCollapsed && <span>Create Snapshot</span>}
            </button>

            <button
              onClick={onSaveClick}
              disabled={isSaving}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground disabled:opacity-50"
              title={isCollapsed ? "Save now" : undefined}
            >
              <Download className="h-4 w-4 shrink-0" />
              {!isCollapsed && (
                <span>{isSaving ? "Saving..." : "Save Now"}</span>
              )}
            </button>

            {workspace.isPublic && workspace.slug && (
              <Link
                href={`/p/${workspace.slug}`}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
                title={isCollapsed ? "View public page" : undefined}
              >
                <Upload className="h-4 w-4 shrink-0" />
                {!isCollapsed && <span>View Public Page</span>}
              </Link>
            )}
          </div>

          {/* Separator */}
          {!isCollapsed && <Separator className="my-4" />}

          {/* Workspace Info */}
          {!isCollapsed && (
            <div className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-3">
              {workspace.isPublic && (
                <div>
                  <Badge variant="default" className="text-xs">
                    <Share2 className="mr-1 h-3 w-3" />
                    Published
                  </Badge>
                </div>
              )}

              {workspace.tags && workspace.tags.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Tags
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {workspace.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                    {workspace.tags.length > 3 && (
                      <Badge variant="outline" className="text-xs">
                        +{workspace.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Sidebar Footer */}
      <div className="border-t border-white/10 p-2">
        {!isCollapsed ? (
          <div className="space-y-1">
            <Link href="/profile" className="inline-flex w-full">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Profile
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
              Workspace Settings
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="Workspace settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        )}
      </div>
    </aside>
  );
}
