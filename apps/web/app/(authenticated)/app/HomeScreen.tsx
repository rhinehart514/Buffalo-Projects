"use client";

import {
  ArrowLeft,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  ExternalLink,
  Github,
  Lock,
  PenLine,
  Plug,
  Plus,
  Save,
  Settings,
  Terminal,
  Upload,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { toast } from "sonner";

import { AgentPresence } from "./components/AgentPresence";
import { LiveTail } from "./components/LiveTail";
import { MatchesInbox } from "./components/MatchesInbox";
import { NewProjectModal } from "./components/NewProjectModal";
import { OwnerVouches } from "./components/OwnerVouches";
import { TheField } from "./components/TheField";
import { useAppData } from "./hooks/useAppData";
import {
  buildWorkLog,
  collapseBursts,
  groupLogEntries,
  type LogActorKind,
  type LogEntry,
} from "./lib/workLog";
import { isProjectLive } from "./projects/projects-proof-triage";

import {
  Badge,
  BadgeDot,
  Button,
  Drawer,
  EmptyState,
  Filter,
  MaterialLayer,
  MobileActionDock,
  PageHeader,
  PageShell,
  ProvenanceReadiness,
  Select,
  Skeleton,
  Textarea,
  VelocityGraph,
  type ProvenanceCounts,
  type SourceDockItem,
  type VelocityDay,
} from "@/components/ui-next";
import type { Project, WorkActivityHeatMapDay } from "@/types/domain";

// ─── Time helpers ────────────────────────────────────────────────────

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

/** Local YYYY-MM-DD key, to match a log entry's date against a heat-map day. */
function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Desktop = two-pane in place; mobile = inspector opens as a drawer. */
function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isDesktop;
}

function actorIcon(kind: LogActorKind, size = 14) {
  switch (kind) {
    case "github":
      return <Github size={size} strokeWidth={1.5} />;
    case "agent":
      return <Bot size={size} strokeWidth={1.5} />;
    case "cli":
      return <Terminal size={size} strokeWidth={1.5} />;
    default:
      return <PenLine size={size} strokeWidth={1.5} />;
  }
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

// ─── Source filter chips ─────────────────────────────────────────────

type ActorFilter = "all" | LogActorKind;

const ACTOR_FILTERS: Array<{ id: ActorFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "you", label: "You" },
  { id: "github", label: "GitHub" },
  { id: "agent", label: "AI" },
  { id: "cli", label: "CLI" },
];

// ─── Quick-log composer (always visible, optionally scoped to a project) ─

function QuickLog({
  projects,
  fixedProjectId,
  onSaved,
  titleRef,
}: {
  projects: Project[];
  fixedProjectId?: string;
  onSaved: () => void;
  titleRef?: RefObject<HTMLTextAreaElement>;
}) {
  const [title, setTitle] = useState("");
  const [annotation, setAnnotation] = useState("");
  const [projectId, setProjectId] = useState(fixedProjectId ?? "");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [expanded, setExpanded] = useState(false);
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
          projectId: (fixedProjectId ?? projectId) || undefined,
          visibility,
        }),
      });
      if (!res.ok) {
        toast.error("Could not log work");
        return;
      }
      setTitle("");
      setAnnotation("");
      if (!fixedProjectId) {
        setProjectId("");
      }
      setVisibility("private");
      setExpanded(false);
      toast.success("Work logged");
      onSaved();
    } catch {
      toast.error("Could not log work");
    } finally {
      setSaving(false);
    }
  };

  return (
    <MaterialLayer tone="strong" className="rounded-shell p-3">
      <Textarea
        ref={titleRef}
        label={
          fixedProjectId
            ? "Log an update to this project"
            : "What shipped or changed?"
        }
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        onFocus={() => setExpanded(true)}
        placeholder="Shipped the onboarding preview"
        maxLength={200}
        rows={expanded ? 2 : 1}
      />
      {expanded ? (
        <div className="mt-3 grid gap-3">
          <Textarea
            label="Notes"
            value={annotation}
            onChange={(event) => setAnnotation(event.target.value)}
            placeholder="What changed, why it matters, or where to inspect it"
            maxLength={4000}
            rows={2}
          />
          <div className="grid gap-2 sm:grid-cols-[1fr_140px_auto] sm:items-end">
            {fixedProjectId ? (
              <div />
            ) : (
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
            )}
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
      ) : null}
    </MaterialLayer>
  );
}

