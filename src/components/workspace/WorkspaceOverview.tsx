"use client";
import { formatDistanceToNow } from "date-fns";
import {
  Lightbulb,
  TrendingUp,
  Users,
  Calendar,
  ArrowRight,
  Layers3,
  StickyNote,
  FileArchive,
  Share2,
  Clock,
  Target,
  Zap,
} from "lucide-react";

import { Stack } from "@/components/layout";
import { Badge, STAGE_COLORS, WORKSPACE_SURFACE } from "@/components/unified";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { cn } from "@/lib/utils";
import { FONT_SIZES } from "@/tokens/primitives/typography";
import type { Workspace } from "@/types";
import {
  calculateWorkspaceCompletion,
  getCompletionLabel,
} from "@/utils/workspaceCompletion";

interface WorkspaceOverviewProps {
  workspace: Workspace;
  onNavigateToTab: (tab: WorkspaceTabId) => void;
}

const STAGE_CONFIG: Record<string, { label: string; icon: typeof TrendingUp }> =
  {
    idea: { label: "Idea", icon: Lightbulb },
    research: { label: "Research", icon: Users },
    planning: { label: "Planning", icon: Target },
    building: { label: "Building", icon: Zap },
    testing: { label: "Testing", icon: TrendingUp },
    launching: { label: "Launching", icon: TrendingUp },
    scaling: { label: "Scaling", icon: TrendingUp },
  };

/**
 * Get color for completion percentage
 */
function getCompletionColor(percentage: number): {
  ring: string;
  text: string;
  bg: string;
} {
  if (percentage >= 75) {
    return {
      ring: "#10b981", // green
      text: "text-green-500",
      bg: "bg-green-500/10",
    };
  }
  if (percentage >= 50) {
    return {
      ring: "#f59e0b", // amber
      text: "text-amber-500",
      bg: "bg-amber-500/10",
    };
  }
  return {
    ring: "#ef4444", // red
    text: "text-red-500",
    bg: "bg-red-500/10",
  };
}

