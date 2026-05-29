"use client";

import {
  Bot,
  Camera,
  ExternalLink,
  Github,
  Globe,
  PenLine,
  Plus,
  Settings,
  Terminal,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { NewProjectModal } from "./components/NewProjectModal";
import { useAppData } from "./hooks/useAppData";
import {
  buildWorkLog,
  groupLogEntries,
  type LogActorKind,
  type LogEntry,
} from "./lib/workLog";

import {
  Badge,
  BadgeDot,
  Button,
  Card,
  CardButton,
  CardDescription,
  CardFooter,
  CardHeader,
  CardLink,
  CardTitle,
  EmptyState,
  PageHeader,
  PageShell,
  Skeleton,
  Surface,
} from "@/components/ui-next";
import type { Project, WorkActivityHeatMapDay } from "@/types/domain";

function timeAgo(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const seconds = Math.floor((Date.now() - d.getTime()) / 1000);
  if (seconds < 60) {
    return "just now";
  }
  if (seconds < 3600) {
    return `${Math.floor(seconds / 60)}m ago`;
  }
  if (seconds < 86400) {
    return `${Math.floor(seconds / 3600)}h ago`;
  }
  if (seconds < 604800) {
    return `${Math.floor(seconds / 86400)}d ago`;
  }
  return `${Math.floor(seconds / 604800)}w ago`;
}

function formatActivityDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  const now = new Date();
  const diffDays = Math.floor(
    (now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays === 0) {
    return "Today";
  }
  if (diffDays === 1) {
    return "Yesterday";
  }
  if (diffDays < 7) {
    return `${diffDays} days ago`;
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface ProjectCardProps {
  project: Project;
}

function ProjectCard({ project }: ProjectCardProps) {
  const isLive = project.projectUrl || project.privacy === "public";

  return (
    <Link href={`/app/${project.id}`}>
      <Card
        variant="interactive"
        padding="sm"
        radius="lg"
        className="flex h-full min-h-[120px] flex-col justify-between"
      >
        <CardHeader className="mb-0">
          <CardTitle as="h3" className="line-clamp-1 text-[15px]">
            {project.title}
          </CardTitle>
          {project.description && (
            <CardDescription className="line-clamp-2 text-[13px] leading-5">
              {project.description}
            </CardDescription>
          )}
        </CardHeader>
        <CardFooter className="mt-3 justify-between">
          <span className="text-[12px] text-foreground-secondary">
            {timeAgo(project.lastActiveAt)}
          </span>
          <Badge
            variant={isLive ? "primary" : "secondary"}
            appearance="light"
            size="sm"
          >
            <BadgeDot />
            {isLive ? "live" : "draft"}
          </Badge>
        </CardFooter>
      </Card>
    </Link>
  );
}

function NewProjectCard({ onClick }: { onClick: () => void }) {
  return (
    <CardButton
      type="button"
      variant="interactive"
      padding="sm"
      radius="lg"
      onClick={onClick}
      className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 border-dashed text-center"
    >
      <Plus size={20} strokeWidth={1.5} className="text-foreground-secondary" />
      <span className="text-[13px] font-medium text-foreground-secondary">
        New project
      </span>
    </CardButton>
  );
}

interface ActionTileProps {
  title: string;
  description: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
}

function ActionTile({
  title,
  description,
  icon,
  href,
  onClick,
}: ActionTileProps) {
  const content = (
    <>
      <span className="flex size-9 shrink-0 items-center justify-center rounded-control bg-muted text-foreground-secondary">
        {icon}
      </span>
      <span className="mt-4 block text-[14px] font-semibold leading-5 text-foreground">
        {title}
      </span>
      <span className="mt-1.5 block text-[12px] leading-5 text-foreground-secondary">
        {description}
      </span>
    </>
  );

  if (href) {
    return (
      <CardLink
        asChild
        variant="interactive"
        padding="sm"
        radius="lg"
        className="flex min-h-[128px] flex-col"
      >
        <Link href={href}>{content}</Link>
      </CardLink>
    );
  }

  return (
    <CardButton
      type="button"
      variant="interactive"
      padding="sm"
      radius="lg"
      onClick={onClick}
      className="min-h-[128px]"
    >
      {content}
    </CardButton>
  );
}

function actorIcon(kind: LogActorKind) {
  switch (kind) {
    case "github":
      return <Github size={14} strokeWidth={1.5} />;
    case "agent":
      return <Bot size={14} strokeWidth={1.5} />;
    case "cli":
      return <Terminal size={14} strokeWidth={1.5} />;
    default:
      return <PenLine size={14} strokeWidth={1.5} />;
  }
}

interface LogRowProps {
  entry: LogEntry;
  projectTitle?: string;
}

function LogRow({ entry, projectTitle }: LogRowProps) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
        {actorIcon(entry.actor.kind)}
      </div>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-1 text-[13px] text-foreground">
          {entry.title}
          {projectTitle && (
            <span className="text-foreground-secondary"> → {projectTitle}</span>
          )}
        </p>
        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-foreground-secondary">
          <span>{formatActivityDate(entry.date)}</span>
          <span className="opacity-60">{entry.actor.label}</span>
          {contributionLabel(entry.contributionStatus) && (
            <Badge
              variant={
                entry.contributionStatus === "contribution_confirmed"
                  ? "success"
                  : "secondary"
              }
              appearance="light"
              size="sm"
              animated={false}
              className="rounded-full"
            >
              {contributionLabel(entry.contributionStatus)}
            </Badge>
          )}
        </div>
      </div>
    </div>
  );
}

interface SourceChipProps {
  name: string;
  connected: boolean;
  icon: React.ReactNode;
  onClick?: () => void;
}

function SourceChip({ name, connected, icon, onClick }: SourceChipProps) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={onClick}
      leftIcon={icon}
      rightIcon={
        connected ? (
          <BadgeDot aria-hidden />
        ) : (
          <Plus size={14} strokeWidth={1.5} />
        )
      }
      className="rounded-full px-3 text-[13px]"
    >
      {name}
    </Button>
  );
}

