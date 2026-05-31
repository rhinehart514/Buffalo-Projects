"use client";

import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Github,
  Lock,
  PenLine,
  Save,
  Plug,
  Plus,
  Settings,
  Terminal,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { toast } from "sonner";

import { NewProjectModal } from "./components/NewProjectModal";
import { useAppData } from "./hooks/useAppData";
import {
  buildWorkLog,
  collapseBursts,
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
  CardTitle,
  EmptyState,
  MaterialLayer,
  MobileActionDock,
  PageHeader,
  PageShell,
  Select,
  Skeleton,
  SourceStatusDock,
  Textarea,
  VelocityGraph,
  type SourceDockItem,
  type VelocityDay,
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
  projects: Project[];
  projectTitle?: string;
  onToggleVisibility: (entry: LogEntry) => void;
  onSaveEdit: (
    entry: LogEntry,
    data: { title: string; annotation: string; projectId: string | null },
  ) => void;
  onRequestVouch: (entry: LogEntry) => void;
  requestingVouch?: boolean;
  savingEdit?: boolean;
  updatingVisibility?: boolean;
}

function LogRow({
  entry,
  projects,
  projectTitle,
  onToggleVisibility,
  onSaveEdit,
  onRequestVouch,
  requestingVouch,
  savingEdit,
  updatingVisibility,
}: LogRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(entry.title);
  const [draftAnnotation, setDraftAnnotation] = useState(
    entry.annotation ?? "",
  );
  const [draftProjectId, setDraftProjectId] = useState(entry.projectId ?? "");
  const visibilityLabel = entry.visibility === "public" ? "Public" : "Private";
  const nextVisibility = entry.visibility === "public" ? "private" : "public";

  const resetDraft = () => {
    setDraftTitle(entry.title);
    setDraftAnnotation(entry.annotation ?? "");
    setDraftProjectId(entry.projectId ?? "");
  };

  return (
    <div className="py-2.5">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
          {actorIcon(entry.actor.kind)}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-[13px] text-foreground">
            {entry.title}
            {projectTitle && (
              <span className="text-foreground-secondary">
                {" "}
                → {projectTitle}
              </span>
            )}
          </p>
          {entry.annotation ? (
            <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-foreground-secondary">
              {entry.annotation}
            </p>
          ) : null}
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
        {entry.sourceEntryId ? (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<PenLine size={13} />}
            aria-label={`Edit "${entry.title}"`}
            disabled={savingEdit}
            onClick={() => {
              resetDraft();
              setEditing((value) => !value);
            }}
            className="mt-0.5 shrink-0"
          >
            Edit
          </Button>
        ) : null}
        {entry.sourceEntryId ? (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<CheckCircle2 size={13} />}
            aria-label={
              entry.projectId
                ? `Request vouch for "${entry.title}"`
                : `Attach a project before requesting a vouch for "${entry.title}"`
            }
            disabled={requestingVouch}
            onClick={() => onRequestVouch(entry)}
            className="mt-0.5 shrink-0"
          >
            {requestingVouch ? "Creating" : "Vouch"}
          </Button>
        ) : null}
        {entry.sourceEntryId && entry.visibility ? (
          <Button
            variant="ghost"
            size="sm"
            leftIcon={
              entry.visibility === "public" ? (
                <ExternalLink size={13} />
              ) : (
                <Lock size={13} />
              )
            }
            aria-label={`Make "${entry.title}" ${nextVisibility}`}
            disabled={updatingVisibility}
            onClick={() => onToggleVisibility(entry)}
            className="mt-0.5 shrink-0"
          >
            {updatingVisibility ? "Saving" : visibilityLabel}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <div className="ml-9 mt-3 rounded-card border border-glass-border bg-background/40 p-3">
          <div className="grid gap-3">
            <Textarea
              label="Work entry"
              value={draftTitle}
              onChange={(event) => setDraftTitle(event.target.value)}
              maxLength={200}
              rows={2}
            />
            <Textarea
              label="Notes"
              value={draftAnnotation}
              onChange={(event) => setDraftAnnotation(event.target.value)}
              maxLength={4000}
              rows={3}
            />
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <Select
                label="Project"
                value={draftProjectId}
                onChange={(event) => setDraftProjectId(event.target.value)}
              >
                <option value="">No project</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.title}
                  </option>
                ))}
              </Select>
              <Button
                variant="secondary"
                onClick={() => {
                  resetDraft();
                  setEditing(false);
                }}
              >
                Cancel
              </Button>
              <Button
                leftIcon={<Save size={14} />}
                disabled={!draftTitle.trim() || savingEdit}
                onClick={() => {
                  onSaveEdit(entry, {
                    title: draftTitle,
                    annotation: draftAnnotation,
                    projectId: draftProjectId || null,
                  });
                }}
              >
                {savingEdit ? "Saving" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

interface NeedItem {
  key: string;
  icon: ReactNode;
  text: string;
  actionLabel: string;
  href?: string;
  onClick?: () => void;
}

function NeedRow({
  icon,
  text,
  actionLabel,
  href,
  onClick,
}: Omit<NeedItem, "key">) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
          {icon}
        </span>
        <span className="text-[13px] text-foreground">{text}</span>
      </div>
      {href ? (
        <Button
          asChild
          variant="ghost"
          size="sm"
          rightIcon={<ArrowRight size={14} />}
        >
          <Link href={href}>{actionLabel}</Link>
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          rightIcon={<ArrowRight size={14} />}
          onClick={onClick}
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

function sourceBreakdown(day: WorkActivityHeatMapDay): string {
  const parts = [
    ["GitHub", day.sources.github],
    ["MCP", day.sources.mcp],
    ["CLI", day.sources.cli],
    ["Manual", day.sources.manual],
    ["Source", day.sources.artifact],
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
  // The VelocityGraph primitive owns the grid + intensity + legend; we map
  // the heatmap days onto it and carry the per-day source breakdown as the
  // hover title. Absolute thresholds keep the ledger meaning stable.
  const velocity: VelocityDay[] = days.slice(-91).map((day) => ({
    date: day.dateKey,
    count: day.total,
    title: `${day.dateKey}: ${day.total} event${
      day.total === 1 ? "" : "s"
    } · ${sourceBreakdown(day)}`,
  }));

  return (
    <MaterialLayer tone="quiet" className="mt-6 rounded-shell p-4">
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
      <div className="mt-4 overflow-x-auto pb-1">
        <VelocityGraph data={velocity} intensity="absolute" />
      </div>
    </MaterialLayer>
  );
}

function VelocitySnapshot({
  loggedThisWeek,
  totalLog,
  activeDays,
  publicProjects,
}: {
  loggedThisWeek: number;
  totalLog: number;
  activeDays: number;
  publicProjects: number;
}) {
  const items = [
    { label: "This week", value: loggedThisWeek },
    { label: "Total logged", value: totalLog },
    { label: "Active days", value: activeDays },
    { label: "Public work", value: publicProjects },
  ];

  return (
    <MaterialLayer tone="strong" className="mt-6 rounded-shell p-3 sm:p-4">
      <div className="grid gap-2 sm:grid-cols-4">
        {items.map((item) => (
          <div
            key={item.label}
            className="rounded-card border border-glass-border bg-background/35 px-3 py-3"
          >
            <p className="text-[24px] font-semibold leading-none text-foreground tabular-nums">
              {item.value}
            </p>
            <p className="mt-1 text-[11px] text-foreground-secondary">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </MaterialLayer>
  );
}

function WorkEntryComposer({
  projects,
  onSaved,
  titleRef,
}: {
  projects: Project[];
  onSaved: () => void;
  titleRef: RefObject<HTMLTextAreaElement>;
}) {
  const [title, setTitle] = useState("");
  const [annotation, setAnnotation] = useState("");
  const [projectId, setProjectId] = useState("");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async () => {
    const trimmed = title.trim();
    if (!trimmed || saving) {
      return;
    }

    setSaving(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }

      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: trimmed,
          annotation: annotation.trim() || undefined,
          projectId: projectId || undefined,
          visibility,
        }),
      });

      if (!res.ok) {
        toast.error("Could not log work");
        return;
      }

      setTitle("");
      setAnnotation("");
      setProjectId("");
      setVisibility("private");
      toast.success("Work logged");
      onSaved();
    } catch {
      toast.error("Could not log work");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MaterialLayer tone="strong" className="mb-4 rounded-shell p-3 sm:p-4">
      <div className="grid gap-3">
        <Textarea
          ref={titleRef}
          label="What shipped or changed?"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Shipped the onboarding preview"
          maxLength={200}
          rows={2}
        />
        <Textarea
          label="Notes"
          value={annotation}
          onChange={(event) => setAnnotation(event.target.value)}
          placeholder="What changed, why it matters, or where someone can inspect it"
          maxLength={4000}
          rows={3}
        />
        <div className="grid gap-3 sm:grid-cols-[1fr_160px_auto] sm:items-end">
          <Select
            label="Project"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
          >
            <option value="">No project</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </Select>
          <Select
            label="Visibility"
            value={visibility}
            onChange={(event) =>
              setVisibility(
                event.target.value === "public" ? "public" : "private",
              )
            }
          >
            <option value="private">Private</option>
            <option value="public">Public</option>
          </Select>
          <Button
            onClick={() => void handleSubmit()}
            disabled={!title.trim() || saving}
            leftIcon={<Plus size={14} />}
            className="sm:mb-0.5"
          >
            {saving ? "Logging" : "Log work"}
          </Button>
        </div>
      </div>
    </MaterialLayer>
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
  const workComposerRef = useRef<HTMLTextAreaElement>(null);
  const [updatingVisibilityId, setUpdatingVisibilityId] = useState<
    string | null
  >(null);
  const [savingEntryEditId, setSavingEntryEditId] = useState<string | null>(
    null,
  );
  const [requestingVouchEntryId, setRequestingVouchEntryId] = useState<
    string | null
  >(null);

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

  const focusWorkComposer = useCallback(() => {
    workComposerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    workComposerRef.current?.focus();
  }, []);

  const handleToggleEntryVisibility = useCallback(
    (entry: LogEntry) => {
      if (!entry.sourceEntryId || !entry.visibility || updatingVisibilityId) {
        return;
      }

      const nextVisibility =
        entry.visibility === "public" ? "private" : "public";
      setUpdatingVisibilityId(entry.sourceEntryId);

      void (async () => {
        try {
          const { getAuth } = await import("firebase/auth");
          const token = await getAuth().currentUser?.getIdToken();
          if (!token) {
            toast.error("Sign in required");
            return;
          }

          const res = await fetch(
            `/api/builder/work-entries/${entry.sourceEntryId}`,
            {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ visibility: nextVisibility }),
            },
          );

          if (!res.ok) {
            toast.error("Could not update visibility");
            return;
          }

          toast.success(
            nextVisibility === "public"
              ? "Work entry is public"
              : "Work entry is private",
          );
          void fetchData();
        } catch {
          toast.error("Could not update visibility");
        } finally {
          setUpdatingVisibilityId(null);
        }
      })();
    },
    [fetchData, updatingVisibilityId],
  );

  const handleSaveEntryEdit = useCallback(
    (
      entry: LogEntry,
      data: { title: string; annotation: string; projectId: string | null },
    ) => {
      if (!entry.sourceEntryId || savingEntryEditId) {
        return;
      }

      const title = data.title.trim();
      if (!title) {
        toast.error("Work entry needs a title");
        return;
      }

      setSavingEntryEditId(entry.sourceEntryId);

      void (async () => {
        try {
          const { getAuth } = await import("firebase/auth");
          const token = await getAuth().currentUser?.getIdToken();
          if (!token) {
            toast.error("Sign in required");
            return;
          }

          const res = await fetch(
            `/api/builder/work-entries/${entry.sourceEntryId}`,
            {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                title,
                annotation: data.annotation.trim(),
                projectId: data.projectId,
              }),
            },
          );

          if (!res.ok) {
            toast.error("Could not update work entry");
            return;
          }

          toast.success("Work entry updated");
          void fetchData();
        } catch {
          toast.error("Could not update work entry");
        } finally {
          setSavingEntryEditId(null);
        }
      })();
    },
    [fetchData, savingEntryEditId],
  );

  const handleRequestVouch = useCallback(
    (entry: LogEntry) => {
      if (!entry.sourceEntryId || requestingVouchEntryId) {
        return;
      }

      if (!entry.projectId) {
        toast.info("Attach this work to a project before requesting a vouch.");
        return;
      }

      setRequestingVouchEntryId(entry.sourceEntryId);

      void (async () => {
        try {
          const { getAuth } = await import("firebase/auth");
          const token = await getAuth().currentUser?.getIdToken();
          if (!token) {
            toast.error("Sign in required");
            return;
          }

          const res = await fetch("/api/builder/me/vouch-tokens", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              projectId: entry.projectId,
              note: `Can you vouch for this work: ${entry.title}`,
            }),
          });

          if (!res.ok) {
            toast.error("Could not create vouch link");
            return;
          }

          const data = (await res.json()) as { url?: string };
          if (!data.url) {
            toast.error("Could not create vouch link");
            return;
          }

          if (typeof navigator !== "undefined" && navigator.clipboard) {
            await navigator.clipboard.writeText(data.url);
            toast.success("Vouch link copied");
          } else {
            toast.success("Vouch link created");
          }
        } catch {
          toast.error("Could not create vouch link");
        } finally {
          setRequestingVouchEntryId(null);
        }
      })();
    },
    [requestingVouchEntryId],
  );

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
  const activeDays = workHeatMap.filter((day) => day.total > 0).length;
  const publicProjects = sortedProjects.filter(
    (project) => project.privacy === "public",
  ).length;
  const sourceItems: SourceDockItem[] = [
    {
      id: "mcp",
      label: "MCP",
      detail: builder.hasApiKey
        ? "Claude and Cursor can write work into this record."
        : "Create an API key when you want agents to log work.",
      state: builder.hasApiKey ? "connected" : "idle",
      icon: <Bot size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
    },
    {
      id: "github",
      label: "GitHub",
      detail: hasGithub
        ? "Commits and releases can become work signals."
        : "Optional, connect only when repos should feed the log.",
      state: hasGithub ? "connected" : "idle",
      icon: <Github size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
    },
    {
      id: "cli",
      label: "CLI",
      detail: "Local pushes are queued as the next source surface.",
      state: "soon",
      icon: <Terminal size={15} strokeWidth={1.6} />,
    },
  ];

  // Synthesized next actions, only from facts that are true.
  const drafts = sortedProjects.filter((p) => p.privacy !== "public");
  const needs: NeedItem[] = [];
  if (drafts[0]) {
    needs.push({
      key: "drafts",
      icon: <Upload size={13} strokeWidth={1.7} />,
      text: `${drafts.length} project${drafts.length > 1 ? "s" : ""} ready to publish`,
      actionLabel: drafts.length > 1 ? "Review" : "Publish",
      href: `/app/${drafts[0].id}`,
    });
  }
  if (!builder.hasApiKey && !hasGithub) {
    needs.push({
      key: "connect",
      icon: <Plug size={13} strokeWidth={1.7} />,
      text: "Connect a source so your work logs itself",
      actionLabel: "Connect",
      href: "/app/settings#sources",
    });
  }
  if (allLog.length > 0 && loggedThisWeek === 0) {
    needs.push({
      key: "stale",
      icon: <PenLine size={13} strokeWidth={1.7} />,
      text: "Nothing logged this week — add what you shipped",
      actionLabel: "Log",
      onClick: focusWorkComposer,
    });
  }

  return (
    <PageShell contentClassName="max-w-[1000px] pb-24">
      <PageHeader
        eyebrow="Buffalo Projects"
        title="Your work"
        description={`${builder.name ? `${builder.name.split(" ")[0]}, everything` : "Everything"} you have shipped, sourced, and made ready to send.`}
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

      <VelocitySnapshot
        loggedThisWeek={loggedThisWeek}
        totalLog={allLog.length}
        activeDays={activeDays}
        publicProjects={publicProjects}
      />

      <SourceStatusDock
        className="mt-4"
        title="Source dock"
        caption="These are the inputs that can feed the work record. Nothing reads as connected unless the source is actually available."
        items={sourceItems}
      />

      {needs.length > 0 && (
        <MaterialLayer tone="quiet" className="mt-6 rounded-shell p-4">
          <h2 className="text-[15px] font-semibold text-foreground">
            Needs you
          </h2>
          <div className="mt-1 divide-y divide-border/50">
            {needs.map(({ key, ...rest }) => (
              <NeedRow key={key} {...rest} />
            ))}
          </div>
        </MaterialLayer>
      )}

      <WorkActivityHeatMap days={workHeatMap} />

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
            onClick={focusWorkComposer}
          >
            Log something
          </Button>
        </div>
        <WorkEntryComposer
          projects={sortedProjects}
          onSaved={() => void fetchData()}
          titleRef={workComposerRef}
        />
        <MaterialLayer tone="quiet" className="rounded-shell p-4">
          {logGroups.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-[13px] text-foreground-secondary">
                Nothing logged yet. Paste one thing you shipped.
              </p>
              <Button
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={focusWorkComposer}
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
                    {collapseBursts(group.entries).map((entry) => (
                      <LogRow
                        key={entry.id}
                        entry={entry}
                        projects={sortedProjects}
                        onToggleVisibility={handleToggleEntryVisibility}
                        onSaveEdit={handleSaveEntryEdit}
                        onRequestVouch={handleRequestVouch}
                        requestingVouch={
                          entry.sourceEntryId === requestingVouchEntryId
                        }
                        savingEdit={entry.sourceEntryId === savingEntryEditId}
                        updatingVisibility={
                          entry.sourceEntryId === updatingVisibilityId
                        }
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
        </MaterialLayer>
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

      <NewProjectModal
        open={newProjectOpen}
        onClose={() => setNewProjectOpen(false)}
        onCreated={() => void fetchData()}
        initialMode={newProjectMode}
      />
      <MobileActionDock
        actions={[
          {
            id: "log",
            label: "Log",
            icon: <Plus size={14} />,
            onClick: focusWorkComposer,
            primary: true,
          },
          {
            id: "public",
            label: "Public page",
            icon: <ExternalLink size={14} />,
            href: publicHref,
          },
          {
            id: "settings",
            label: "Settings",
            icon: <Settings size={14} />,
            href: "/app/settings",
          },
        ]}
      />
    </PageShell>
  );
}