export function WorkspaceOverview({
  workspace,
  onNavigateToTab,
}: WorkspaceOverviewProps) {
  const completion = calculateWorkspaceCompletion(workspace);
  const stageConfig = workspace.stage ? STAGE_CONFIG[workspace.stage] : null;
  const StageIcon = stageConfig?.icon || Lightbulb;
  const completionColor = getCompletionColor(completion.overall);
  const completionLabel = getCompletionLabel(completion.overall);

  // Calculate workspace stats
  const stats = {
    journalEntries: workspace.journal?.length || 0,
    pivots: workspace.pivots?.length || 0,
    documents: workspace.documents?.length || 0,
    versions: workspace.versions?.length || 0,
    lastModified: workspace.lastModified,
  };

  // Determine next actions based on completion
  const nextActions = [];
  if (completion.canvas < 50) {
    nextActions.push({
      title: "Complete your Business Model Canvas",
      description: `${completion.canvas}% complete. Fill out key sections to unlock publishing.`,
      action: "Go to Canvas",
      tab: "canvas" as WorkspaceTabId,
      icon: Layers3,
      urgent: true,
    });
  }

  if (stats.journalEntries === 0) {
    nextActions.push({
      title: "Start documenting your journey",
      description: "Capture learnings, customer interviews, and key decisions.",
      action: "Open Journey",
      tab: "journey" as WorkspaceTabId,
      icon: StickyNote,
      urgent: false,
    });
  }

  if (stats.documents === 0) {
    nextActions.push({
      title: "Upload supporting documents",
      description:
        "Add pitch decks, research, or evidence to strengthen your project.",
      action: "Add Documents",
      tab: "documents" as WorkspaceTabId,
      icon: FileArchive,
      urgent: false,
    });
  }

  if (!workspace.isPublic && completion.overall >= 40) {
    nextActions.push({
      title: "Ready to share?",
      description:
        "Your project is taking shape. Consider publishing for feedback.",
      action: "Publish Project",
      tab: "share" as WorkspaceTabId,
      icon: Share2,
      urgent: false,
    });
  }

  // If no next actions, show advanced actions
  if (nextActions.length === 0) {
    nextActions.push({
      title: "Track your pivots",
      description: "View major shifts in your strategy over time.",
      action: "View Timeline",
      tab: "pivots" as WorkspaceTabId,
      icon: TrendingUp,
      urgent: false,
    });
  }

  return (
    <div className="w-full">
      <Stack gap="xl">
        {/* Redesigned Hero Section - Split Layout */}
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Main Project Card */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.08] to-white/[0.02] p-8 shadow-2xl backdrop-blur-sm">
            {/* Ambient background gradient */}
            <div className="absolute inset-0 bg-gradient-to-br from-primary/[0.15] via-transparent to-transparent opacity-60" />
            <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-primary/20 blur-3xl" />

            <div className="relative">
              <Stack gap="lg">
                {/* Stage Badge & Title */}
                <div>
                  {stageConfig && workspace.stage && (
                    <div
                      className="mb-4 inline-flex items-center gap-2.5 rounded-full border backdrop-blur-sm py-2 px-3.5"
                      style={{
                        borderColor: WORKSPACE_SURFACE.subtle.border,
                        backgroundColor: WORKSPACE_SURFACE.subtle.background,
                      }}
                    >
                      <div
                        className="flex h-5 w-5 items-center justify-center rounded-md bg-white/10 shrink-0"
                        style={{
                          color:
                            STAGE_COLORS[
                              workspace.stage as keyof typeof STAGE_COLORS
                            ],
                        }}
                        aria-hidden="true"
                      >
                        <StageIcon className="h-3.5 w-3.5" />
                      </div>
                      <span
                        className="font-semibold uppercase tracking-wider text-foreground leading-none"
                        style={{ fontSize: FONT_SIZES.xs }}
                      >
                        {stageConfig.label}
                      </span>
                    </div>
                  )}
                  <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl lg:text-6xl">
                    {workspace.projectName}
                  </h1>
                </div>

                {/* Description */}
                <p className="max-w-2xl text-base leading-relaxed text-muted-foreground/90">
                  {workspace.projectDescription ||
                    workspace.oneLiner ||
                    "Add a description to help others understand your project."}
                </p>

                {/* Metadata Badges - Simple */}
                <div className="flex flex-wrap gap-2">
                  {workspace.isPublic && (
                    <Badge variant="default" className="px-3 py-1">
                      <Share2 className="mr-1.5 h-3.5 w-3.5" />
                      Published
                    </Badge>
                  )}
                  <Badge
                    variant="outline"
                    className="border-white/20 bg-white/5 px-3 py-1"
                  >
                    <Calendar className="mr-1.5 h-3.5 w-3.5" />
                    {workspace.code}
                  </Badge>
                  {workspace.location && (
                    <Badge variant="secondary" className="px-3 py-1">
                      {workspace.location === "buffalo"
                        ? "Buffalo based"
                        : workspace.location === "hybrid"
                          ? "Hybrid team"
                          : "Remote team"}
                    </Badge>
                  )}
                  {workspace.tags?.slice(0, 3).map((tag) => (
                    <Badge key={tag} variant="secondary" className="px-3 py-1">
                      {tag}
                    </Badge>
                  ))}
                  {workspace.tags && workspace.tags.length > 3 && (
                    <Badge
                      variant="outline"
                      className="border-white/20 bg-white/5 px-3 py-1 text-muted-foreground"
                    >
                      +{workspace.tags.length - 3}
                    </Badge>
                  )}
                </div>
              </Stack>
            </div>
          </div>

          {/* Progress & Quick Stats Card */}
          <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6 shadow-lg">
            <Stack gap="lg">
              {/* Circular Progress - Simplified */}
              <div className="flex flex-col items-center">
                <div className="relative">
                  <svg
                    width="120"
                    height="120"
                    className="transform -rotate-90"
                  >
                    {/* Background circle */}
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-white/10"
                    />
                    {/* Progress circle with subtle color */}
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke={completionColor.ring}
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={`${(completion.overall / 100) * 339.292} 339.292`}
                      className="transition-all duration-700 ease-out"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <p className="font-display text-3xl font-bold text-foreground">
                      {completion.overall}%
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {completionLabel}
                    </p>
                  </div>
                </div>
              </div>

              {/* Mini Stats - Clean and Focused */}
              <div className="space-y-3 border-t border-white/10 pt-4">
                {/* Canvas - Only show if below threshold */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20">
                        <Layers3 className="h-4 w-4 text-primary" />
                      </div>
                      <span className="text-sm font-medium text-foreground">
                        Canvas
                      </span>
                    </div>
                    <span className="text-lg font-bold tabular-nums text-foreground">
                      {completion.canvas}%
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${completion.canvas}%` }}
                    />
                  </div>
                </div>

                {/* Journal Entries */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20">
                      <StickyNote className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-medium text-foreground">
                      Journey
                    </span>
                  </div>
                  <span className="text-lg font-bold tabular-nums text-foreground">
                    {stats.journalEntries}
                  </span>
                </div>

                {/* Pivots */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20">
                      <TrendingUp className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-medium text-foreground">
                      Pivots
                    </span>
                  </div>
                  <span className="text-lg font-bold tabular-nums text-foreground">
                    {stats.pivots}
                  </span>
                </div>

                {/* Documents */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/20">
                      <FileArchive className="h-4 w-4 text-primary" />
                    </div>
                    <span className="text-sm font-medium text-foreground">
                      Docs
                    </span>
                  </div>
                  <span className="text-lg font-bold tabular-nums text-foreground">
                    {stats.documents}
                  </span>
                </div>
              </div>

              {/* Last Updated - Simple */}
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground/80">
                      Last Updated
                    </p>
                    <p className="text-sm font-semibold text-foreground">
                      {formatDistanceToNow(new Date(stats.lastModified), {
                        addSuffix: true,
                      })}
                    </p>
                  </div>
                </div>
              </div>
            </Stack>
          </div>
        </div>

        {/* Suggested Next Steps - Redesigned */}
        <div>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                What&apos;s Next?
              </h2>
              <p className="text-sm text-muted-foreground">
                Keep your project moving forward
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {nextActions.map((action, index) => {
              const ActionIcon = action.icon;
              return (
                <button
                  key={index}
                  onClick={() => onNavigateToTab(action.tab)}
                  className={cn(
                    "group relative overflow-hidden rounded-2xl border p-6 text-left transition-all duration-300",
                    action.urgent
                      ? "border-primary/50 bg-gradient-to-br from-primary/15 via-primary/10 to-primary/5 hover:border-primary/70 hover:shadow-xl hover:shadow-primary/10"
                      : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.04] hover:shadow-lg",
                  )}
                >
                  {/* Background decoration */}
                  {action.urgent && (
                    <>
                      <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-primary/10 blur-2xl" />
                      <div className="absolute right-4 top-4">
                        <div className="animate-pulse rounded-full bg-primary/30 px-3 py-1 text-xs font-bold uppercase tracking-wider text-primary">
                          Priority
                        </div>
                      </div>
                    </>
                  )}

                  <div className="relative flex flex-col gap-4">
                    {/* Icon */}
                    <div
                      className={cn(
                        "flex h-14 w-14 items-center justify-center rounded-2xl transition-all duration-300 group-hover:scale-110 group-hover:rotate-3",
                        action.urgent
                          ? "bg-gradient-to-br from-primary/40 to-primary/20 shadow-lg shadow-primary/30"
                          : "bg-gradient-to-br from-white/15 to-white/5",
                      )}
                    >
                      <ActionIcon
                        className={cn(
                          "h-7 w-7",
                          action.urgent ? "text-primary" : "text-foreground/80",
                        )}
                      />
                    </div>

                    {/* Content */}
                    <div className="space-y-2">
                      <h3 className="text-lg font-bold leading-tight text-foreground">
                        {action.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-muted-foreground/90">
                        {action.description}
                      </p>
                    </div>

                    {/* CTA */}
                    <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-primary transition-all group-hover:gap-3">
                      <span>{action.action}</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Workspace Tools - Redesigned */}
        <div>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-foreground">
                Your Toolkit
              </h2>
              <p className="text-sm text-muted-foreground">
                Everything you need to build and iterate
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <button
              onClick={() => onNavigateToTab("canvas")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent p-6 text-left transition-all duration-300 hover:border-primary/30 hover:bg-white/[0.06] hover:shadow-lg"
            >
              <div className="relative space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 shadow-md transition-transform duration-300 group-hover:scale-110">
                  <Layers3 className="h-7 w-7 text-primary" />
                </div>

                <div>
                  <h3 className="mb-1 text-lg font-bold text-foreground">
                    Business Model
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground/80">
                    Map your value prop and revenue model
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">
                      Progress
                    </span>
                    <span className="font-bold tabular-nums text-foreground">
                      {completion.canvas}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-primary/60 transition-all duration-500"
                      style={{ width: `${completion.canvas}%` }}
                    />
                  </div>
                </div>
              </div>
            </button>

            <button
              onClick={() => onNavigateToTab("journey")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent p-6 text-left transition-all duration-300 hover:border-primary/30 hover:bg-white/[0.06] hover:shadow-lg"
            >
              <div className="relative space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 shadow-md transition-transform duration-300 group-hover:scale-110">
                  <StickyNote className="h-7 w-7 text-primary" />
                </div>

                <div>
                  <h3 className="mb-1 text-lg font-bold text-foreground">
                    Project Journey
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground/80">
                    Document learnings and decisions
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <span className="text-lg font-bold tabular-nums text-primary">
                      {stats.journalEntries}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-muted-foreground">
                    {stats.journalEntries === 0
                      ? "No entries yet"
                      : stats.journalEntries === 1
                        ? "entry"
                        : "entries"}
                  </span>
                </div>
              </div>
            </button>

            <button
              onClick={() => onNavigateToTab("documents")}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.04] to-transparent p-6 text-left transition-all duration-300 hover:border-primary/30 hover:bg-white/[0.06] hover:shadow-lg"
            >
              <div className="relative space-y-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 shadow-md transition-transform duration-300 group-hover:scale-110">
                  <FileArchive className="h-7 w-7 text-primary" />
                </div>

                <div>
                  <h3 className="mb-1 text-lg font-bold text-foreground">
                    Evidence Library
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground/80">
                    Store decks, research, and materials
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <span className="text-lg font-bold tabular-nums text-primary">
                      {stats.documents}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-muted-foreground">
                    {stats.documents === 0
                      ? "No files yet"
                      : stats.documents === 1
                        ? "file"
                        : "files"}
                  </span>
                </div>
              </div>
            </button>
          </div>
        </div>
      </Stack>
    </div>
  );
}
