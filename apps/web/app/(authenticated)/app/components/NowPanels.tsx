"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  CircleDot,
  FolderOpen,
  Send,
  Pencil,
  Sparkles,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Badge, Button, EmptyState, Surface } from "@/components/ui-next";
import type { Project, ProofSuggestion, WorkEntry } from "@/types/accelerator";

export type NextMoveSuggestion = {
  id: string;
  label: string;
  body: string;
  href: string;
  action: string;
};

export type ProofEditDraft = {
  title: string;
  claim: string;
  projectId: string;
  evidenceUrls: string[];
  skills: string[];
};

export type PacketPathStep = {
  id: string;
  label: string;
  detail: string;
  href: string;
  state: "ready" | "active" | "waiting";
};

function dateToTime(value: Date | string | undefined | null): number {
  if (!value) {
    return 0;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function relativeTime(value: Date | string | undefined | null): string {
  const date = value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) {
    return "recently";
  }
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  if (hours < 24) {
    return `${hours}h ago`;
  }
  if (days < 7) {
    return `${days}d ago`;
  }
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function projectName(projects: Project[], projectId?: string) {
  return projects.find((project) => project.id === projectId)?.title;
}

function listToText(values: string[]) {
  return values.join("\n");
}

function splitList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function CurrentProofObjectCard({
  project,
  receiptCount,
  trustGapCount,
  pendingReceiptCount,
  nextAction,
}: {
  project: Project | undefined;
  receiptCount: number;
  trustGapCount: number;
  pendingReceiptCount: number;
  nextAction: string;
}) {
  const visibilityMeta =
    project?.privacy === "public"
      ? { label: "Public", variant: "success" as const }
      : project?.privacy === "link"
        ? { label: "Link-only", variant: "info" as const }
        : project?.privacy === "encrypted"
          ? { label: "Encrypted", variant: "secondary" as const }
          : { label: "Private", variant: "warning" as const };

  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[18px] font-semibold text-foreground">
            Current proof object
          </h2>
          <p className="mt-1 text-sm text-foreground-secondary">
            The project Buffalo is making believable enough to send.
          </p>
        </div>
        {project ? (
          <Badge variant={visibilityMeta.variant} appearance="light" size="sm">
            {visibilityMeta.label}
          </Badge>
        ) : null}
      </div>
      {project ? (
        <div className="mt-5 rounded-panel border border-divider bg-background p-4">
          <div className="flex items-start gap-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-overlay border border-glass-border bg-surface-elevated text-foreground-secondary">
              <FolderOpen size={18} strokeWidth={1.6} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[18px] font-semibold text-foreground">
                {project.title}
              </span>
              <span className="mt-2 line-clamp-2 block text-sm leading-6 text-foreground-secondary">
                {project.description ||
                  "Add role, sources, evidence, and a clear claim so this is easy for a reviewer to inspect."}
              </span>
              <span className="mt-4 flex flex-wrap gap-2">
                <Badge variant="secondary" appearance="light" size="sm">
                  {receiptCount} receipt{receiptCount === 1 ? "" : "s"}
                </Badge>
                <Badge
                  variant={trustGapCount > 0 ? "warning" : "success"}
                  appearance="light"
                  size="sm"
                >
                  {trustGapCount} trust gap{trustGapCount === 1 ? "" : "s"}
                </Badge>
                {pendingReceiptCount > 0 ? (
                  <Badge variant="info" appearance="light" size="sm">
                    {pendingReceiptCount} pending
                  </Badge>
                ) : null}
              </span>
            </span>
          </div>

          <div className="mt-4 rounded-overlay border border-glass-border bg-surface-elevated px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-secondary">
              Next proof move
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              {nextAction}
            </p>
          </div>

          <Button
            asChild
            variant="secondary"
            size="sm"
            className="mt-4"
            rightIcon={<ArrowUpRight size={13} />}
          >
            <Link href={`/app/${project.id}`}>Open proof object</Link>
          </Button>
        </div>
      ) : (
        <EmptyState
          title="No proof object yet"
          description="Drop one receipt so every source, update, vouch, and signal has somewhere to attach."
          action={{ label: "Start proof", href: "/app/projects/new" }}
        />
      )}
    </Surface>
  );
}

function packetPathStateLabel(state: PacketPathStep["state"]) {
  if (state === "ready") {
    return "Ready";
  }
  if (state === "active") {
    return "Next";
  }
  return "Waiting";
}

function packetPathStateClass(state: PacketPathStep["state"]) {
  if (state === "ready") {
    return "border-success/30 bg-success/10 text-success";
  }
  if (state === "active") {
    return "border-primary/30 bg-primary/10 text-primary";
  }
  return "border-glass-border bg-surface-elevated text-foreground-secondary";
}

export function PacketPathPanel({
  project,
  steps,
  nextAction,
  primaryHref,
}: {
  project: Project | undefined;
  steps: PacketPathStep[];
  nextAction: string;
  primaryHref: string;
}) {
  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Receipt loop
          </h2>
          <p className="mt-1 max-w-[680px] text-sm leading-6 text-foreground-secondary">
            {project
              ? `Receipts are compounding into ${project.title}.`
              : "Start with one shipped thing, then make it believable enough to send."}
          </p>
        </div>
        <Button asChild size="sm" rightIcon={<ArrowUpRight size={14} />}>
          <Link href={primaryHref}>
            {project ? "Open proof" : "Drop receipt"}
          </Link>
        </Button>
      </div>

      <div className="mt-5 rounded-overlay border border-primary/20 bg-primary/10 px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-primary">
              Next proof move
            </p>
            <p className="mt-1 text-sm leading-6 text-foreground">
              {nextAction}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/25 bg-background px-2.5 py-1 text-xs font-semibold text-primary">
            <Send size={12} strokeWidth={1.8} />
            Build loop
          </span>
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        {steps.map((step) => {
          const isReady = step.state === "ready";
          const Icon = isReady ? CheckCircle2 : CircleDot;
          return (
            <Link
              key={step.id}
              href={step.href}
              className="min-h-[132px] rounded-panel border border-divider bg-background p-4 transition-colors hover:border-glass-border-hover hover:bg-surface-elevated"
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-semibold ${packetPathStateClass(
                    step.state,
                  )}`}
                >
                  <Icon size={12} strokeWidth={1.8} />
                  {packetPathStateLabel(step.state)}
                </span>
              </div>
              <p className="mt-4 text-sm font-semibold text-foreground">
                {step.label}
              </p>
              <p className="mt-2 text-xs leading-5 text-foreground-secondary">
                {step.detail}
              </p>
            </Link>
          );
        })}
      </div>
    </Surface>
  );
}

export function NextMovePanel({
  suggestions,
}: {
  suggestions: NextMoveSuggestion[];
}) {
  const items =
    suggestions.length > 0
      ? suggestions.slice(0, 2)
      : [
          {
            id: "use",
            label: "Use this project",
            body: "The proof page has enough signal to send. Package it for the next external goal.",
            href: "/app",
            action: "Open composer",
          },
        ];

  return (
    <Surface variant="accent" radius="xl" padding="lg">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-overlay bg-foreground text-background">
          <Sparkles size={16} strokeWidth={1.7} />
        </span>
        <div>
          <h2 className="text-[16px] font-semibold text-foreground">
            Next move
          </h2>
          <p className="text-xs text-foreground-secondary">
            One builder action, not a pile of stats.
          </p>
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="block rounded-overlay border border-glass-border bg-background/60 p-4 transition-colors hover:border-glass-border-hover hover:bg-glass-fill-elevated"
          >
            <p className="text-sm font-semibold text-foreground">
              {item.label}
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              {item.body}
            </p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
              {item.action}
              <ArrowUpRight size={13} />
            </span>
          </Link>
        ))}
      </div>
    </Surface>
  );
}

export function ProofQueue({
  suggestions,
  projects,
  actingId,
  onApprove,
  onReject,
  onSave,
}: {
  suggestions: ProofSuggestion[];
  projects: Project[];
  actingId: string | null;
  onApprove: (suggestionId: string) => void;
  onReject: (suggestionId: string) => void;
  onSave: (suggestionId: string, draft: ProofEditDraft) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    claim: "",
    projectId: "",
    evidenceUrls: "",
    skills: "",
  });

  const beginEdit = (suggestion: ProofSuggestion) => {
    setEditingId(suggestion.id);
    setDraft({
      title: suggestion.title,
      claim: suggestion.claim,
      projectId: suggestion.projectId ?? "",
      evidenceUrls: listToText(suggestion.evidenceUrls),
      skills: suggestion.skills.join(", "),
    });
  };

  return (
    <Surface variant="raised" radius="xl" padding="lg">
      <h2 className="text-[16px] font-semibold text-foreground">
        Receipt queue
      </h2>
      <p className="mt-1 text-sm leading-6 text-foreground-secondary">
        Source activity and AI drafts land here before they become project
        proof.
      </p>
      <div className="mt-4 space-y-3">
        {suggestions.map((item) => {
          const isEditing = editingId === item.id;
          const linkedProject = projectName(projects, item.projectId);
          return (
            <ProofCard
              key={item.id}
              suggestion={item}
              projects={projects}
              linkedProject={linkedProject}
              isEditing={isEditing}
              draft={draft}
              acting={actingId === item.id}
              onDraftChange={setDraft}
              onBeginEdit={() => beginEdit(item)}
              onCancelEdit={() => setEditingId(null)}
              onApprove={() => onApprove(item.id)}
              onReject={() => onReject(item.id)}
              onSave={() => {
                onSave(item.id, {
                  title: draft.title,
                  claim: draft.claim,
                  projectId: draft.projectId,
                  evidenceUrls: splitList(draft.evidenceUrls),
                  skills: splitList(draft.skills),
                });
                setEditingId(null);
              }}
            />
          );
        })}
        {suggestions.length === 0 && (
          <div className="rounded-panel border border-divider bg-background p-3">
            <p className="text-sm font-semibold text-foreground">
              No cards waiting.
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground-secondary">
              Drop a receipt above and Buffalo will draft a project update for
              review.
            </p>
          </div>
        )}
      </div>
    </Surface>
  );
}

export function ProofCard({
  suggestion,
  projects,
  linkedProject,
  isEditing,
  draft,
  acting,
  onDraftChange,
  onBeginEdit,
  onCancelEdit,
  onApprove,
  onReject,
  onSave,
}: {
  suggestion: ProofSuggestion;
  projects: Project[];
  linkedProject?: string;
  isEditing: boolean;
  draft: {
    title: string;
    claim: string;
    projectId: string;
    evidenceUrls: string;
    skills: string;
  };
  acting: boolean;
  onDraftChange: (draft: {
    title: string;
    claim: string;
    projectId: string;
    evidenceUrls: string;
    skills: string;
  }) => void;
  onBeginEdit: () => void;
  onCancelEdit: () => void;
  onApprove: () => void;
  onReject: () => void;
  onSave: () => void;
}) {
  return (
    <div className="rounded-panel border border-divider bg-background p-3">
      {isEditing ? (
        <div className="space-y-3">
          <input
            value={draft.title}
            onChange={(event) =>
              onDraftChange({ ...draft, title: event.target.value })
            }
            className="h-9 w-full rounded-input border border-glass-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/50"
          />
          <textarea
            value={draft.claim}
            onChange={(event) =>
              onDraftChange({ ...draft, claim: event.target.value })
            }
            rows={4}
            className="w-full resize-none rounded-input border border-glass-border bg-background px-3 py-2 text-sm leading-5 text-foreground outline-none focus:border-primary/50"
          />
          <select
            value={draft.projectId}
            onChange={(event) =>
              onDraftChange({ ...draft, projectId: event.target.value })
            }
            className="h-9 w-full rounded-input border border-glass-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/50"
          >
            <option value="">Attach later</option>
            {projects.map((projectOption) => (
              <option key={projectOption.id} value={projectOption.id}>
                {projectOption.title}
              </option>
            ))}
          </select>
          <input
            value={draft.evidenceUrls}
            onChange={(event) =>
              onDraftChange({ ...draft, evidenceUrls: event.target.value })
            }
            placeholder="Evidence URLs, comma separated"
            className="h-9 w-full rounded-input border border-glass-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/50"
          />
          <input
            value={draft.skills}
            onChange={(event) =>
              onDraftChange({ ...draft, skills: event.target.value })
            }
            placeholder="Skills, comma separated"
            className="h-9 w-full rounded-input border border-glass-border bg-background px-3 text-sm text-foreground outline-none focus:border-primary/50"
          />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" isLoading={acting} onClick={onSave}>
              Save
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onCancelEdit}
            >
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-glass-border bg-background text-foreground-secondary">
              <Sparkles size={13} strokeWidth={1.7} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-foreground">
                  {suggestion.title}
                </p>
                <Badge variant="info" size="sm" animated={false}>
                  {suggestion.confidence}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-foreground-secondary">
                {suggestion.claim}
              </p>
              <p className="mt-2 text-[11px] text-foreground-secondary">
                {linkedProject
                  ? `Attaches to ${linkedProject}`
                  : "No project attached yet"}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              leftIcon={<CheckCircle2 />}
              isLoading={acting}
              onClick={onApprove}
            >
              Approve
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Pencil />}
              onClick={onBeginEdit}
            >
              Edit
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<XCircle />}
              isLoading={acting}
              onClick={onReject}
            >
              Reject
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function RecentProofPanel({ entries }: { entries: WorkEntry[] }) {
  const recentEntries = [...entries]
    .sort((a, b) => dateToTime(b.createdAt) - dateToTime(a.createdAt))
    .slice(0, 4);

  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <h2 className="text-[16px] font-semibold text-foreground">
        Recent project updates
      </h2>
      <div className="mt-4 space-y-3">
        {recentEntries.length > 0 ? (
          recentEntries.map((entry) => (
            <div
              key={entry.id}
              className="border-b border-divider py-3 last:border-b-0 last:pb-0 first:pt-0"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="line-clamp-1 text-sm font-semibold text-foreground">
                  {entry.title || "Work captured"}
                </p>
                <span className="shrink-0 text-xs text-foreground-secondary">
                  {relativeTime(entry.createdAt)}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-foreground-secondary">
                {entry.githubData?.repoName ||
                  entry.annotation ||
                  "Raw update captured for review."}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm leading-6 text-foreground-secondary">
            No approved project updates yet. Paste the first update above.
          </p>
        )}
      </div>
    </Surface>
  );
}

export function SignalSnapshot({
  responses,
  vouches,
  projects,
  updates,
}: {
  responses: number;
  vouches: number;
  projects: number;
  updates: number;
}) {
  return (
    <Surface variant="panel" radius="xl" padding="lg">
      <h2 className="text-[16px] font-semibold text-foreground">
        Signal snapshot
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <SignalTile value={responses} label="responses" />
        <SignalTile value={vouches} label="vouches" />
        <SignalTile value={projects} label="projects" />
        <SignalTile value={updates} label="updates" />
      </div>
      <Button asChild variant="secondary" size="sm" className="mt-4">
        <Link href="/app">
          Read signals
          <ArrowUpRight size={14} strokeWidth={1.6} />
        </Link>
      </Button>
    </Surface>
  );
}

function SignalTile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-control border border-divider bg-background px-3 py-2">
      <p className="text-[22px] font-semibold leading-none text-foreground tabular-nums">
        {value}
      </p>
      <p className="mt-1 text-xs text-foreground-secondary">{label}</p>
    </div>
  );
}
