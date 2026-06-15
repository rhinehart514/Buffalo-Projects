"use client";

import { m, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Github,
  ImagePlus,
  Lock,
  PenLine,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Terminal,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { describeActor, type LogActorKind } from "../lib/workLog";
import { isProjectLive } from "../projects/projects-proof-triage";

import { CoOwnershipControls } from "./CoOwnershipControls";

import { CatchItem, CatchList } from "@/components/motion";
import {
  Button,
  EmptyState,
  Input,
  MaterialLayer,
  MobileActionDock,
  PageShell,
  Skeleton,
  SourceStatusDock,
  Surface,
  Textarea,
  type SourceDockItem,
} from "@/components/ui-next";
import { EASE } from "@/lib/animations";
import { emitProjectsChanged } from "@/lib/projectEvents";
import { useAuthStore } from "@/stores/authStore";
import type { Project, WorkEntry, WorkEntrySource } from "@/types/domain";
import { getSiteUrl } from "@/utils/env";

async function getIdToken(): Promise<string | null> {
  const { getAuth } = await import("firebase/auth");
  const currentUser = getAuth().currentUser;
  if (!currentUser) {
    return null;
  }
  return currentUser.getIdToken();
}

// Evidence link as a dotted chip — mirrors the public work-page card.
function EvidenceChip({ href, label }: { href: string; label: string }) {
  const display = href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
  return (
    <a
      href={href.startsWith("http") ? href : `https://${href}`}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-card border border-border px-2.5 py-1.5 font-mono text-[12px] text-foreground-secondary transition-colors hover:border-border-hover hover:text-foreground"
    >
      <span className="size-1.5 rounded-full bg-success" />
      <span className="font-semibold text-foreground">{label}</span>
      <span className="max-w-[200px] truncate text-foreground/40">
        {display}
      </span>
    </a>
  );
}

// Deterministic 1–2 letter monogram from the project name. Hyphens split words
// ("founder-os" → "FO") so handles read like an identity, not a truncation.
function projectMonogram(title: string): string {
  const words = title
    .trim()
    .split(/[\s/-]+/)
    .filter(Boolean);
  const first = words[0] ?? "";
  if (!first) {
    return "?";
  }
  if (words.length === 1) {
    return first.slice(0, 2).toUpperCase();
  }
  const last = words[words.length - 1] ?? first;
  return ((first[0] ?? "") + (last[0] ?? "")).toUpperCase();
}

// Fallback cover when no coverImageUrl is set. NOT an empty placeholder — a
// real, generated identity: a flat dark field with an OSS-telemetry grid, a
// brand-blue wash (success token = brand blue), and the project monogram. No
// glass, no hardcoded hex — every color is a semantic token.
function MonogramCover({ title }: { title: string }) {
  return (
    <div className="relative size-full overflow-hidden bg-card">
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(130%_150%_at_12%_0%,hsl(var(--success)_/_0.18),transparent_55%)]"
      />
      <div
        aria-hidden
        className="absolute inset-0 bg-[linear-gradient(to_right,hsl(var(--border)_/_0.55)_1px,transparent_1px),linear-gradient(to_bottom,hsl(var(--border)_/_0.55)_1px,transparent_1px)] bg-[length:34px_34px] opacity-60"
      />
      <span className="absolute bottom-2 left-5 select-none font-mono text-[120px] font-semibold leading-none tracking-tight text-foreground/[0.07]">
        {projectMonogram(title)}
      </span>
    </div>
  );
}

// The project's first-class image space. Renders the real cover when present,
// the monogram identity otherwise, with a bottom scrim so the overlapping
// record card reads cleanly against any image.
function ProjectCover({
  title,
  coverImageUrl,
}: {
  title: string;
  coverImageUrl?: string;
}) {
  return (
    <div className="absolute inset-0">
      {coverImageUrl ? (
        <img
          src={coverImageUrl}
          alt={title}
          loading="lazy"
          className="size-full object-cover"
        />
      ) : (
        <MonogramCover title={title} />
      )}
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 h-24 bg-linear-to-t from-background to-transparent"
      />
    </div>
  );
}