// ─── Compact, selectable log row (master) ────────────────────────────

function LogListRow({
  entry,
  projectTitle,
  selected,
  onSelect,
}: {
  entry: LogEntry;
  projectTitle?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-start gap-3 rounded-card px-3 py-3 text-left transition-colors ${
        selected
          ? "bg-primary/10 shadow-[inset_2px_0_0_0_hsl(var(--primary))]"
          : "hover:bg-muted/50"
      }`}
    >
      <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
        {actorIcon(entry.actor.kind)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="line-clamp-1 flex-1 text-[13px] text-foreground">
            {entry.title}
          </span>
          {entry.visibility ? (
            <span
              className={`size-1.5 shrink-0 rounded-full ${
                entry.visibility === "public"
                  ? "bg-primary"
                  : "bg-muted-foreground/50"
              }`}
              aria-label={entry.visibility === "public" ? "Public" : "Private"}
            />
          ) : null}
        </span>
        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-foreground-secondary">
          <span>{formatActivityDate(entry.date)}</span>
          <span className="opacity-60">{entry.actor.label}</span>
          {projectTitle ? (
            <span className="opacity-60">→ {projectTitle}</span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

// ─── Entry inspector (detail) ────────────────────────────────────────

function EntryInspector({
  entry,
  projects,
  projectTitle,
  onBack,
  onToggleVisibility,
  onSaveEdit,
  onRequestVouch,
  requestingVouch,
  savingEdit,
  updatingVisibility,
  showBack,
}: {
  entry: LogEntry;
  projects: Project[];
  projectTitle?: string;
  onBack: () => void;
  onToggleVisibility: (entry: LogEntry) => void;
  onSaveEdit: (
    entry: LogEntry,
    data: { title: string; annotation: string; projectId: string | null },
  ) => void;
  onRequestVouch: (entry: LogEntry) => void;
  requestingVouch?: boolean;
  savingEdit?: boolean;
  updatingVisibility?: boolean;
  showBack: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(entry.title);
  const [draftAnnotation, setDraftAnnotation] = useState(
    entry.annotation ?? "",
  );
  const [draftProjectId, setDraftProjectId] = useState(entry.projectId ?? "");

  // Reset the editor when a different entry is selected.
  useEffect(() => {
    setEditing(false);
    setDraftTitle(entry.title);
    setDraftAnnotation(entry.annotation ?? "");
    setDraftProjectId(entry.projectId ?? "");
  }, [entry.id, entry.title, entry.annotation, entry.projectId]);

  const editable = Boolean(entry.sourceEntryId);
  const visibilityLabel = entry.visibility === "public" ? "Public" : "Private";
  const nextVisibility = entry.visibility === "public" ? "private" : "public";

  return (
    <div className="flex h-full flex-col">
      {showBack ? (
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft size={14} />}
          onClick={onBack}
          className="mb-3 self-start"
        >
          Back
        </Button>
      ) : null}

      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
          {actorIcon(entry.actor.kind, 16)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">
            {entry.title}
          </h2>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-[12px] text-foreground-secondary">
            <span>{formatActivityDate(entry.date)}</span>
            <span className="opacity-60">{entry.actor.label}</span>
            {contributionLabel(entry.contributionStatus) ? (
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
            ) : null}
          </p>
        </div>
      </div>

      {entry.annotation && !editing ? (
        <p className="mt-3 whitespace-pre-wrap text-[13px] leading-6 text-foreground-secondary">
          {entry.annotation}
        </p>
      ) : null}

      {projectTitle && !editing ? (
        <p className="mt-3 text-[12px] text-foreground-secondary">
          Project: <span className="text-foreground">{projectTitle}</span>
        </p>
      ) : null}

      {editing ? (
        <div className="mt-4 grid gap-3">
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
            rows={4}
          />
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
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setDraftTitle(entry.title);
                setDraftAnnotation(entry.annotation ?? "");
                setDraftProjectId(entry.projectId ?? "");
                setEditing(false);
              }}
            >
              Cancel
            </Button>
            <Button
              leftIcon={<Save size={14} />}
              disabled={!draftTitle.trim() || savingEdit}
              onClick={() =>
                onSaveEdit(entry, {
                  title: draftTitle,
                  annotation: draftAnnotation,
                  projectId: draftProjectId || null,
                })
              }
            >
              {savingEdit ? "Saving" : "Save"}
            </Button>
          </div>
        </div>
      ) : editable ? (
        <div className="mt-5 flex flex-wrap gap-2 border-t border-border/50 pt-4">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<PenLine size={14} />}
            onClick={() => setEditing(true)}
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              entry.visibility === "public" ? (
                <ExternalLink size={14} />
              ) : (
                <Lock size={14} />
              )
            }
            aria-label={`Make "${entry.title}" ${nextVisibility}`}
            disabled={updatingVisibility}
            onClick={() => onToggleVisibility(entry)}
          >
            {updatingVisibility ? "Saving" : visibilityLabel}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<CheckCircle2 size={14} />}
            disabled={requestingVouch}
            onClick={() => onRequestVouch(entry)}
          >
            {requestingVouch ? "Creating" : "Request vouch"}
          </Button>
        </div>
      ) : (
        <p className="mt-5 border-t border-border/50 pt-4 text-[12px] text-foreground-secondary">
          This entry comes from a connected source and is edited where it
          originated.
        </p>
      )}
    </div>
  );
}

// ─── Project inspector (detail) ──────────────────────────────────────

function ProjectInspector({
  project,
  entries,
  projectMap,
  onBack,
  onSaved,
  onSelectEntry,
  selectedEntryId,
  showBack,
}: {
  project: Project;
  entries: LogEntry[];
  projectMap: Map<string, Project>;
  onBack: () => void;
  onSaved: () => void;
  onSelectEntry: (id: string) => void;
  selectedEntryId: string | null;
  showBack: boolean;
}) {
  const isLive = isProjectLive(project);
  return (
    <div className="flex h-full flex-col">
      {showBack ? (
        <Button
          variant="ghost"
          size="sm"
          leftIcon={<ArrowLeft size={14} />}
          onClick={onBack}
          className="mb-3 self-start"
        >
          All work
        </Button>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[16px] font-semibold leading-snug text-foreground">
            {project.title}
          </h2>
          <p className="mt-1 flex items-center gap-2 text-[12px] text-foreground-secondary">
            <Badge
              variant={isLive ? "primary" : "secondary"}
              appearance="light"
              size="sm"
            >
              <BadgeDot />
              {isLive ? "live" : "draft"}
            </Badge>
            <span>Updated {timeAgo(project.lastActiveAt)}</span>
          </p>
        </div>
        <Button
          asChild
          variant="secondary"
          size="sm"
          rightIcon={<ArrowUpRight size={14} />}
        >
          <Link href={`/app/${project.id}`}>Full workspace</Link>
        </Button>
      </div>

      {project.description ? (
        <p className="mt-3 line-clamp-3 text-[13px] leading-6 text-foreground-secondary">
          {project.description}
        </p>
      ) : null}

      <div className="mt-4">
        <QuickLog projects={[]} fixedProjectId={project.id} onSaved={onSaved} />
      </div>

      <p className="mb-1 mt-5 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
        Work on this project
      </p>
      {entries.length === 0 ? (
        <p className="text-[12px] text-foreground-secondary">
          Nothing logged to this project yet. Add the first update above.
        </p>
      ) : (
        <div className="flex flex-col">
          {entries.slice(0, 12).map((entry) => (
            <LogListRow
              key={entry.id}
              entry={entry}
              projectTitle={
                entry.projectId
                  ? projectMap.get(entry.projectId)?.title
                  : undefined
              }
              selected={entry.id === selectedEntryId}
              onSelect={() => onSelectEntry(entry.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Pulse inspector (resting state — relocated meta-chrome) ─────────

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
  const button = href ? (
    <Button asChild variant="ghost" size="sm">
      <Link href={href}>{actionLabel}</Link>
    </Button>
  ) : (
    <Button variant="ghost" size="sm" onClick={onClick}>
      {actionLabel}
    </Button>
  );
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
          {icon}
        </span>
        <span className="text-[13px] text-foreground">{text}</span>
      </div>
      {button}
    </div>
  );
}

// Linear-style connected-source rows: icon · name · state · action.
function SourceList({ items }: { items: SourceDockItem[] }) {
  return (
    <div className="flex flex-col divide-y divide-border/50">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex items-start justify-between gap-3 py-3"
        >
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
              {item.icon}
            </span>
            <div className="min-w-0">
              <p className="text-[13px] text-foreground">{item.label}</p>
              <p className="mt-0.5 text-[11px] leading-4 text-foreground-secondary">
                {item.detail}
              </p>
            </div>
          </div>
          <div className="shrink-0 pt-0.5">
            {item.state === "connected" ? (
              <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-secondary">
                <span className="size-1.5 rounded-full bg-primary" />
                Connected
              </span>
            ) : item.state === "soon" ? (
              <span className="text-[12px] text-foreground-tertiary">Soon</span>
            ) : item.href ? (
              <Button
                asChild
                variant="ghost"
                size="sm"
                rightIcon={<ArrowUpRight size={13} />}
              >
                <Link href={item.href}>Connect</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

// Full-width GitHub-style contribution band. Owns the activity story so the
// rail never has to compress it. Clicking a day filters the log below.
function ActivityBand({
  heatMap,
  totalEvents,
  activeDays,
  loggedThisWeek,
  selectedDate,
  onSelectDay,
}: {
  heatMap: WorkActivityHeatMapDay[];
  totalEvents: number;
  activeDays: number;
  loggedThisWeek: number;
  selectedDate: string | null;
  onSelectDay: (date: string) => void;
}) {
  const velocity: VelocityDay[] = heatMap.map((day) => ({
    date: day.dateKey,
    count: day.total,
    title: `${day.dateKey}: ${day.total} event${
      day.total === 1 ? "" : "s"
    } · ${sourceBreakdown(day)}`,
  }));

  return (
    <MaterialLayer tone="quiet" className="mt-2 rounded-shell p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-semibold text-foreground">
          Work activity
        </h2>
        <p className="text-[12px] text-foreground-secondary tabular-nums">
          {totalEvents} contributions · {activeDays} active days ·{" "}
          {loggedThisWeek} logged this week
        </p>
      </div>
      <div className="mt-4 overflow-x-auto pb-1">
        <VelocityGraph
          data={velocity}
          intensity="absolute"
          size="md"
          showMonths
          showWeekdays
          onSelectDay={onSelectDay}
          selectedDate={selectedDate ?? undefined}
        />
      </div>
    </MaterialLayer>
  );
}

function PulseInspector({
  sourceItems,
  needs,
  agentEntries,
  agentWriteCount,
  provenanceCounts,
  leadProjectId,
  onVouchChanged,
}: {
  sourceItems: SourceDockItem[];
  needs: NeedItem[];
  agentEntries: LogEntry[];
  agentWriteCount: number;
  provenanceCounts: ProvenanceCounts;
  leadProjectId: string | null;
  onVouchChanged: () => void;
}) {
  return (
    <div className="flex h-full flex-col gap-6">
      {provenanceCounts.total > 0 ? (
        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
            Record backing
          </p>
          <ProvenanceReadiness counts={provenanceCounts} />
        </div>
      ) : null}

      {needs.length > 0 ? (
        <div>
          <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
            Needs you
          </p>
          <div className="divide-y divide-border/50">
            {needs.map(({ key, ...rest }) => (
              <NeedRow key={key} {...rest} />
            ))}
          </div>
        </div>
      ) : null}

      <div>
        <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
          Witnessed work
        </p>
        <OwnerVouches
          leadProjectId={leadProjectId}
          onChanged={onVouchChanged}
        />
      </div>

      <AgentPresence
        agentEntries={agentEntries}
        agentWriteCount={agentWriteCount}
        readsTracked={false}
      />

      <div>
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
          Sources
        </p>
        <SourceList items={sourceItems} />
      </div>
    </div>
  );
}

// ─── Record hero (young workspace — the record as an object) ─────────
// For the first handful of entries the hub leads with the thing the builder
// just made and one clear way to make it count — not an empty activity graph.
// It graduates into the full console once a real cadence exists, so the
// post-signup moment goes up instead of down.
function RecordHero({
  project,
  nextStep,
  showCadenceHint,
}: {
  project: Project;
  nextStep: NeedItem | null;
  showCadenceHint: boolean;
}) {
  const isLive = isProjectLive(project);
  return (
    <MaterialLayer tone="strong" className="rounded-shell p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-wide text-foreground-secondary">
          Your record
        </p>
        <Badge
          variant={isLive ? "primary" : "secondary"}
          appearance="light"
          size="sm"
          animated={false}
          className="rounded-full"
        >
          {isLive ? "Public" : "Private"}
        </Badge>
      </div>

      <h2 className="mt-3 text-[20px] font-semibold leading-snug text-foreground">
        {project.title}
      </h2>
      <p className="mt-1.5 flex items-center gap-2 text-[12px] text-foreground-secondary">
        <Badge
          variant={isLive ? "primary" : "secondary"}
          appearance="light"
          size="sm"
        >
          <BadgeDot />
          {isLive ? "live" : "draft"}
        </Badge>
        <span>Updated {timeAgo(project.lastActiveAt)}</span>
      </p>

      {project.description ? (
        <p className="mt-3 line-clamp-2 text-[13px] leading-6 text-foreground-secondary">
          {project.description}
        </p>
      ) : null}

      {nextStep ? (
        <div className="mt-4 flex flex-col gap-3 border-t border-border/50 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-start gap-2.5 text-[13px] leading-5 text-foreground">
            <span className="mt-px flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-foreground-secondary">
              {nextStep.icon}
            </span>
            {nextStep.text}
          </span>
          {nextStep.href ? (
            <Button
              asChild
              size="sm"
              className="shrink-0 self-start sm:self-auto"
            >
              <Link href={nextStep.href}>{nextStep.actionLabel}</Link>
            </Button>
          ) : (
            <Button
              size="sm"
              className="shrink-0 self-start sm:self-auto"
              onClick={nextStep.onClick}
            >
              {nextStep.actionLabel}
            </Button>
          )}
        </div>
      ) : null}

      {showCadenceHint ? (
        <p className="mt-3 text-[11.5px] leading-4 text-foreground-tertiary">
          Your activity graph appears here once you&apos;ve logged across a few
          days.
        </p>
      ) : null}
    </MaterialLayer>
  );
}

// ─── Main: the work console ──────────────────────────────────────────

export function HomeScreen() {
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const {
    viewState,
    setViewState,
    builder,
    projects,
    vouches,
    workEntries,
    workHeatMap,
    refreshAgo,
    fetchData,
  } = useAppData();

  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [newProjectMode, setNewProjectMode] = useState<"url" | "photo">("url");
  const workComposerRef = useRef<HTMLTextAreaElement>(null);

  const [actorFilter, setActorFilter] = useState<ActorFilter>("all");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeDay, setActiveDay] = useState<string | null>(null);
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);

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

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("github") === "connected") {
      toast.success("GitHub connected");
    }
    if (params.get("github") === "error") {
      toast.error("GitHub connection failed");
    }
  }, []);

  const openNewProject = useCallback((mode: "url" | "photo" = "url") => {
    setNewProjectMode(mode);
    setNewProjectOpen(true);
  }, []);

  const focusWorkComposer = useCallback(() => {
    workComposerRef.current?.focus();
    workComposerRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, []);

  // ⌘K / Ctrl+K focuses the quick-log composer.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        focusWorkComposer();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focusWorkComposer]);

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

  const sortedProjects = useMemo(
    () =>
      [...projects].sort(
        (a, b) =>
          new Date(b.lastActiveAt).getTime() -
          new Date(a.lastActiveAt).getTime(),
      ),
    [projects],
  );
  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects],
  );

  const allLog = useMemo(() => buildWorkLog(workEntries), [workEntries]);

  const filteredLog = useMemo(
    () =>
      allLog.filter((entry) => {
        if (actorFilter !== "all" && entry.actor.kind !== actorFilter) {
          return false;
        }
        if (activeProjectId && entry.projectId !== activeProjectId) {
          return false;
        }
        if (activeDay && toDateKey(new Date(entry.date)) !== activeDay) {
          return false;
        }
        return true;
      }),
    [allLog, actorFilter, activeProjectId, activeDay],
  );

  const logGroups = useMemo(() => groupLogEntries(filteredLog), [filteredLog]);

  const selectedEntry = useMemo(
    () => allLog.find((entry) => entry.id === selectedEntryId) ?? null,
    [allLog, selectedEntryId],
  );
  const activeProject = activeProjectId
    ? (projectMap.get(activeProjectId) ?? null)
    : null;

  const weekAgo = Date.now() - 7 * 86_400_000;
  const loggedThisWeek = allLog.filter(
    (e) => e.date && new Date(e.date).getTime() >= weekAgo,
  ).length;
  const activeDays = workHeatMap.filter((day) => day.total > 0).length;
  const totalEvents = workHeatMap.reduce((sum, day) => sum + day.total, 0);

  // Record backing — how much of the record is evidence, not claim. A
  // tool-logged entry (github/cli/agent) carries a source; a hand-typed one
  // ("you") is an unbacked claim. This is the receipt idea made measurable —
  // deliberately not a field-completion percentage.
  const provenanceCounts: ProvenanceCounts = {
    total: allLog.length,
    sourced: allLog.filter((e) => e.actor.kind !== "you").length,
    dated: allLog.filter(
      (e) => e.date && !Number.isNaN(new Date(e.date).getTime()),
    ).length,
    witnessed: vouches.length,
  };

  const hasGithub = Boolean(builder?.githubUsername);

  // ── Loading / empty states ──
  if (viewState === "loading") {
    return (
      <PageShell contentClassName="max-w-[1200px]">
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

  // "Connected" for the CLI means observed CLI writes, not a key existing —
  // a credential proves capability, only an entry proves the tool ran.
  const cliHasLogged = workEntries.some((entry) => entry.source === "cli");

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
      detail: cliHasLogged
        ? "Work logged from your terminal lands in this record."
        : "Install buffalo-projects and log work from your terminal.",
      state: cliHasLogged ? "connected" : "idle",
      icon: <Terminal size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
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
  if (!builder.hasApiKey && !hasGithub && !cliHasLogged) {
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

  // ── Empty → alive arc ──
  // The hub is state-aware for its first entries, then graduates into the
  // console. "Young" = little volume yet; "cadence" = enough active days that
  // a contribution graph actually shows a pattern (below that it reads as
  // "you've done nothing" — the wrong first impression).
  const leadProject = sortedProjects[0] ?? null;
  const recordIsYoung = allLog.length <= 5;
  const hasCadence = activeDays >= 5;
  const showActivityBand = !recordIsYoung && hasCadence;
  const showRecordHero = recordIsYoung && Boolean(leadProject);

  // The single most important next move — pulled out of the rail so a
  // first-time builder can't miss it. Publish leads because a live, vouchable
  // record is the whole point (and the thing the public page needs).
  const leadIsDraft = leadProject ? leadProject.privacy !== "public" : false;
  let primaryNextStep: NeedItem | null = null;
  if (leadProject && leadIsDraft) {
    primaryNextStep = {
      key: "publish-lead",
      icon: <Upload size={13} strokeWidth={1.7} />,
      text: "Publish it so it can be seen and vouched for.",
      actionLabel: "Publish",
      href: `/app/${leadProject.id}`,
    };
  } else if (leadProject && vouches.length === 0) {
    primaryNextStep = {
      key: "vouch",
      icon: <CheckCircle2 size={13} strokeWidth={1.7} />,
      text: "Ask someone who saw the work to vouch for it.",
      actionLabel: "Request a vouch",
      href: `/app/${leadProject.id}`,
    };
  } else if (!builder.hasApiKey && !hasGithub && !cliHasLogged) {
    primaryNextStep = {
      key: "connect",
      icon: <Plug size={13} strokeWidth={1.7} />,
      text: "Connect a source so your record keeps itself current.",
      actionLabel: "Connect",
      href: "/app/settings#sources",
    };
  } else {
    primaryNextStep = {
      key: "log",
      icon: <PenLine size={13} strokeWidth={1.7} />,
      text: "Keep logging what you ship.",
      actionLabel: "Log work",
      onClick: focusWorkComposer,
    };
  }

  // ── Living-hub signals (all derived from real data) ──
  // Agent-written entries (last 30d) — the real "an AI co-pilot wrote here"
  // signal. Reads of the /json record are not instrumented, so AgentPresence
  // is told readsTracked=false and never shows a read count.
  const agentEntries = allLog.filter(
    (e) =>
      e.actor.kind === "agent" &&
      e.date &&
      Date.now() - new Date(e.date).getTime() <= 30 * 86_400_000,
  );
  // Connected, streaming sources light the LiveTail pulse — real wires only.
  const connectedSources = [builder.hasApiKey, hasGithub, cliHasLogged].filter(
    Boolean,
  ).length;
  // The Field's energy scales with real recent cadence (never idle-faked).
  const fieldIntensity = Math.max(
    0,
    Math.min(
      1,
      0.6 * Math.min(1, loggedThisWeek / 6) + 0.4 * Math.min(1, activeDays / 4),
    ),
  );
  // Groups handed to LiveTail with bursts already collapsed (it renders as-is).
  const liveGroups = logGroups.map((group) => ({
    label: group.label,
    entries: collapseBursts(group.entries),
  }));

  const selectEntry = (id: string) => {
    setSelectedEntryId(id);
  };
  const clearEntry = () => setSelectedEntryId(null);
  const selectProject = (id: string) => {
    setActiveProjectId(id);
    setSelectedEntryId(null);
  };
  const clearProject = () => {
    setActiveProjectId(null);
    setSelectedEntryId(null);
  };
  const handleSelectDay = (date: string) => {
    setActiveDay((current) => (current === date ? null : date));
    setSelectedEntryId(null);
  };

  const projectEntriesForInspector = activeProject
    ? allLog.filter((e) => e.projectId === activeProject.id)
    : [];

  // What the inspector shows. Precedence: entry > project > pulse.
  const inspector: ReactNode = selectedEntry ? (
    <EntryInspector
      entry={selectedEntry}
      projects={sortedProjects}
      projectTitle={
        selectedEntry.projectId
          ? projectMap.get(selectedEntry.projectId)?.title
          : undefined
      }
      onBack={clearEntry}
      showBack={!isDesktop || Boolean(activeProjectId)}
      onToggleVisibility={handleToggleEntryVisibility}
      onSaveEdit={handleSaveEntryEdit}
      onRequestVouch={handleRequestVouch}
      requestingVouch={selectedEntry.sourceEntryId === requestingVouchEntryId}
      savingEdit={selectedEntry.sourceEntryId === savingEntryEditId}
      updatingVisibility={selectedEntry.sourceEntryId === updatingVisibilityId}
    />
  ) : activeProject ? (
    <ProjectInspector
      project={activeProject}
      entries={projectEntriesForInspector}
      projectMap={projectMap}
      onBack={clearProject}
      showBack
      onSaved={() => void fetchData()}
      onSelectEntry={selectEntry}
      selectedEntryId={selectedEntryId}
    />
  ) : (
    <PulseInspector
      sourceItems={sourceItems}
      needs={needs}
      agentEntries={agentEntries}
      agentWriteCount={agentEntries.length}
      provenanceCounts={provenanceCounts}
      leadProjectId={leadProject?.id ?? null}
      onVouchChanged={() => void fetchData()}
    />
  );

  // On mobile, a selection opens the inspector as a drawer.
  const mobileInspectorOpen =
    !isDesktop && Boolean(selectedEntryId || activeProjectId);

  const workPane = (
    <div className="min-w-0">
      {showRecordHero && leadProject ? (
        <div className="mb-4">
          <RecordHero
            project={leadProject}
            nextStep={primaryNextStep}
            showCadenceHint={!hasCadence}
          />
        </div>
      ) : null}

      <QuickLog
        projects={sortedProjects}
        onSaved={() => void fetchData()}
        titleRef={workComposerRef}
      />

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {ACTOR_FILTERS.map((filter) => (
          <Filter
            key={filter.id}
            size="sm"
            active={actorFilter === filter.id}
            onClick={() => setActorFilter(filter.id)}
          >
            {filter.label}
          </Filter>
        ))}
      </div>

      {sortedProjects.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Filter
            size="sm"
            tone="quiet"
            active={!activeProjectId}
            onClick={clearProject}
          >
            All projects
          </Filter>
          {sortedProjects.map((project) => (
            <Filter
              key={project.id}
              size="sm"
              tone="quiet"
              active={activeProjectId === project.id}
              onClick={() => selectProject(project.id)}
            >
              {project.title}
            </Filter>
          ))}
          <Filter
            size="sm"
            tone="quiet"
            onClick={() => openNewProject("url")}
            className="border-dashed text-foreground-secondary"
          >
            <Plus size={12} className="mr-1" /> New
          </Filter>
        </div>
      ) : null}

      {activeDay ? (
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[12px] text-foreground-secondary">
            Showing work from {activeDay}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setActiveDay(null)}>
            Clear day
          </Button>
        </div>
      ) : null}

      <MaterialLayer tone="quiet" className="mt-4 rounded-shell p-4">
        {logGroups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <p className="text-[13px] text-foreground-secondary">
              {allLog.length === 0
                ? leadProject
                  ? "Your project is in. Log an update to start the timeline."
                  : "Nothing logged yet. Paste one thing you shipped."
                : "No work matches these filters."}
            </p>
            {allLog.length === 0 ? (
              <Button
                size="sm"
                leftIcon={<Plus size={14} />}
                onClick={focusWorkComposer}
              >
                Log something
              </Button>
            ) : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setActorFilter("all");
                  clearProject();
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <LiveTail
            groups={liveGroups}
            projectTitleFor={(id) =>
              id ? projectMap.get(id)?.title : undefined
            }
            selectedEntryId={selectedEntryId}
            onSelectEntry={selectEntry}
            sourcesLive={connectedSources}
            refreshLabel={refreshAgo}
          />
        )}
      </MaterialLayer>
    </div>
  );

  return (
    <PageShell contentClassName="max-w-[1200px] pb-24">
      <div className="relative isolate">
        <TheField
          intensity={fieldIntensity}
          className="pointer-events-none absolute inset-x-0 -top-12 -z-10 h-52"
        />
        <PageHeader
          eyebrow="Buffalo Projects"
          title="Your work"
          actions={
            <>
              <Button asChild variant="ghost" leftIcon={<Settings size={16} />}>
                <Link href="/app/settings">Settings</Link>
              </Button>
              {builder.handle ? (
                <Button
                  asChild
                  variant="secondary"
                  leftIcon={<ExternalLink size={16} />}
                >
                  <Link href={`/b/${builder.handle}`}>Your public page</Link>
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  leftIcon={<ExternalLink size={16} />}
                  disabled
                  title="Set a handle in Settings to get your public page"
                >
                  Your public page
                </Button>
              )}
            </>
          }
        />
      </div>

      {showActivityBand ? (
        <ActivityBand
          heatMap={workHeatMap}
          totalEvents={totalEvents}
          activeDays={activeDays}
          loggedThisWeek={loggedThisWeek}
          selectedDate={activeDay}
          onSelectDay={handleSelectDay}
        />
      ) : null}

      <MatchesInbox />

      <div className="mt-6 lg:grid lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
        {workPane}

        {/* Desktop inspector — opens in place, no navigation. */}
        {isDesktop ? (
          <aside className="hidden lg:block">
            <div className="sticky top-6 self-start">
              <MaterialLayer tone="quiet" className="rounded-shell p-4">
                {inspector}
              </MaterialLayer>
            </div>
          </aside>
        ) : null}
      </div>

      {/* Mobile inspector — same content, as a bottom sheet. */}
      {!isDesktop ? (
        <Drawer
          open={mobileInspectorOpen}
          onOpenChange={(open) => {
            if (!open) {
              clearEntry();
              clearProject();
            }
          }}
        >
          {inspector}
        </Drawer>
      ) : null}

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
            ...(builder.handle
              ? { href: `/b/${builder.handle}` }
              : { disabled: true }),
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
