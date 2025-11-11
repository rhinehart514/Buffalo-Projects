"use client";

import { m } from "framer-motion";
import {
  LayoutDashboard,
  Layers3,
  MapIcon,
  FileArchive,
  Share2,
  ChevronLeft,
  ChevronRight,
  History,
  Download,
  Lightbulb,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";

import { ProgressRingMini } from "@/components/motion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Badge,
  Button,
  LAYOUT,
  SPACING,
  TYPOGRAPHY,
} from "@/components/unified";
import { FeatureRequestModal } from "@/components/workspace/FeatureRequestModal";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";
import { calculateWorkspaceCompletion } from "@/utils/workspaceCompletion";

interface WorkspaceContextPanelProps {
  workspace: Workspace;
  activeTab: WorkspaceTabId;
  onTabChange: (tab: WorkspaceTabId) => void;
  onSnapshotClick: () => void;
  onSaveClick: () => void;
  isSaving?: boolean;
  className?: string;
  onCollapseChange?: (collapsed: boolean) => void;
}

const TAB_ITEMS = [
  {
    id: "overview" as WorkspaceTabId,
    label: "Overview",
    icon: LayoutDashboard,
    description: "Dashboard",
  },
  {
    id: "canvas" as WorkspaceTabId,
    label: "Canvas",
    icon: Layers3,
    description: "Business model",
  },
  {
    id: "journey" as WorkspaceTabId,
    label: "Journey",
    icon: MapIcon,
    description: "Timeline",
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
    description: "Publish",
  },
];

/**
 * Context Panel - Left sidebar showing project info and navigation
 *
 * Replaces the old WorkspaceSidebar with improved design system integration
 */