// Upload a project cover to Firebase Storage and return the download URL.
// Mirrors NewProjectModal's path (project-images/{uid}/{id}/{file}, which the
// storage rules authorize on uid) but keys the middle segment on the real
// project id. Dynamic imports keep firebase out of the module's static graph,
// matching the getIdToken pattern above.
async function uploadProjectCover(
  file: File,
  projectId: string,
): Promise<string> {
  const [{ storage }, storageMod, { getAuth }] = await Promise.all([
    import("@/services/firebase"),
    import("firebase/storage"),
    import("firebase/auth"),
  ]);
  if (!storage) {
    throw new Error("Storage is not available");
  }
  const userId = getAuth().currentUser?.uid;
  if (!userId) {
    throw new Error("Sign in required");
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `project-images/${userId}/${projectId}/${Date.now()}.${ext}`;
  const task = storageMod.uploadBytesResumable(
    storageMod.ref(storage, path),
    file,
    { contentType: file.type },
  );
  await new Promise<void>((resolve, reject) => {
    task.on(
      "state_changed",
      undefined,
      (err) => reject(err),
      () => resolve(),
    );
  });
  return storageMod.getDownloadURL(task.snapshot.ref);
}

// Trigger a GitHub re-sync. Resolves to whether work entries may have changed
// (ok) and whether the failure is a reconnect-needed state — the only failure
// worth surfacing on the silent auto path.
async function requestGithubSync(
  token: string,
): Promise<{ ok: boolean; reconnect: boolean }> {
  const res = await fetch("/api/github/sync", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.ok) {
    return { ok: true, reconnect: false };
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  const reconnect =
    data.error === "not_connected" ||
    data.error === "token_invalid" ||
    data.error === "token_revoked";
  return { ok: false, reconnect };
}

// A labeled slot in the project record's right rail. `coming` presents the
// value in honest future tense (the never-empty-object pattern: show the
// trajectory, don't hide unfilled sections) and tags it "soon" so it never
// reads as a capability already delivered.
function RecordSlot({
  icon: Icon,
  label,
  children,
  coming = false,
  action,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
  coming?: boolean;
  action?: ReactNode;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <Icon
            size={14}
            strokeWidth={1.7}
            className="shrink-0 text-foreground-secondary"
          />
          <span className="eyebrow-strong">{label}</span>
        </span>
        {coming ? (
          <span className="rounded-badge border border-border px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.12em] text-foreground-tertiary">
            Soon
          </span>
        ) : (
          action
        )}
      </div>
      <div className="text-[12.5px] leading-5 text-foreground-secondary">
        {children}
      </div>
    </div>
  );
}

// Which tool logged this entry — so MCP / CLI / GitHub vs. manual is visible.
function actorIcon(kind: LogActorKind) {
  switch (kind) {
    case "github":
      return <Github size={12} strokeWidth={1.6} />;
    case "agent":
      return <Bot size={12} strokeWidth={1.6} />;
    case "cli":
      return <Terminal size={12} strokeWidth={1.6} />;
    default:
      return <PenLine size={12} strokeWidth={1.6} />;
  }
}

type SourceFilter = "all" | "github" | "mcp" | "cli" | "manual" | "agent";

const SOURCE_FILTERS: Array<{ id: SourceFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "github", label: "GitHub" },
  { id: "mcp", label: "MCP" },
  { id: "cli", label: "CLI" },
  { id: "manual", label: "Manual" },
  { id: "agent", label: "Agent" },
];

function sourceFilterForEntry(source: WorkEntrySource): SourceFilter {
  if (source === "github_commit" || source === "github_release") {
    return "github";
  }
  if (source === "mcp" || source === "cli" || source === "agent") {
    return source;
  }
  return "manual";
}

interface WorkEntryRowProps {
  entry: WorkEntry;
  onSave: (
    entry: WorkEntry,
    data: { title: string; annotation: string },
  ) => void;
  onToggleVisibility: (entry: WorkEntry) => void;
  onRequestVouch: (entry: WorkEntry) => void;
  saving?: boolean;
  updatingVisibility?: boolean;
  requestingVouch?: boolean;
}

function WorkEntryRow({
  entry,
  onSave,
  onToggleVisibility,
  onRequestVouch,
  saving,
  updatingVisibility,
  requestingVouch,
}: WorkEntryRowProps) {
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(entry.title);
  const [draftAnnotation, setDraftAnnotation] = useState(
    entry.annotation ?? "",
  );
  const actor = describeActor(entry.source);
  const nextVisibility = entry.visibility === "public" ? "private" : "public";

  const resetDraft = () => {
    setDraftTitle(entry.title);
    setDraftAnnotation(entry.annotation ?? "");
  };

  return (
    <div className="rounded-card px-3 py-3 transition-colors hover:bg-muted/50">
      <div className="group flex items-start gap-4">
        <span className="w-[60px] shrink-0 pt-0.5 text-[13px] tabular-nums text-foreground-secondary">
          {formatDate(entry.createdAt)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] text-foreground">
            {entry.title || entry.githubData?.message || "Update"}
          </p>
          {entry.annotation ? (
            <p className="mt-1 line-clamp-2 text-[12px] leading-5 text-foreground-secondary">
              {entry.annotation}
            </p>
          ) : null}
          <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-foreground-secondary">
            {actorIcon(actor.kind)}
            {actor.label}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<PenLine size={13} />}
            aria-label={`Edit "${entry.title}"`}
            disabled={saving}
            onClick={() => {
              resetDraft();
              setEditing((value) => !value);
            }}
          >
            Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<CheckCircle2 size={13} />}
            aria-label={`Request vouch for "${entry.title}"`}
            disabled={requestingVouch}
            onClick={() => onRequestVouch(entry)}
          >
            {requestingVouch ? "Creating" : "Vouch"}
          </Button>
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
          >
            {updatingVisibility
              ? "Saving"
              : entry.visibility === "public"
                ? "Public"
                : "Private"}
          </Button>
        </div>
      </div>
      {editing ? (
        <div className="ml-[76px] mt-3 rounded-card border border-glass-border bg-background/40 p-3">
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
            <div className="flex justify-end gap-2">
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
                disabled={!draftTitle.trim() || saving}
                onClick={() =>
                  onSave(entry, {
                    title: draftTitle,
                    annotation: draftAnnotation,
                  })
                }
              >
                {saving ? "Saving" : "Save"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function formatDate(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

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

function formatMonth(date: Date | string | undefined | null): string {
  if (!date) {
    return "";
  }
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) {
    return "";
  }
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// ─── Published Dialog ────────────────────────────────────────────────
// The send moment: publishing exists so the link gets sent. Surface the
// live URL with copy/open affordances the instant it goes public, instead
// of leaving the builder to hunt for their own page.

function PublishedDialog({
  projectUrl,
  profileUrl,
  includedEntryCount = 0,
  onClose,
}: {
  projectUrl: string;
  profileUrl: string;
  /** Work entries that went public together with the project. */
  includedEntryCount?: number;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const displayUrl = projectUrl.replace(/^https?:\/\//, "");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(projectUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy — select the link and copy it manually");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <Surface
        role="dialog"
        aria-modal="true"
        aria-labelledby="published-dialog-title"
        variant="raised"
        radius="lg"
        padding="none"
        className="animate-in w-full max-w-[480px]"
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <p className="eyebrow">Published</p>
            <h2
              id="published-dialog-title"
              className="mt-1 text-[17px] font-semibold text-foreground"
            >
              Your page is live.
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} strokeWidth={1.8} />
          </Button>
        </div>

        <div className="flex flex-col gap-4 px-5 py-5">
          <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-muted/45 px-3.5 py-3">
            <span className="truncate font-mono text-[13px] text-foreground">
              {displayUrl}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => void handleCopy()}
              className="shrink-0"
            >
              {copied ? (
                <>
                  <Check size={14} strokeWidth={1.8} />
                  Copied
                </>
              ) : (
                <>
                  <Copy size={14} strokeWidth={1.8} />
                  Copy
                </>
              )}
            </Button>
          </div>
          {includedEntryCount > 0 && (
            <p className="text-[13px] leading-relaxed text-foreground-secondary">
              Your work log went public with it —{" "}
              {includedEntryCount === 1
                ? "1 work entry now shows"
                : `${includedEntryCount} work entries now show`}{" "}
              on the page.
            </p>
          )}
          <p className="text-[13px] leading-relaxed text-foreground-secondary">
            Send it to a mentor, a recruiter, or someone who saw the work. Every
            project you publish also builds your full record at{" "}
            <a
              href={profileUrl}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-foreground underline underline-offset-2"
            >
              {profileUrl.replace(/^https?:\/\//, "")}
            </a>
            .
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
          <Button variant="ghost" size="md" onClick={onClose}>
            Done
          </Button>
          <Button asChild variant="primary" size="md">
            <a href={projectUrl} target="_blank" rel="noreferrer">
              Open page
              <ExternalLink size={14} strokeWidth={1.8} />
            </a>
          </Button>
        </div>
      </Surface>
    </div>
  );
}

// ─── Edit Modal ──────────────────────────────────────────────────────

interface EditModalProps {
  project: Project;
  onClose: () => void;
  onSaved: () => void;
}

function EditModal({ project, onClose, onSaved }: EditModalProps) {
  const [title, setTitle] = useState(project.title);
  const [description, setDescription] = useState(project.description ?? "");
  const [repoUrl, setRepoUrl] = useState(project.githubRepoUrl ?? "");
  const [liveUrl, setLiveUrl] = useState(project.projectUrl ?? "");
  const [stage, setStage] = useState(project.stage ?? "building");
  const [saving, setSaving] = useState(false);
  const [coverUrl, setCoverUrl] = useState(project.coverImageUrl ?? "");
  const [uploadingCover, setUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const handleCoverFile = async (file: File) => {
    // Match storage.rules for project-images: image types + 10MB ceiling.
    // Validating here turns a silent rules rejection into a clear message.
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      toast.error("Use a JPG, PNG, WebP, or GIF image");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image must be under 10MB");
      return;
    }
    setUploadingCover(true);
    try {
      const url = await uploadProjectCover(file, project.id);
      setCoverUrl(url);
      toast.success("Cover uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("Title required");
      return;
    }
    setSaving(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          githubRepoUrl: repoUrl.trim() || null,
          projectUrl: liveUrl.trim() || null,
          stage,
          coverImageUrl: coverUrl.trim() || null,
        }),
      });
      if (!res.ok) {
        toast.error("Could not save");
        return;
      }
      toast.success("Saved");
      onSaved();
      onClose();
    } catch {
      toast.error("Could not save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <Surface
        variant="raised"
        radius="lg"
        padding="none"
        className="animate-in max-h-[88vh] w-full max-w-[600px] overflow-y-auto"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <p className="eyebrow">Project</p>
            <h2 className="mt-1 text-[17px] font-semibold text-foreground">
              Edit details
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close edit project"
          >
            <X size={18} />
          </Button>
        </div>

        {/* Body — cover, then title, then narrative beside metadata */}
        <div className="px-5 py-5">
          {/* Cover — first-class image space; the project PUT route persists
              coverImageUrl. Uploading never changes privacy. */}
          <label className="eyebrow mb-2 block">Cover</label>
          <div className="relative mb-5 h-32 overflow-hidden rounded-card border border-border">
            {coverUrl ? (
              <img src={coverUrl} alt="" className="size-full object-cover" />
            ) : (
              <MonogramCover title={title || project.title} />
            )}
            <div className="absolute right-2 top-2 flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<ImagePlus size={13} />}
                disabled={uploadingCover}
                onClick={() => coverInputRef.current?.click()}
              >
                {uploadingCover
                  ? "Uploading…"
                  : coverUrl
                    ? "Replace"
                    : "Upload"}
              </Button>
              {coverUrl ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={uploadingCover}
                  onClick={() => setCoverUrl("")}
                >
                  Remove
                </Button>
              ) : null}
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleCoverFile(file);
                }
                e.target.value = "";
              }}
            />
          </div>

          <label className="eyebrow mb-2 block">Title</label>
          <Input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div className="mt-5 grid grid-cols-1 items-stretch gap-5 sm:grid-cols-[1.15fr_1fr]">
            {/* Narrative */}
            <div className="flex flex-col">
              <label className="eyebrow mb-2 block">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What it does, what changed because of it."
                className="min-h-[160px] flex-1"
              />
            </div>

            {/* Metadata */}
            <div className="flex flex-col gap-4">
              <div>
                <label className="eyebrow mb-2 block">Repository</label>
                <Input
                  type="text"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="github.com/…"
                />
              </div>
              <div>
                <label className="eyebrow mb-2 block">Live URL</label>
                <Input
                  type="text"
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="yoursite.com"
                />
              </div>
              <div>
                <label className="eyebrow mb-2 block">Stage</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(["building", "launching", "scaling"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setStage(s)}
                      aria-pressed={stage === s}
                      className={`rounded-control border px-2 py-2 text-[12px] font-medium capitalize transition-colors ${
                        stage === s
                          ? "border-success/50 bg-success/10 text-foreground"
                          : "border-border text-foreground-secondary hover:border-border-hover hover:text-foreground"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Per-owner co-ownership controls — renders only for shared projects. */}
        <CoOwnershipControls project={project} onSaved={onSaved} />

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-border px-5 py-4">
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            size="md"
            onClick={() => void handleSave()}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </Surface>
    </div>
  );
}

// ─── Main Screen ─────────────────────────────────────────────────────

interface ProjectDetailScreenProps {
  projectId: string;
}

export function ProjectDetailScreen({ projectId }: ProjectDetailScreenProps) {
  const { user, loading: authLoading } = useAuthStore();
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const autoSyncedRef = useRef<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<Project | null>(null);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [editOpen, setEditOpen] = useState(false);
  const [hasGithub, setHasGithub] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [newEntry, setNewEntry] = useState("");
  const [addingEntry, setAddingEntry] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishedOpen, setPublishedOpen] = useState(false);
  const [publishedEntryCount, setPublishedEntryCount] = useState(0);
  const [syncingGithub, setSyncingGithub] = useState(false);
  const [builderHandle, setBuilderHandle] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [savingEntryId, setSavingEntryId] = useState<string | null>(null);
  const [updatingEntryVisibilityId, setUpdatingEntryVisibilityId] = useState<
    string | null
  >(null);
  const [requestingVouchEntryId, setRequestingVouchEntryId] = useState<
    string | null
  >(null);

  const fetchProject = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setLoading(false);
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };

      const [projRes, entriesRes, builderRes] = await Promise.all([
        fetch(`/api/builder/projects/${projectId}`, { headers }),
        fetch(`/api/builder/work-entries?projectId=${projectId}&limit=50`, {
          headers,
        }),
        fetch("/api/builder", { headers }),
      ]);

      if (!projRes.ok) {
        router.replace("/app");
        return;
      }

      const projData = (await projRes.json()) as { project: Project };
      setProject(projData.project);

      if (entriesRes.ok) {
        const entriesData = (await entriesRes.json()) as {
          entries: WorkEntry[];
        };
        setWorkEntries(entriesData.entries ?? []);
      } else {
        // A failed entries load must not render as an empty "No entries yet"
        // state — that reads as "this project has no work," which is a lie.
        toast.error("Couldn't load work entries");
      }

      if (builderRes.ok) {
        const builderData = (await builderRes.json()) as {
          builder: {
            githubUsername?: string;
            handle?: string;
            hasApiKey?: boolean;
          } | null;
        };
        setHasGithub(Boolean(builderData.builder?.githubUsername));
        setHasApiKey(Boolean(builderData.builder?.hasApiKey));
        setBuilderHandle(builderData.builder?.handle ?? null);
      }
    } catch {
      toast.error("Could not load project");
    } finally {
      setLoading(false);
    }
  }, [projectId, router]);

  // Silent re-fetch of just the work entries (no loading skeleton) — used after
  // a GitHub sync so newly logged commits appear without a full page reload.
  const refreshEntries = useCallback(async () => {
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(
        `/api/builder/work-entries?projectId=${projectId}&limit=50`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok) {
        const data = (await res.json()) as { entries: WorkEntry[] };
        setWorkEntries(data.entries ?? []);
      }
    } catch {
      // Silent — a failed background refresh must not disrupt the page.
    }
  }, [projectId]);

  useEffect(() => {
    if (authLoading) {
      return;
    }
    if (!user) {
      router.replace("/signin?redirect=/app");
      return;
    }
    void fetchProject();
  }, [user, authLoading, fetchProject, router]);

  const handleTogglePublish = async () => {
    if (!project || publishing) {
      return;
    }
    const nextPrivacy = project.privacy === "public" ? "private" : "public";
    setPublishing(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ privacy: nextPrivacy }),
      });
      if (!res.ok) {
        toast.error("Could not update visibility");
        return;
      }
      // Publishing means publishing the work, not just the shell — private
      // entries go public with the project so the page's timeline isn't
      // empty the moment the builder sends the link. Making the project
      // private hides the page entirely, so entries are left untouched
      // (per-entry choices survive a republish).
      if (nextPrivacy === "public") {
        const privateEntries = workEntries.filter(
          (entry) => entry.visibility !== "public",
        );
        if (privateEntries.length > 0) {
          const results = await Promise.allSettled(
            privateEntries.map((entry) =>
              fetch(`/api/builder/work-entries/${entry.id}`, {
                method: "PATCH",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({ visibility: "public" }),
              }),
            ),
          );
          const published = results.filter(
            (r) => r.status === "fulfilled" && r.value.ok,
          ).length;
          setPublishedEntryCount(published);
          if (published < privateEntries.length) {
            toast.warning(
              "Some work entries could not be made public — check the work log.",
            );
          }
        } else {
          setPublishedEntryCount(0);
        }
      }
      // Publishing is the send moment — surface the live URL instead of a
      // toast so "send the link" has an actual moment in the product.
      if (nextPrivacy === "public" && builderHandle) {
        setPublishedOpen(true);
      } else {
        toast.success(
          nextPrivacy === "public"
            ? "Project published"
            : "Project made private",
        );
      }
      emitProjectsChanged();
      void fetchProject();
    } catch {
      toast.error("Could not update visibility");
    } finally {
      setPublishing(false);
    }
  };

  const reconnectToast = useCallback(
    (message: string) =>
      toast.error(message, {
        action: {
          label: "Settings",
          onClick: () => router.push("/app/settings#sources"),
        },
      }),
    [router],
  );

  // Manual pull: commits + releases from connected GitHub repos backfill the
  // work log (idempotent by SHA/tag, linked by repo-URL match). Visibility is
  // never touched; syncing does not publish.
  const handleSyncGithub = async () => {
    if (syncingGithub) {
      return;
    }
    setSyncingGithub(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const { ok, reconnect } = await requestGithubSync(token);
      if (ok) {
        toast.success("Synced from GitHub");
        void refreshEntries();
      } else if (reconnect) {
        reconnectToast("GitHub connection is stale — reconnect");
      } else {
        toast.error("Could not sync from GitHub");
      }
    } catch {
      toast.error("Could not sync from GitHub");
    } finally {
      setSyncingGithub(false);
    }
  };

  // Automatic logging: sync once per project open so recent pushes appear
  // without clicking Sync. (True real-time is the GitHub webhook → normalize
  // pipeline, which is prod-only — it needs a public URL GitHub can reach.)
  // Silent except for the one actionable failure: a stale connection.
  useEffect(() => {
    if (!project || !hasGithub || !project.githubRepoUrl) {
      return;
    }
    if (autoSyncedRef.current === projectId) {
      return;
    }
    autoSyncedRef.current = projectId;
    let cancelled = false;
    void (async () => {
      setSyncingGithub(true);
      try {
        const token = await getIdToken();
        if (!token || cancelled) {
          return;
        }
        const { ok, reconnect } = await requestGithubSync(token);
        if (cancelled) {
          return;
        }
        if (ok) {
          void refreshEntries();
        } else if (reconnect) {
          reconnectToast("Reconnect GitHub to auto-log your pushes");
        }
      } finally {
        if (!cancelled) {
          setSyncingGithub(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [project, hasGithub, projectId, refreshEntries, reconnectToast]);

  const handleAddEntry = async () => {
    if (!newEntry.trim() || addingEntry) {
      return;
    }
    setAddingEntry(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          projectId,
          source: "manual",
          title: newEntry.trim(),
        }),
      });
      if (res.ok) {
        setNewEntry("");
        // Update the list in place (no full-page skeleton re-mount) so the new
        // entry lands rather than collapsing the whole surface to a loader.
        void refreshEntries();
      } else {
        toast.error("Could not add entry");
      }
    } catch {
      toast.error("Could not add entry");
    } finally {
      setAddingEntry(false);
    }
  };

  const handleSaveEntry = async (
    entry: WorkEntry,
    data: { title: string; annotation: string },
  ) => {
    const title = data.title.trim();
    if (!title || savingEntryId) {
      return;
    }

    setSavingEntryId(entry.id);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch(`/api/builder/work-entries/${entry.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          annotation: data.annotation.trim(),
          projectId,
        }),
      });
      if (!res.ok) {
        toast.error("Could not update work entry");
        return;
      }
      toast.success("Work entry updated");
      void refreshEntries();
    } catch {
      toast.error("Could not update work entry");
    } finally {
      setSavingEntryId(null);
    }
  };

  const handleToggleEntryVisibility = async (entry: WorkEntry) => {
    if (updatingEntryVisibilityId) {
      return;
    }

    const nextVisibility = entry.visibility === "public" ? "private" : "public";
    setUpdatingEntryVisibilityId(entry.id);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const res = await fetch(`/api/builder/work-entries/${entry.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ visibility: nextVisibility }),
      });
      if (!res.ok) {
        toast.error("Could not update visibility");
        return;
      }
      toast.success(
        nextVisibility === "public"
          ? "Work entry is public"
          : "Work entry is private",
      );
      void refreshEntries();
    } catch {
      toast.error("Could not update visibility");
    } finally {
      setUpdatingEntryVisibilityId(null);
    }
  };

  const handleRequestVouch = async (entry: WorkEntry) => {
    if (requestingVouchEntryId) {
      return;
    }

    setRequestingVouchEntryId(entry.id);
    try {
      const token = await getIdToken();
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
          projectId,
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
  };

  if (loading || authLoading) {
    return (
      <PageShell contentClassName="max-w-[1200px]">
        <Skeleton variant="card" className="h-[400px]" />
      </PageShell>
    );
  }

  if (!project) {
    return (
      <PageShell contentClassName="max-w-[1200px]">
        <div className="flex min-h-[300px] flex-col items-center justify-center text-center">
          <p className="text-[15px] text-foreground-secondary">
            Project not found
          </p>
          <Link
            href="/app"
            className="mt-4 text-[13px] font-medium text-foreground-secondary underline-offset-4 hover:text-foreground hover:underline"
          >
            Go home
          </Link>
        </div>
      </PageShell>
    );
  }

  const sortedEntries = [...workEntries].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  const sourceCounts = SOURCE_FILTERS.reduce<Record<SourceFilter, number>>(
    (counts, filter) => {
      counts[filter.id] =
        filter.id === "all"
          ? sortedEntries.length
          : sortedEntries.filter(
              (entry) => sourceFilterForEntry(entry.source) === filter.id,
            ).length;
      return counts;
    },
    {
      all: 0,
      github: 0,
      mcp: 0,
      cli: 0,
      manual: 0,
      agent: 0,
    },
  );
  const visibleEntries =
    sourceFilter === "all"
      ? sortedEntries
      : sortedEntries.filter(
          (entry) => sourceFilterForEntry(entry.source) === sourceFilter,
        );

  const projectStage = project.stage ?? "building";
  // Work-live status (distinct from publish/public): a link+URL project ships
  // live work even before it's public, so it must not read as "Draft".
  const projectIsLive = isProjectLive(project);

  // Record strength — what makes this work inspectable. Derived from real
  // fields; frames the record's completeness, not a push to publish.
  const recordChecklist = [
    { label: "Description added", done: Boolean(project.description?.trim()) },
    {
      label: "Live link or repo",
      done: Boolean(project.projectUrl || project.githubRepoUrl),
    },
    { label: "First update logged", done: workEntries.length > 0 },
  ];
  const recordStrong = recordChecklist.every((item) => item.done);
  const publicProjectHref =
    project.privacy === "public" && builderHandle
      ? `/b/${builderHandle}/${project.slug ?? project.id}`
      : null;
  // GitHub feeds THIS project's log only when the account is connected AND a
  // repo is bound to the project (commits link by repo-URL match).
  const githubConnectedToProject = hasGithub && Boolean(project.githubRepoUrl);
  // "Connected" for the CLI means observed CLI writes on this project — a
  // key proves capability, only an entry proves the tool ran.
  const cliHasLogged = workEntries.some((entry) => entry.source === "cli");
  const sourceItems: SourceDockItem[] = [
    {
      id: "manual",
      label: "Manual",
      detail: "Add shipped updates directly to this project.",
      state: "connected",
      icon: <PenLine size={15} strokeWidth={1.6} />,
    },
    {
      id: "github",
      label: "GitHub",
      detail: githubConnectedToProject
        ? "Commits and releases from your repo log here on sync."
        : hasGithub
          ? "Add a repo to this project to pull its commits."
          : "Connect GitHub to pull commits and releases.",
      state: githubConnectedToProject ? "connected" : "idle",
      icon: <Github size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
    },
    {
      id: "mcp",
      label: "MCP",
      detail: hasApiKey
        ? "Agents can log work against your record."
        : "Create an API key so agents can log work.",
      state: hasApiKey ? "connected" : "idle",
      icon: <Bot size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
    },
    {
      id: "cli",
      label: "CLI",
      detail: cliHasLogged
        ? "Work logged from your terminal lands on this record."
        : hasApiKey
          ? "Install buffalo-projects and log work with your key."
          : "Use the CLI with your API key to log work.",
      state: cliHasLogged ? "connected" : "idle",
      icon: <Terminal size={15} strokeWidth={1.6} />,
      href: "/app/settings#sources",
    },
  ];

  return (
    <PageShell contentClassName="max-w-[1200px] pb-24">
      {/* Back link */}
      <Link
        href="/app"
        className="mb-8 inline-flex items-center gap-2 text-[13px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
      >
        <ArrowLeft size={16} strokeWidth={1.5} />
        Home
      </Link>

      {/* Hero — a film cover with the record's identity card overlapping its
          lower edge. The cover is the project's first-class image space (real
          coverImageUrl, generated monogram identity when unset); the
          overlapping card gives the page a composed anchor even at zero
          entries. Depth is flat — a hairline + one shadow step, never glass. */}
      <header className="relative mb-8">
        <m.div
          initial={reduceMotion ? false : { opacity: 0, scale: 1.02 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: EASE.out }}
          className="relative h-44 overflow-hidden rounded-card border border-border sm:h-60"
        >
          <ProjectCover
            title={project.title}
            coverImageUrl={project.coverImageUrl}
          />

          {/* Controls float on the media. Secondary buttons are solid (bg-card)
              so they stay legible over any cover, image or monogram. */}
          <div className="absolute right-3 top-3 flex items-center gap-2">
            {publicProjectHref ? (
              <Button
                asChild
                variant="secondary"
                size="sm"
                rightIcon={<ArrowUpRight />}
              >
                <a
                  href={publicProjectHref}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  View live
                </a>
              </Button>
            ) : null}
            {/* Publish is the send moment — the record only does its job once
                a link exists to send. Primary while private; settles back to
                quiet once live. (The PublishedDialog reveals the URL.) */}
            <Button
              type="button"
              variant={project.privacy === "public" ? "secondary" : "primary"}
              size="sm"
              onClick={() => void handleTogglePublish()}
              disabled={publishing}
              leftIcon={project.privacy === "public" ? <Check /> : undefined}
            >
              {project.privacy === "public"
                ? publishing
                  ? "Updating..."
                  : "Published"
                : publishing
                  ? "Publishing..."
                  : "Publish"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon-sm"
              onClick={() => setEditOpen(true)}
              aria-label="Edit project"
            >
              <Pencil size={16} strokeWidth={1.5} />
            </Button>
          </div>
        </m.div>

        {/* Identity card — overlaps the cover's lower edge. Inset so the cover
            peeks around it (the editorial overlap), raised above the media. */}
        <m.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE.gentle, delay: 0.08 }}
          className="relative z-10 -mt-14 mx-3 max-w-[600px] sm:ml-6 sm:mr-auto"
        >
          <Surface variant="raised" radius="lg" padding="lg">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-foreground/40">
                {projectStage}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em]">
                <span
                  className={`size-1.5 rounded-full ${projectIsLive ? "bg-success" : "bg-foreground/25"}`}
                />
                <span
                  className={
                    projectIsLive ? "text-success" : "text-foreground-secondary"
                  }
                >
                  {projectIsLive ? "Live" : "Draft"}
                </span>
              </span>
            </div>
            <h1 className="mt-1.5 text-[28px] font-semibold tracking-tight text-foreground">
              {project.title}
            </h1>
            {project.description && (
              <p className="mt-2 max-w-[520px] text-[14px] leading-relaxed text-foreground-secondary">
                {project.description}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {project.githubRepoUrl && (
                <EvidenceChip href={project.githubRepoUrl} label="Repo" />
              )}
              {project.projectUrl && (
                <EvidenceChip href={project.projectUrl} label="Live" />
              )}
            </div>
          </Surface>
        </m.div>
      </header>

      {/* Two columns */}
      <m.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE.out, delay: 0.16 }}
        className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]"
      >
        {/* Work log */}
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="eyebrow">Work log</h2>
              <p className="mt-1 text-[12px] text-foreground-secondary">
                Filter this project by the source that logged the work.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {githubConnectedToProject ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Github size={13} strokeWidth={1.7} />}
                  onClick={() => void handleSyncGithub()}
                  disabled={syncingGithub}
                >
                  {syncingGithub ? "Syncing…" : "Sync GitHub"}
                </Button>
              ) : null}
              <div
                className="flex flex-wrap items-center gap-1.5"
                aria-label="Filter work log by source"
              >
                {SOURCE_FILTERS.filter(
                  (filter) =>
                    filter.id === "all" || sourceCounts[filter.id] > 0,
                ).map((filter) => {
                  const active = sourceFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setSourceFilter(filter.id)}
                      aria-pressed={active}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? "border-success/50 bg-success/10 text-foreground"
                          : "border-border bg-background/35 text-foreground-secondary hover:border-border-hover hover:text-foreground"
                      }`}
                    >
                      {filter.label} {sourceCounts[filter.id]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Add entry input */}
          <div className="mb-6">
            <div className="flex gap-2">
              <div className="flex-1">
                <Input
                  type="text"
                  value={newEntry}
                  onChange={(e) => setNewEntry(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void handleAddEntry();
                    }
                  }}
                  placeholder="What did you ship?"
                  className="h-11"
                />
              </div>
              <Button
                variant="secondary"
                size="md"
                onClick={() => void handleAddEntry()}
                disabled={!newEntry.trim() || addingEntry}
                className="px-4"
              >
                <Plus size={16} strokeWidth={2} />
              </Button>
            </div>
          </div>

          {/* Entries */}
          {sortedEntries.length === 0 ? (
            <EmptyState
              title="Your work log starts here"
              description="Log the first thing you shipped above — then connect GitHub and commits, releases, and milestones flow in automatically, no copying."
            />
          ) : visibleEntries.length === 0 ? (
            <EmptyState
              title="No entries for this source"
              description="Switch filters or log a new update from this source."
            />
          ) : (
            // CATCH — work entering the record lands and settles with weight.
            // initial={false} so only a newly-logged row performs the gesture;
            // the rows already present on open don't replay. The landing is
            // neutral (transform+opacity) — per the blue-rationing rule, the
            // owner's own write does NOT flash blue. Reduced motion → fade.
            <CatchList className="flex flex-col gap-1">
              {visibleEntries.map((entry) => (
                <CatchItem key={entry.id}>
                  <WorkEntryRow
                    entry={entry}
                    onSave={(item, data) => void handleSaveEntry(item, data)}
                    onToggleVisibility={(item) =>
                      void handleToggleEntryVisibility(item)
                    }
                    onRequestVouch={(item) => void handleRequestVouch(item)}
                    saving={savingEntryId === entry.id}
                    updatingVisibility={updatingEntryVisibilityId === entry.id}
                    requestingVouch={requestingVouchEntryId === entry.id}
                  />
                </CatchItem>
              ))}
            </CatchList>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <MaterialLayer
            tone="strong"
            className="flex flex-col gap-6 rounded-shell p-5"
          >
            {/* Header — the record, not an "inspector" */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-[15px] font-semibold text-foreground">
                  Record
                </h3>
                <p className="mt-1 text-[12px] leading-5 text-foreground-secondary">
                  What this is now — and what it becomes as you add work.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-glass-border bg-background/40 px-2 py-1 text-[11px] text-foreground-secondary">
                <span
                  className={`size-1.5 rounded-full ${projectIsLive ? "bg-success" : "bg-foreground/25"}`}
                />
                {projectIsLive ? "Live" : "Draft"}
              </span>
            </div>

            {/* Record strength — real, forward-looking (not a publish push) */}
            <div>
              <h4 className="eyebrow mb-3">Record strength</h4>
              <div className="flex flex-col gap-2">
                {recordChecklist.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center gap-2 text-[13px]"
                  >
                    {item.done ? (
                      <Check
                        size={14}
                        strokeWidth={2}
                        className="shrink-0 text-success"
                      />
                    ) : (
                      <span className="size-3.5 shrink-0 rounded-full border border-border" />
                    )}
                    <span
                      className={
                        item.done
                          ? "text-foreground"
                          : "text-foreground-secondary"
                      }
                    >
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
              {recordStrong && (
                <p className="mt-3 text-[12px] text-success">
                  Strong, inspectable record.
                </p>
              )}
            </div>

            <div className="h-px bg-border" />

            {/* Details — real */}
            <div>
              <h4 className="eyebrow mb-3">Details</h4>
              <div className="flex flex-col gap-3 text-[14px]">
                <div className="flex justify-between gap-4">
                  <span className="text-foreground-secondary">Started</span>
                  <span className="text-foreground">
                    {formatMonth(project.createdAt)}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-foreground-secondary">Last update</span>
                  <span className="text-foreground">
                    {sortedEntries[0]
                      ? timeAgo(sortedEntries[0].createdAt)
                      : "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-foreground-secondary">Entries</span>
                  <span className="text-foreground">{workEntries.length}</span>
                </div>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* Sources — real */}
            <SourceStatusDock
              title="Sources"
              caption="Only connected sources can claim live input."
              items={sourceItems}
              layout="stack"
              className="border-0 bg-transparent p-0 shadow-none"
            />

            <div className="h-px bg-border" />

            {/* Value slots — the never-empty record shows its trajectory.
                Validation + Agent-readable are live now; Opportunity is
                honestly tagged "soon". */}
            <div className="flex flex-col gap-4">
              <RecordSlot icon={CheckCircle2} label="Validation">
                Vouches will appear here once requested — third-party validation
                that travels with the work. Ask from any update on the left.
              </RecordSlot>
              <RecordSlot
                icon={Bot}
                label="Agent-readable"
                action={
                  builderHandle ? (
                    <a
                      href={`/b/${builderHandle}/json`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[9px] uppercase tracking-[0.12em] text-foreground-tertiary underline underline-offset-2 hover:text-foreground"
                    >
                      JSON
                    </a>
                  ) : undefined
                }
              >
                Your record is machine-readable today — a JSON twin of your
                public page plus MCP, so the agents doing the looking read it
                straight from the source.
              </RecordSlot>
              <RecordSlot icon={Sparkles} label="Opportunity" coming>
                As your record grows, matched opportunities will route to your
                strongest, source-backed work.
              </RecordSlot>
            </div>
          </MaterialLayer>
        </aside>
      </m.div>

      <MobileActionDock
        actions={[
          {
            id: "publish",
            label:
              project.privacy === "public"
                ? publishing
                  ? "Updating"
                  : "Published"
                : publishing
                  ? "Publishing"
                  : "Publish",
            icon:
              project.privacy === "public" ? <Check size={14} /> : undefined,
            onClick: () => void handleTogglePublish(),
            disabled: publishing,
            primary: project.privacy !== "public",
          },
          {
            id: "edit",
            label: "Edit",
            icon: <Pencil size={14} />,
            onClick: () => setEditOpen(true),
          },
          ...(publicProjectHref
            ? [
                {
                  id: "live",
                  label: "Live",
                  icon: <ArrowUpRight size={14} />,
                  href: publicProjectHref,
                },
              ]
            : []),
        ]}
      />

      {/* Edit modal */}
      {editOpen && (
        <EditModal
          project={project}
          onClose={() => setEditOpen(false)}
          onSaved={() => void fetchProject()}
        />
      )}

      {/* Send moment — shown right after a successful publish */}
      {publishedOpen && builderHandle && (
        <PublishedDialog
          projectUrl={`${getSiteUrl()}/b/${builderHandle}/${project.slug ?? project.id}`}
          profileUrl={`${getSiteUrl()}/b/${builderHandle}`}
          includedEntryCount={publishedEntryCount}
          onClose={() => setPublishedOpen(false)}
        />
      )}
    </PageShell>
  );
}
