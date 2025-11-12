"use client";

import Link from "next/link";
import { useState } from "react";

import { ProgressRingMini } from "@/components/motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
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
  Plus,
} from "@/icons";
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
      <div className="border-b border-white/10 p-4">
        <div className="flex items-center gap-3 mb-3">
          {/* Project Logo/Avatar */}
          <button
            type="button"
            className="group relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 transition-all hover:bg-primary/20 hover:scale-105 border-2 border-dashed border-primary/30 hover:border-primary/50"
            title="Upload project logo"
          >
            {workspace.assets?.logo ? (
              <img
                src={workspace.assets.logo}
                alt={workspace.projectName}
                className="h-full w-full rounded-xl object-cover"
              />
            ) : (
              <Plus className="h-6 w-6 text-primary group-hover:scale-110 transition-transform" />
            )}
          </button>

          {!isCollapsed && (
            <div className="flex-1 min-w-0">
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
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-1 p-2">
          {/* Progress Section */}
          {!isCollapsed && (
            <div className="mb-4 rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.03] p-4 shadow-lg backdrop-blur-sm">
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <ProgressRingMini
                    value={completion.overall}
                    size={48}
                    strokeWidth={4}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {completion.overall}% Complete
                  </p>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">
                    {workspace.stage || "Building"}
                  </p>
                </div>
              </div>

              {/* Mini Stats with improved spacing and labels */}
              <div className="mt-4 space-y-2 border-t border-white/5 pt-3">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <StickyNote className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Journal</span>
                  </div>
                  <span className="font-semibold tabular-nums text-foreground">
                    {stats.journalEntries}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <TrendingUp className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Pivots</span>
                  </div>
                  <span className="font-semibold tabular-nums text-foreground">
                    {stats.pivots}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <FileArchive className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Docs</span>
                  </div>
                  <span className="font-semibold tabular-nums text-foreground">
                    {stats.documents}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Items */}
          <div className="space-y-1">
            {TAB_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200",
                    isActive
                      ? "bg-gradient-to-r from-primary/20 to-primary/10 text-foreground shadow-lg shadow-primary/5"
                      : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
                  )}
                  title={isCollapsed ? item.label : undefined}
                >
                  {/* Active indicator bar */}
                  {isActive && !isCollapsed && (
                    <div className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary" />
                  )}

                  <div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                      isActive
                        ? "bg-primary/20 text-primary"
                        : "bg-white/5 text-muted-foreground group-hover:bg-white/10 group-hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>

                  {!isCollapsed && (
                    <div className="flex-1 overflow-hidden text-left">
                      <div
                        className={cn(
                          "truncate font-medium",
                          isActive && "font-semibold",
                        )}
                      >
                        {item.label}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {item.description}
                      </div>
                    </div>
                  )}

                  {!isCollapsed && isActive && (
                    <div className="flex h-2 w-2 shrink-0 items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Separator */}
          <Separator className="my-4" />

          {/* Quick Actions */}
          <div className="space-y-1">
            {!isCollapsed && (
              <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">
                Quick Actions
              </p>
            )}

            <button
              onClick={onSnapshotClick}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground"
              title={isCollapsed ? "Create snapshot" : undefined}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                <History className="h-4 w-4" />
              </div>
              {!isCollapsed && <span>Create Snapshot</span>}
            </button>

            <button
              onClick={onSaveClick}
              disabled={isSaving}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
              title={isCollapsed ? "Save now" : undefined}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                <Download
                  className={cn("h-4 w-4", isSaving && "animate-pulse")}
                />
              </div>
              {!isCollapsed && (
                <span>{isSaving ? "Saving..." : "Save Now"}</span>
              )}
            </button>

            {workspace.isPublic && workspace.slug && (
              <Link
                href={`/p/${workspace.slug}`}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground"
                title={isCollapsed ? "View public page" : undefined}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
                  <Upload className="h-4 w-4" />
                </div>
                {!isCollapsed && <span>View Public Page</span>}
              </Link>
            )}
          </div>

          {/* Separator */}
          {!isCollapsed && <Separator className="my-4" />}

          {/* Workspace Info */}
          {!isCollapsed && (
            <div className="space-y-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-3 shadow-sm">
              {workspace.isPublic && (
                <div className="flex items-center gap-2">
                  <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary/20">
                    <Share2 className="h-3.5 w-3.5 text-primary" />
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    Published
                  </span>
                </div>
              )}

              {workspace.tags && workspace.tags.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/80">
                    Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {workspace.tags.slice(0, 3).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="text-xs font-medium"
                      >
                        {tag}
                      </Badge>
                    ))}
                    {workspace.tags.length > 3 && (
                      <Badge variant="outline" className="text-xs font-medium">
                        +{workspace.tags.length - 3} more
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
            <Link href="/dashboard" className="inline-flex w-full">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <Settings className="h-4 w-4" />
              Project Settings
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            title="Project settings"
          >
            <Settings className="h-4 w-4" />
          </Button>
        )}
      </div>
    </aside>
  );
}