export function WorkspaceContextPanel({
  workspace,
  activeTab,
  onTabChange,
  onSnapshotClick,
  onSaveClick,
  isSaving = false,
  className,
  onCollapseChange,
}: WorkspaceContextPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isFeatureRequestOpen, setIsFeatureRequestOpen] = useState(false);
  const completion = calculateWorkspaceCompletion(workspace);

  const handleCollapseToggle = () => {
    const newCollapsed = !isCollapsed;
    setIsCollapsed(newCollapsed);
    onCollapseChange?.(newCollapsed);
  };

  const stats = {
    journalEntries: workspace.journal?.length || 0,
    pivots: workspace.pivots?.length || 0,
    documents: workspace.documents?.length || 0,
    versions: workspace.versions?.length || 0,
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-16 z-40 flex h-[calc(100vh-4rem)] flex-col border-r border-white/10 bg-[#0a0a0a] transition-all duration-300 ease-in-out",
        isCollapsed ? "w-16" : LAYOUT.sidebar.expanded,
        className,
      )}
    >
      {/* Header */}
      <div
        className={cn(
          "flex items-center gap-3 border-b border-white/10",
          isCollapsed ? "flex-col p-2" : "p-4",
        )}
      >
        {/* Workspace Icon or Custom Logo */}
        <div
          className={cn(
            "flex shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 border border-primary/20 overflow-hidden",
            isCollapsed ? "h-10 w-10" : "h-12 w-12",
          )}
        >
          {workspace.assets?.logo ? (
            <Image
              src={workspace.assets.logo}
              alt={`${workspace.projectName} logo`}
              width={isCollapsed ? 40 : 48}
              height={isCollapsed ? 40 : 48}
              className="object-cover"
            />
          ) : (
            <Layers3
              className={cn(
                "text-primary",
                isCollapsed ? "h-5 w-5" : "h-6 w-6",
              )}
            />
          )}
        </div>

        {!isCollapsed && (
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <h2 className={cn(TYPOGRAPHY.heading.sm, "truncate leading-tight")}>
              {workspace.projectName}
            </h2>
            <p className={cn(TYPOGRAPHY.muted.sm, "leading-tight")}>
              {workspace.code}
            </p>
          </div>
        )}

        {!isCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 transition-transform hover:scale-110 active:scale-95"
            onClick={handleCollapseToggle}
            aria-label="Collapse sidebar"
          >
            <m.div
              initial={false}
              animate={{ rotate: 180 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <ChevronLeft className="h-4 w-4" />
            </m.div>
          </Button>
        )}

        {isCollapsed && (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 transition-transform hover:scale-110 active:scale-95"
            onClick={handleCollapseToggle}
            aria-label="Expand sidebar"
          >
            <m.div
              initial={false}
              animate={{ rotate: 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <ChevronRight className="h-4 w-4" />
            </m.div>
          </Button>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className={cn(isCollapsed ? "p-1" : "p-2", SPACING.xs)}>
          {/* Progress Section - Polished */}
          {!isCollapsed && (
            <m.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              className="group relative mb-4 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.03] p-4 shadow-lg backdrop-blur-sm"
            >
              {/* Shimmer effect */}
              <div className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/5 to-transparent transition-transform duration-1000 group-hover:translate-x-full" />

              <div className="relative flex items-center gap-3">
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
              <div className="relative mt-4 space-y-2 border-t border-white/5 pt-3">
                <m.div
                  className="flex items-center justify-between text-xs transition-colors hover:bg-white/[0.03] rounded-lg px-2 py-1.5 -mx-2"
                  whileHover={{ x: 2 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <MapIcon className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Journey</span>
                  </div>
                  <m.span
                    className="font-semibold tabular-nums text-foreground"
                    key={stats.journalEntries + stats.pivots}
                    initial={{ scale: 1.2, color: "rgb(59 130 246)" }}
                    animate={{ scale: 1, color: "rgb(250 250 250)" }}
                    transition={{ duration: 0.3 }}
                  >
                    {stats.journalEntries + stats.pivots}
                  </m.span>
                </m.div>
                <m.div
                  className="flex items-center justify-between text-xs transition-colors hover:bg-white/[0.03] rounded-lg px-2 py-1.5 -mx-2"
                  whileHover={{ x: 2 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <FileArchive className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Docs</span>
                  </div>
                  <m.span
                    className="font-semibold tabular-nums text-foreground"
                    key={stats.documents}
                    initial={{ scale: 1.2, color: "rgb(59 130 246)" }}
                    animate={{ scale: 1, color: "rgb(250 250 250)" }}
                    transition={{ duration: 0.3 }}
                  >
                    {stats.documents}
                  </m.span>
                </m.div>
                <m.div
                  className="flex items-center justify-between text-xs transition-colors hover:bg-white/[0.03] rounded-lg px-2 py-1.5 -mx-2"
                  whileHover={{ x: 2 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-white/5">
                      <History className="h-3.5 w-3.5 text-primary" />
                    </div>
                    <span className="font-medium">Versions</span>
                  </div>
                  <m.span
                    className="font-semibold tabular-nums text-foreground"
                    key={stats.versions}
                    initial={{ scale: 1.2, color: "rgb(59 130 246)" }}
                    animate={{ scale: 1, color: "rgb(250 250 250)" }}
                    transition={{ duration: 0.3 }}
                  >
                    {stats.versions}
                  </m.span>
                </m.div>
              </div>
            </m.div>
          )}

          {/* Navigation Items - Polished */}
          <div className="space-y-1">
            {TAB_ITEMS.map((item, index) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <m.button
                  key={item.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.3,
                    delay: index * 0.05,
                    ease: "easeOut",
                  }}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onTabChange(item.id)}
                  className={cn(
                    "group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-200",
                    isActive
                      ? "bg-gradient-to-r from-primary/20 to-primary/10 text-foreground shadow-lg shadow-primary/20"
                      : "text-muted-foreground hover:bg-white/[0.06] hover:text-foreground",
                  )}
                  title={isCollapsed ? item.label : undefined}
                >
                  <m.div
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                      isActive
                        ? "bg-primary/20 text-primary"
                        : "bg-white/5 text-muted-foreground group-hover:bg-white/10 group-hover:text-foreground",
                    )}
                    whileHover={{ rotate: [0, -5, 5, 0] }}
                    transition={{ duration: 0.3 }}
                  >
                    <Icon className="h-4 w-4" />
                  </m.div>

                  {!isCollapsed && (
                    <div className="flex min-w-0 flex-1 flex-col justify-center text-left">
                      <div
                        className={cn(
                          "truncate font-medium leading-tight",
                          isActive && "font-semibold",
                        )}
                      >
                        {item.label}
                      </div>
                      <div className="truncate text-xs leading-tight text-muted-foreground">
                        {item.description}
                      </div>
                    </div>
                  )}

                  {!isCollapsed && isActive && (
                    <m.div
                      className="flex h-2 w-2 shrink-0 items-center justify-center"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse shadow-[0_0_6px_rgba(59,130,246,0.8)]" />
                    </m.div>
                  )}
                </m.button>
              );
            })}
          </div>

          {/* Separator */}
          <Separator className="my-4" />

          {/* Quick Actions - Polished */}
          <div className="space-y-1">
            {!isCollapsed && (
              <m.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.2 }}
                className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground/80"
              >
                Quick Actions
              </m.p>
            )}

            <m.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onSnapshotClick}
              className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground"
              title={isCollapsed ? "Create snapshot" : undefined}
            >
              <m.div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors"
                whileHover={{ rotate: -15 }}
                transition={{ duration: 0.2 }}
              >
                <History className="h-4 w-4" />
              </m.div>
              {!isCollapsed && <span>Create Snapshot</span>}
            </m.button>

            <m.button
              whileHover={{ scale: isSaving ? 1 : 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={onSaveClick}
              disabled={isSaving}
              className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed"
              title={isCollapsed ? "Save now" : undefined}
            >
              <m.div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors"
                animate={isSaving ? { y: [0, -3, 0] } : {}}
                transition={{ duration: 0.6, repeat: Infinity }}
              >
                <Download
                  className={cn("h-4 w-4", isSaving && "animate-pulse")}
                />
              </m.div>
              {!isCollapsed && (
                <span>{isSaving ? "Saving..." : "Save Now"}</span>
              )}
            </m.button>

            <m.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setIsFeatureRequestOpen(true)}
              className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground"
              title={isCollapsed ? "Request a tool" : undefined}
            >
              <m.div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors"
                whileHover={{ scale: 1.1 }}
                transition={{ duration: 0.2 }}
              >
                <Lightbulb className="h-4 w-4" />
              </m.div>
              {!isCollapsed && <span>Request a Tool</span>}
            </m.button>

            {workspace.isPublic && workspace.slug && (
              <m.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href={`/p/${workspace.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all hover:bg-white/[0.06] hover:text-foreground"
                  title={isCollapsed ? "View public page" : undefined}
                >
                  <m.div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 group-hover:bg-white/10 transition-colors"
                    whileHover={{ rotate: 15, scale: 1.1 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Share2 className="h-4 w-4" />
                  </m.div>
                  {!isCollapsed && <span>View Public Page</span>}
                </Link>
              </m.div>
            )}
          </div>

          {/* Workspace Info */}
          {!isCollapsed && (
            <>
              <Separator className="my-4" />
              <m.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.3 }}
                className="space-y-3 rounded-lg border border-white/10 bg-white/5 p-3"
              >
                {workspace.isPublic && (
                  <m.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.4 }}
                  >
                    <Badge variant="default" className="text-xs">
                      <Share2 className="mr-1 h-3 w-3" />
                      Published
                    </Badge>
                  </m.div>
                )}

                {workspace.tags && workspace.tags.length > 0 && (
                  <div>
                    <p className={cn(TYPOGRAPHY.label.default, "mb-2")}>Tags</p>
                    <div className="flex flex-wrap gap-1">
                      {workspace.tags.slice(0, 3).map((tag, idx) => (
                        <m.div
                          key={tag}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ delay: 0.4 + idx * 0.05 }}
                          whileHover={{ scale: 1.05 }}
                        >
                          <Badge
                            variant="secondary"
                            className="text-xs cursor-default"
                          >
                            {tag}
                          </Badge>
                        </m.div>
                      ))}
                      {workspace.tags.length > 3 && (
                        <m.div
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{ delay: 0.55 }}
                        >
                          <Badge variant="outline" className="text-xs">
                            +{workspace.tags.length - 3}
                          </Badge>
                        </m.div>
                      )}
                    </div>
                  </div>
                )}
              </m.div>
            </>
          )}
        </div>
      </ScrollArea>

      {/* Footer - Minimal workspace info */}
      {!isCollapsed && (
        <div className="border-t border-white/10 px-3 py-2">
          <m.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="text-[10px] uppercase tracking-wider text-muted-foreground/60"
          >
            Workspace {workspace.code}
          </m.p>
        </div>
      )}

      {/* Feature Request Modal */}
      <FeatureRequestModal
        isOpen={isFeatureRequestOpen}
        onClose={() => setIsFeatureRequestOpen(false)}
        workspaceId={workspace.code}
        workspaceName={workspace.projectName}
      />
    </aside>
  );
}
