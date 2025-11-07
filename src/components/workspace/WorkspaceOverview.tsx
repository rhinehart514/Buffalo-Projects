"use client";
import { formatDistanceToNow } from "date-fns";
import {
  Sparkles,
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

import { Container, Stack, Grid, Inline, Cluster } from "@/components/layout";
import { ProgressRingMini } from "@/components/motion";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui-next";
import { Button } from "@/components/ui-next";
import { Card, CardDescription, CardTitle } from "@/components/ui-next";
import type { WorkspaceTabId } from "@/components/workspace/WorkspaceTabs";
import { cn } from "@/lib/utils";
import type { Workspace } from "@/types";
import { calculateWorkspaceCompletion } from "@/utils/workspaceCompletion";

interface WorkspaceOverviewProps {
  workspace: Workspace;
  onNavigateToTab: (tab: WorkspaceTabId) => void;
}

const STAGE_CONFIG: Record<
  string,
  { label: string; color: string; icon: typeof TrendingUp }
> = {
  idea: { label: "Idea", color: "text-blue-400", icon: Sparkles },
  research: { label: "Research", color: "text-purple-400", icon: Users },
  planning: { label: "Planning", color: "text-indigo-400", icon: Target },
  building: { label: "Building", color: "text-orange-400", icon: Zap },
  testing: { label: "Testing", color: "text-yellow-400", icon: TrendingUp },
  launching: { label: "Launching", color: "text-green-400", icon: TrendingUp },
  scaling: { label: "Scaling", color: "text-emerald-400", icon: TrendingUp },
};

export function WorkspaceOverview({
  workspace,
  onNavigateToTab,
}: WorkspaceOverviewProps) {
  const completion = calculateWorkspaceCompletion(workspace);
  const stageConfig = workspace.stage ? STAGE_CONFIG[workspace.stage] : null;
  const StageIcon = stageConfig?.icon || Sparkles;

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
      action: "Open Journal",
      tab: "journal" as WorkspaceTabId,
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
    <Container size="xl" padding={false}>
      <Stack gap="lg">
        {/* Hero Section - Project Summary */}
        <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/10 via-white/5 to-transparent p-8 backdrop-blur">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-50" />

          <div className="relative">
            <Stack gap="md">
              <Inline justify="between" align="start" wrap>
                <Stack gap="sm">
                  <Inline gap="sm" align="center">
                    {stageConfig && (
                      <div
                        className={cn(
                          "rounded-lg bg-white/5 p-2",
                          stageConfig.color,
                        )}
                      >
                        <StageIcon className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
                        {stageConfig?.label || "Project"}
                      </p>
                      <h1 className="font-display text-3xl text-foreground sm:text-4xl">
                        {workspace.projectName}
                      </h1>
                    </div>
                  </Inline>

                  <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                    {workspace.projectDescription ||
                      "No description provided yet."}
                  </p>

                  <Cluster gap="xs">
                    <Badge
                      variant="outline"
                      className="rounded-full border-white/15"
                    >
                      <Calendar className="mr-1 h-3 w-3" />
                      {workspace.code}
                    </Badge>
                    {workspace.location && (
                      <Badge variant="secondary" className="rounded-full">
                        {workspace.location === "buffalo"
                          ? "Buffalo based"
                          : workspace.location === "hybrid"
                            ? "Hybrid team"
                            : "Remote team"}
                      </Badge>
                    )}
                    {workspace.tags?.slice(0, 3).map((tag) => (
                      <Badge
                        key={tag}
                        variant="secondary"
                        className="rounded-full"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </Cluster>
                </Stack>

                <div className="flex flex-col items-end gap-4">
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                        Overall Progress
                      </p>
                      <p className="font-display text-2xl text-foreground">
                        {completion.overall}%
                      </p>
                    </div>
                    <ProgressRingMini
                      value={completion.overall}
                      size={56}
                      strokeWidth={4}
                    />
                  </div>

                  {workspace.isPublic && (
                    <Badge variant="default" className="rounded-full">
                      <Share2 className="mr-1 h-3 w-3" />
                      Published
                    </Badge>
                  )}
                </div>
              </Inline>
            </Stack>
          </div>
        </div>

        {/* Stats Grid */}
        <Grid cols={4} gap="md">
          <Card variant="ghost" className="p-4">
            <Stack gap="xs">
              <Inline justify="between" align="center">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground/70">
                  Canvas
                </p>
                <Layers3 className="h-4 w-4 text-primary" />
              </Inline>
              <p className="font-display text-2xl text-foreground">
                {completion.canvas}%
              </p>
              <Progress value={completion.canvas} className="h-1" />
            </Stack>
          </Card>

          <Card variant="ghost" className="p-4">
            <Stack gap="xs">
              <Inline justify="between" align="center">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground/70">
                  Journal
                </p>
                <StickyNote className="h-4 w-4 text-primary" />
              </Inline>
              <p className="font-display text-2xl text-foreground">
                {stats.journalEntries}
              </p>
              <p className="text-xs text-muted-foreground">
                {stats.journalEntries === 0
                  ? "No entries yet"
                  : stats.journalEntries === 1
                    ? "1 entry"
                    : `${stats.journalEntries} entries`}
              </p>
            </Stack>
          </Card>

          <Card variant="ghost" className="p-4">
            <Stack gap="xs">
              <Inline justify="between" align="center">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground/70">
                  Pivots
                </p>
                <TrendingUp className="h-4 w-4 text-primary" />
              </Inline>
              <p className="font-display text-2xl text-foreground">
                {stats.pivots}
              </p>
              <p className="text-xs text-muted-foreground">
                {stats.pivots === 0
                  ? "No pivots detected"
                  : stats.pivots === 1
                    ? "1 pivot"
                    : `${stats.pivots} pivots`}
              </p>
            </Stack>
          </Card>

          <Card variant="ghost" className="p-4">
            <Stack gap="xs">
              <Inline justify="between" align="center">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground/70">
                  Last Updated
                </p>
                <Clock className="h-4 w-4 text-primary" />
              </Inline>
              <p className="text-sm text-foreground">
                {formatDistanceToNow(new Date(stats.lastModified), {
                  addSuffix: true,
                })}
              </p>
            </Stack>
          </Card>
        </Grid>

        {/* Next Actions */}
        <div>
          <h2 className="mb-4 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Suggested Next Steps
          </h2>
          <Grid cols={2} gap="md">
            {nextActions.map((action, index) => {
              const ActionIcon = action.icon;
              return (
                <Card
                  key={index}
                  variant="interactive"
                  className={cn(
                    "group cursor-pointer p-6 transition-all hover:border-primary/50",
                    action.urgent && "border-primary/30 bg-primary/5",
                  )}
                  onClick={() => onNavigateToTab(action.tab)}
                >
                  <Stack gap="md">
                    <Inline justify="between" align="start">
                      <div className="rounded-lg bg-primary/10 p-2">
                        <ActionIcon className="h-5 w-5 text-primary" />
                      </div>
                      {action.urgent && (
                        <Badge
                          variant="default"
                          className="rounded-full text-xs"
                        >
                          Recommended
                        </Badge>
                      )}
                    </Inline>

                    <Stack gap="xs">
                      <CardTitle className="text-base text-foreground">
                        {action.title}
                      </CardTitle>
                      <CardDescription className="text-sm">
                        {action.description}
                      </CardDescription>
                    </Stack>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-fit gap-2 px-0 text-primary hover:text-primary"
                    >
                      {action.action}
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Button>
                  </Stack>
                </Card>
              );
            })}
          </Grid>
        </div>

        {/* Quick Access Tabs */}
        <div>
          <h2 className="mb-4 text-xs uppercase tracking-[0.24em] text-muted-foreground/70">
            Workspace Tools
          </h2>
          <Grid cols={3} gap="md">
            <Card
              variant="interactive"
              className="group cursor-pointer p-6 transition-all hover:border-primary/50"
              onClick={() => onNavigateToTab("canvas")}
            >
              <Stack gap="sm">
                <Layers3 className="h-6 w-6 text-primary" />
                <CardTitle className="text-lg">Business Model Canvas</CardTitle>
                <CardDescription className="text-sm">
                  Map your value proposition, customers, and revenue model
                </CardDescription>
                <div className="mt-2">
                  <Progress value={completion.canvas} className="h-1" />
                  <p className="mt-1 text-xs text-muted-foreground">
                    {completion.canvas}% complete
                  </p>
                </div>
              </Stack>
            </Card>

            <Card
              variant="interactive"
              className="group cursor-pointer p-6 transition-all hover:border-primary/50"
              onClick={() => onNavigateToTab("journal")}
            >
              <Stack gap="sm">
                <StickyNote className="h-6 w-6 text-primary" />
                <CardTitle className="text-lg">Project Journal</CardTitle>
                <CardDescription className="text-sm">
                  Document learnings, customer interviews, and key decisions
                </CardDescription>
                <p className="mt-2 text-xs text-muted-foreground">
                  {stats.journalEntries}{" "}
                  {stats.journalEntries === 1 ? "entry" : "entries"}
                </p>
              </Stack>
            </Card>

            <Card
              variant="interactive"
              className="group cursor-pointer p-6 transition-all hover:border-primary/50"
              onClick={() => onNavigateToTab("documents")}
            >
              <Stack gap="sm">
                <FileArchive className="h-6 w-6 text-primary" />
                <CardTitle className="text-lg">Documents & Evidence</CardTitle>
                <CardDescription className="text-sm">
                  Store pitch decks, research, and supporting materials
                </CardDescription>
                <p className="mt-2 text-xs text-muted-foreground">
                  {stats.documents} {stats.documents === 1 ? "file" : "files"}
                </p>
              </Stack>
            </Card>
          </Grid>
        </div>
      </Stack>
    </Container>
  );
}