function PipePill({ label, connected }: { label: string; connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[12px]">
      <span
        className={`size-1.5 rounded-full ${connected ? "bg-success" : "bg-foreground/25"}`}
      />
      <span
        className={connected ? "text-foreground" : "text-foreground-secondary"}
      >
        {label}
      </span>
    </span>
  );
}

function heatIntensity(total: number): string {
  if (total >= 8) {
    return "bg-success";
  }
  if (total >= 4) {
    return "bg-success/70";
  }
  if (total >= 2) {
    return "bg-success/45";
  }
  if (total >= 1) {
    return "bg-success/25";
  }
  return "bg-muted";
}

function sourceBreakdown(day: WorkActivityHeatMapDay): string {
  const parts = [
    ["GitHub", day.sources.github],
    ["MCP", day.sources.mcp],
    ["CLI", day.sources.cli],
    ["Manual", day.sources.manual],
    ["Artifact", day.sources.artifact],
  ]
    .filter(([, count]) => Number(count) > 0)
    .map(([label, count]) => `${label}: ${count}`);
  return parts.length ? parts.join(", ") : "No activity";
}

function contributionLabel(status: LogEntry["contributionStatus"]): string {
  switch (status) {
    case "self_logged_external":
      return "Unconfirmed contribution";
    case "owner_requested":
      return "Owner review requested";
    case "owner_email_verified":
      return "Owner email opened";
    case "owner_claimed_project":
      return "Owner claimed";
    case "contribution_confirmed":
      return "Confirmed by owner";
    case "declined":
      return "Not confirmed";
    case "expired":
      return "Request expired";
    case "revoked":
      return "Request cancelled";
    default:
      return "";
  }
}

function WorkActivityHeatMap({ days }: { days: WorkActivityHeatMapDay[] }) {
  const activeDays = days.filter((day) => day.total > 0).length;
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const recent = days.slice(-91);

  return (
    <Surface variant="panel" padding="md" radius="lg" className="mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">
            Work activity
          </h2>
          <p className="mt-1 text-[12px] text-foreground-secondary">
            Private source ledger across GitHub, MCP, CLI, and manual logs.
          </p>
        </div>
        <div className="text-right text-[12px] text-foreground-secondary">
          <p className="font-medium text-foreground">{total} events</p>
          <p>{activeDays} active days</p>
        </div>
      </div>
      <div className="mt-4 grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto pb-1">
        {recent.map((day) => (
          <div
            key={day.dateKey}
            title={`${day.dateKey}: ${day.total} event${day.total === 1 ? "" : "s"} · ${sourceBreakdown(day)}`}
            className={`size-3 shrink-0 rounded-[3px] ${heatIntensity(day.total)}`}
          />
        ))}
      </div>
    </Surface>
  );
}

export function HomeScreen() {
  const searchParams = useSearchParams();
  const {
    viewState,
    setViewState,
    builder,
    projects,
    milestones,
    workEntries,
    workHeatMap,
    fetchData,
  } = useAppData();

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectMode, setNewProjectMode] = useState<"url" | "photo">("url");

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      const mode = searchParams.get("mode") === "photo" ? "photo" : "url";
      setNewProjectMode(mode);
      setNewProjectOpen(true);
      window.history.replaceState({}, "", "/app");
    }
  }, [searchParams]);

  const openNewProject = useCallback((mode: "url" | "photo" = "url") => {
    setNewProjectMode(mode);
    setNewProjectOpen(true);
  }, []);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const allLog = buildWorkLog(workEntries, milestones);
  const logGroups = groupLogEntries(allLog);

  const weekAgo = Date.now() - 7 * 86_400_000;
  const loggedThisWeek = allLog.filter(
    (e) => e.date && new Date(e.date).getTime() >= weekAgo,
  ).length;

  const sortedProjects = [...projects].sort(
    (a, b) =>
      new Date(b.lastActiveAt).getTime() - new Date(a.lastActiveAt).getTime(),
  );

  const hasGithub = Boolean(builder?.githubUsername);

  const handleGitHubConnect = useCallback(async () => {
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch("/api/github/connect", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("GitHub connection unavailable");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error("GitHub connection failed");
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected") {
      toast.success("GitHub connected");
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed");
    }
  }, []);

  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1000px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (viewState === "error") {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          variant="error"
          title="Could not load"
          description="Something went wrong loading your workspace."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                onClick={() => {
                  setViewState("loading");
                  void fetchData();
                }}
              >
                Retry
              </Button>
              <Button asChild variant="secondary">
                <Link href="/app/settings#profile">Profile settings</Link>
              </Button>
            </div>
          }
        />
      </PageShell>
    );
  }

  if (viewState === "not-builder" || !builder) {
    return (
      <PageShell contentClassName="max-w-[760px]">
        <EmptyState
          title="Start with one piece of work"
          description="Paste something you shipped to create the work page owned by this account."
          action={{ label: "Show your work", href: "/join" }}
        />
      </PageShell>
    );
  }

  const publicHref = builder.handle ? `/b/${builder.handle}` : "/app/settings";

  return (
    <PageShell contentClassName="max-w-[1000px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title={`Welcome back${builder.name ? `, ${builder.name.split(" ")[0]}` : ""}`}
        description="Everything you've shipped, in one place. Your page updates itself as you build."
        actions={
          <>
            <Button asChild variant="ghost" leftIcon={<Settings size={16} />}>
              <Link href="/app/settings">Settings</Link>
            </Button>
            <Button
              asChild
              variant="secondary"
              leftIcon={<ExternalLink size={16} />}
            >
              <Link href={publicHref}>Your public page</Link>
            </Button>
          </>
        }
      />

      {/* Pipe status — proof the auto-log loop is live the moment you land. */}
      <Surface variant="panel" padding="md" radius="lg" className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <PipePill label="MCP" connected={Boolean(builder.hasApiKey)} />
            <PipePill label="CLI" connected={Boolean(builder.hasApiKey)} />
            <PipePill label="GitHub" connected={hasGithub} />
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-foreground-secondary">
              {loggedThisWeek > 0
                ? `${loggedThisWeek} logged this week`
                : "Nothing logged yet"}
            </span>
            <Button asChild variant="ghost" size="sm">
              <Link href="/app/settings#sources">
                {builder.hasApiKey || hasGithub ? "Manage" : "Connect"}
              </Link>
            </Button>
          </div>
        </div>
      </Surface>

      <WorkActivityHeatMap days={workHeatMap} />

      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">
            Start here
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <ActionTile
            title="Edit profile"
            description="Name, one-liner, skills, photo, and handle."
            href="/app/settings#profile"
            icon={<UserRound size={17} strokeWidth={1.7} />}
          />
          <ActionTile
            title="Log work"
            description="Paste one shipped thing, live URL, or progress note."
            onClick={() => openNewProject("url")}
            icon={<Plus size={17} strokeWidth={1.7} />}
          />
          <ActionTile
            title="Connect sources"
            description="GitHub and project links can keep the log current."
            href="/app/settings#sources"
            icon={<Github size={17} strokeWidth={1.7} />}
          />
          <ActionTile
            title="Share page"
            description={
              builder.handle
                ? "Open the work page people see from your link."
                : "Choose a handle to create your work page link."
            }
            href={publicHref}
            icon={<ExternalLink size={17} strokeWidth={1.7} />}
          />
        </div>
      </section>

      {/* The work log leads — one stream over commits, milestones, and logs. */}
      <section className="mt-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">
            Your work
          </h2>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={() => openNewProject("url")}
          >
            Log something
          </Button>
        </div>
        <Surface variant="panel" padding="md" radius="lg">
          {logGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-[13px] text-foreground-secondary">
                Nothing logged yet. Paste one thing you shipped.
              </p>
              <Button
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={() => openNewProject("url")}
              >
                Log something
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {logGroups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
                    {group.label}
                  </p>
                  <div className="divide-y divide-border/50">
                    {group.entries.map((entry) => (
                      <LogRow
                        key={entry.id}
                        entry={entry}
                        projectTitle={
                          entry.projectId
                            ? projectMap.get(entry.projectId)?.title
                            : undefined
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Surface>
      </section>

      {/* Projects are a collection over the log, not the lead. */}
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">
            Projects
          </h2>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<Plus size={14} />}
            onClick={() => openNewProject("url")}
          >
            New
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {sortedProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
          <NewProjectCard onClick={() => openNewProject("url")} />
        </div>
      </section>

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-foreground">Sources</h2>
          <Link
            href="/app/settings"
            className="text-[13px] font-medium text-foreground-secondary hover:text-foreground"
          >
            Manage
          </Link>
        </div>
        <div className="flex flex-wrap gap-2">
          <SourceChip
            name="GitHub"
            connected={hasGithub}
            icon={<Github size={14} strokeWidth={1.5} />}
            onClick={hasGithub ? undefined : () => void handleGitHubConnect()}
          />
          <SourceChip
            name="Live URL"
            connected={projects.some((p) => p.projectUrl)}
            icon={<Globe size={14} strokeWidth={1.5} />}
            onClick={() => openNewProject("url")}
          />
          <SourceChip
            name="Photos"
            connected={projects.some((p) => p.coverImageUrl)}
            icon={<Camera size={14} strokeWidth={1.5} />}
            onClick={() => openNewProject("photo")}
          />
        </div>
      </section>

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={() => void fetchData()}
        initialMode={newProjectMode}
      />
    </PageShell>
  );
}
