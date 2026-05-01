"use client";

import { getDownloadURL, ref, uploadBytesResumable } from "firebase/storage";
import {
  ArrowLeft,
  Copy,
  ExternalLink,
  FileText,
  GitBranch,
  GitCommit,
  Globe,
  Link2,
  Paperclip,
  Pencil,
  Plus,
  Rocket,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { toast } from "sonner";

import { getIdToken } from "@/lib/getIdToken";
import { storage } from "@/services/firebase";
import { useAuthStore } from "@/stores/authStore";
import type {
  Builder,
  Milestone,
  Project,
  Vouch,
  WorkEntry,
  WorkEntrySource,
} from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Helpers ─────────────────────────────────────────────────────────

function relativeTime(d: Date | string | undefined | null): string {
  if (!d) {
    return "—";
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return "—";
  }
  const diff = Date.now() - date.getTime();
  const hr = Math.floor(diff / 3600000);
  const day = Math.floor(diff / 86400000);
  if (hr < 1) {
    return "just now";
  }
  if (hr < 24) {
    return `${hr}h ago`;
  }
  if (day === 1) {
    return "yesterday";
  }
  return `${day} days ago`;
}

function fullDate(d: Date | string | undefined | null): string {
  if (!d) {
    return "—";
  }
  const date = d instanceof Date ? d : new Date(d);
  if (isNaN(date.getTime())) {
    return "—";
  }
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function favicon(url: string): string {
  try {
    const u = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=32`;
  } catch {
    return "";
  }
}

function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

// ── Source badge ─────────────────────────────────────────────────────

const SOURCE_LABELS: Record<WorkEntrySource, string> = {
  github_commit: "GitHub",
  github_release: "Release",
  gbp_review: "Review",
  gbp_milestone: "Milestone",
  linkedin_import: "LinkedIn",
  linkedin_post: "LinkedIn",
  square_order: "Square",
  square_catalog: "Square",
  instagram_post: "Instagram",
  instagram_metric: "Instagram",
  substack_post: "Substack",
  substack_subscriber: "Substack",
  sms: "SMS",
  email: "Email",
  manual: "Note",
};

const COVER_MAX_BYTES = 5 * 1024 * 1024;
const COVER_TYPES = ["image/jpeg", "image/png", "image/webp"];

function SourceBadge({ source }: { source: WorkEntrySource }) {
  const isGitHub = source === "github_commit" || source === "github_release";
  const isURL =
    source === "linkedin_post" ||
    source === "linkedin_import" ||
    source === "substack_post";
  const isNotion = false; // future
  const label = SOURCE_LABELS[source] ?? source;

  let Icon = FileText;
  if (isGitHub) {
    Icon = GitBranch;
  } else if (isURL) {
    Icon = Link2;
  } else if (isNotion) {
    Icon = Globe;
  } else if (source === "manual") {
    Icon = FileText;
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFFFF06] px-2 py-0.5 text-[11px] font-medium text-[#8B8FA5] border border-[#FFFFFF08]">
      <Icon size={10} strokeWidth={1.5} />
      {label}
    </span>
  );
}

// ── Inline editable text ────────────────────────────────────────────

function InlineText({
  value,
  onSave,
  placeholder,
  multiline = false,
  className = "",
}: {
  value: string;
  onSave: (next: string) => void;
  placeholder: string;
  multiline?: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLTextAreaElement | HTMLInputElement>(null);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const commit = () => {
    const next = draft.trim();
    setEditing(false);
    if (next !== value) {
      onSave(next);
    }
  };

  if (editing) {
    if (multiline) {
      return (
        <textarea
          ref={inputRef as RefObject<HTMLTextAreaElement>}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              commit();
            }
          }}
          autoFocus
          className={`w-full resize-none rounded-[10px] border border-[rgba(59,130,246,0.3)] bg-[rgba(255,255,255,0.03)] p-2 outline-none ${className}`}
        />
      );
    }
    return (
      <input
        ref={inputRef as RefObject<HTMLInputElement>}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setDraft(value);
            setEditing(false);
          }
          if (e.key === "Enter") {
            commit();
          }
        }}
        autoFocus
        className={`w-full rounded-[10px] border-b border-[rgba(59,130,246,0.3)] bg-transparent px-1 outline-none ${className}`}
      />
    );
  }

  return (
    <button
      onClick={() => setEditing(true)}
      className={`group inline-flex w-full items-center gap-2 rounded-[6px] text-left transition-colors hover:bg-[rgba(255,255,255,0.02)] ${className}`}
    >
      <span className={value ? "" : "text-[#5C6078]"}>
        {value || placeholder}
      </span>
      <Pencil
        size={12}
        strokeWidth={1.5}
        className="opacity-0 text-[#5C6078] transition-opacity group-hover:opacity-100"
      />
    </button>
  );
}

// ── Milestone Composer ──────────────────────────────────────────────

function MilestoneComposer({
  isImpactBuilder,
  onSubmit,
  initial,
  onCancel,
}: {
  isImpactBuilder: boolean;
  onSubmit: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void> | void;
  initial?: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  };
  onCancel?: () => void;
}) {
  const [shipped, setShipped] = useState(initial?.shipped ?? "");
  const [learned, setLearned] = useState(initial?.learned ?? "");
  const [next, setNext] = useState(initial?.next ?? "");
  const [evidence, setEvidence] = useState<string[]>(
    initial?.evidenceLinks ?? [],
  );
  const [evidenceInput, setEvidenceInput] = useState("");
  const [showEvidenceInput, setShowEvidenceInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const shippedPlaceholder = isImpactBuilder
    ? "What did you complete or move forward?"
    : "What did you ship this week?";
  const nextPlaceholder = isImpactBuilder
    ? "What's the next concrete step?"
    : "What are you doing next week?";

  const canSubmit = shipped.trim() || learned.trim() || next.trim();

  const handleSubmit = useCallback(async () => {
    if (!canSubmit || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        shipped: shipped.trim(),
        learned: learned.trim(),
        next: next.trim(),
        evidenceLinks: evidence,
      });
      if (!initial) {
        setShipped("");
        setLearned("");
        setNext("");
        setEvidence([]);
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    canSubmit,
    submitting,
    onSubmit,
    shipped,
    learned,
    next,
    evidence,
    initial,
  ]);

  const addEvidence = () => {
    const v = evidenceInput.trim();
    if (!v || evidence.length >= 5) {
      return;
    }
    try {
      new URL(v);
    } catch {
      toast.error("Enter a valid URL");
      return;
    }
    setEvidence((prev) => [...prev, v]);
    setEvidenceInput("");
    setShowEvidenceInput(false);
  };

  return (
    <div
      className="rounded-[14px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF09] p-4 backdrop-blur-[56px]"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void handleSubmit();
        }
      }}
    >
      <div className="flex flex-col gap-3">
        <ComposerField
          label="Shipped"
          value={shipped}
          onChange={setShipped}
          placeholder={shippedPlaceholder}
        />
        <ComposerField
          label="Learned"
          value={learned}
          onChange={setLearned}
          placeholder="What changed your thinking?"
        />
        <ComposerField
          label="Next"
          value={next}
          onChange={setNext}
          placeholder={nextPlaceholder}
        />
      </div>

      {/* Evidence row */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {evidence.map((url) => (
          <span
            key={url}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF06] px-2 py-1 text-[12px] text-[#EAEDF3]"
          >
            {favicon(url) && (
              <img src={favicon(url)} alt="" className="h-3 w-3 rounded-sm" />
            )}
            <span className="max-w-[180px] truncate">{domainOf(url)}</span>
            <button
              onClick={() => setEvidence(evidence.filter((u) => u !== url))}
              aria-label={`Remove ${url}`}
              className="text-[#5C6078] hover:text-[#EAEDF3]"
            >
              <X size={10} strokeWidth={1.5} />
            </button>
          </span>
        ))}
        {showEvidenceInput && evidence.length < 5 ? (
          <input
            type="url"
            value={evidenceInput}
            onChange={(e) => setEvidenceInput(e.target.value)}
            onBlur={addEvidence}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addEvidence();
              }
              if (e.key === "Escape") {
                setEvidenceInput("");
                setShowEvidenceInput(false);
              }
            }}
            autoFocus
            placeholder="https://..."
            className="h-7 rounded-[10px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-2 text-[12px] text-[#EAEDF3] outline-none"
          />
        ) : evidence.length < 5 ? (
          <button
            onClick={() => setShowEvidenceInput(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[12px] text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <Paperclip size={12} strokeWidth={1.5} />
            Add evidence
          </button>
        ) : null}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className="text-[12px] text-[#5C6078] font-[family-name:var(--font-geist)]">
          {initial ? "Esc to cancel" : "Cmd+Enter"}
        </span>
        <div className="flex gap-2">
          {onCancel && (
            <button
              onClick={onCancel}
              className="inline-flex h-9 items-center rounded-[12px] px-4 text-[13px] text-[#8B8FA5] hover:text-[#EAEDF3]"
            >
              Cancel
            </button>
          )}
          <button
            onClick={() => void handleSubmit()}
            disabled={!canSubmit || submitting}
            className="inline-flex h-9 items-center rounded-[12px] bg-[#EAEDF3] px-4 text-[13px] font-semibold text-[#0A0D14] transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? "Saving..." : initial ? "Update" : "Save milestone"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ComposerField({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
        {label}
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[72px] w-full resize-y rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 py-2.5 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[rgba(59,130,246,0.2)] focus:shadow-[0_0_0_2px_rgba(59,130,246,0.08)]"
      />
    </div>
  );
}

// ── Milestone row (past) ────────────────────────────────────────────

interface MilestoneViewModel {
  id: string;
  date: Date;
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks: string[];
  publishedAt?: unknown;
}

function MilestoneRow({
  milestone,
  isImpactBuilder,
  onUpdate,
  onTogglePublish,
}: {
  milestone: MilestoneViewModel;
  isImpactBuilder: boolean;
  onUpdate: (m: MilestoneViewModel) => Promise<void>;
  onTogglePublish: (m: MilestoneViewModel) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const isPublished = Boolean(milestone.publishedAt);

  if (editing) {
    return (
      <MilestoneComposer
        isImpactBuilder={isImpactBuilder}
        initial={{
          shipped: milestone.shipped,
          learned: milestone.learned,
          next: milestone.next,
          evidenceLinks: milestone.evidenceLinks,
        }}
        onSubmit={async (data) => {
          await onUpdate({ ...milestone, ...data });
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="relative rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px] [border-left:3px_solid_rgba(59,130,246,0.3)]">
      <div className="mb-2 flex items-start justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] font-semibold uppercase tracking-[0.5px] text-[#5C6078] font-[family-name:var(--font-geist)]">
            {milestone.date.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
              isPublished
                ? "bg-[rgba(92,184,92,0.1)] text-[#5CB85C]"
                : "bg-[#FFFFFF06] text-[#8B8FA5]"
            }`}
          >
            {isPublished ? "Published" : "Draft"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={publishing}
            onClick={() => {
              setPublishing(true);
              void onTogglePublish(milestone).finally(() =>
                setPublishing(false),
              );
            }}
            className="text-[12px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3] disabled:opacity-50"
          >
            {isPublished ? "Unpublish" : "Publish"}
          </button>
          <button
            onClick={() => setEditing(true)}
            aria-label="Edit milestone"
            className="text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <Pencil size={14} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      {(["shipped", "learned", "next"] as const).map((k) => {
        const text = milestone[k];
        if (!text) {
          return null;
        }
        return (
          <div key={k} className="mt-2">
            <p className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
              {k.charAt(0).toUpperCase() + k.slice(1)}
            </p>
            <p className="mt-0.5 text-[13px] text-[#EAEDF3]">{text}</p>
          </div>
        );
      })}
      {milestone.evidenceLinks.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {milestone.evidenceLinks.map((url) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF06] px-2 py-1 text-[12px] text-[#EAEDF3] hover:bg-[#FFFFFF0A]"
            >
              {favicon(url) && (
                <img src={favicon(url)} alt="" className="h-3 w-3 rounded-sm" />
              )}
              <span className="max-w-[180px] truncate">{domainOf(url)}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Work Entry Row ──────────────────────────────────────────────────

function WorkEntryRow({ entry }: { entry: WorkEntry }) {
  const occurredAt =
    entry.occurredAt instanceof Date
      ? entry.occurredAt
      : new Date(entry.occurredAt as unknown as string);

  return (
    <div className="flex items-start gap-3 rounded-[14px] border border-[#FFFFFF08] bg-[#FFFFFF04] px-4 py-3">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[13px] text-[#EAEDF3] leading-snug line-clamp-2">
            {entry.title}
          </span>
        </div>
        {entry.annotation && (
          <p className="mt-1 text-[12px] text-[#8B8FA5] line-clamp-2">
            {entry.annotation}
          </p>
        )}
        {entry.githubData?.message &&
          entry.githubData.message !== entry.title && (
            <p className="mt-1 text-[12px] text-[#5C6078] line-clamp-1 font-mono">
              {entry.githubData.message}
            </p>
          )}
        <div className="mt-1.5 flex items-center gap-2">
          <SourceBadge source={entry.source} />
          <span className="text-[11px] text-[#5C6078]">
            {fullDate(occurredAt)}
          </span>
          {entry.githubData?.sha && (
            <span className="text-[11px] text-[#5C6078] font-mono">
              {entry.githubData.sha}
            </span>
          )}
        </div>
      </div>
      {entry.githubData?.repoUrl && (
        <a
          href={entry.githubData.repoUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-[#5C6078] hover:text-[#EAEDF3] transition-colors"
          aria-label="View on GitHub"
        >
          <ExternalLink size={14} strokeWidth={1.5} />
        </a>
      )}
    </div>
  );
}

// ── Vouch Row ───────────────────────────────────────────────────────

function VouchRow({ vouch }: { vouch: Vouch }) {
  return (
    <div className="rounded-[14px] border border-[#FFFFFF08] bg-[#FFFFFF04] p-4 [border-left:3px_solid_rgba(59,130,246,0.25)]">
      {vouch.text && (
        <p className="text-[13px] text-[#EAEDF3] leading-relaxed">
          &ldquo;{vouch.text}&rdquo;
        </p>
      )}
      {vouch.contribution && (
        <p className="mt-2 text-[12px] text-[#8B8FA5]">
          <span className="font-semibold text-[#5C6078]">Contribution:</span>{" "}
          {vouch.contribution}
        </p>
      )}
      {vouch.outcome && (
        <p className="mt-1 text-[12px] text-[#8B8FA5]">
          <span className="font-semibold text-[#5C6078]">Outcome:</span>{" "}
          {vouch.outcome}
        </p>
      )}
      <div className="mt-3 flex items-center justify-between">
        <div>
          <p className="text-[12px] font-semibold text-[#EAEDF3]">
            {vouch.authorName ?? "Anonymous"}
          </p>
          {vouch.authorRole && (
            <p className="text-[11px] text-[#5C6078]">{vouch.authorRole}</p>
          )}
          {vouch.relationship && (
            <p className="text-[11px] text-[#5C6078]">{vouch.relationship}</p>
          )}
        </div>
        {vouch.completedAt && (
          <span className="text-[11px] text-[#5C6078]">
            {fullDate(vouch.completedAt)}
          </span>
        )}
      </div>
    </div>
  );
}

function CoverImageControl({
  project,
  onUploaded,
}: {
  project: Project;
  onUploaded: (url: string) => Promise<void>;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  const uploadCover = useCallback(
    (file: File) => {
      if (!storage) {
        toast.error("Uploads are unavailable right now.");
        return;
      }
      if (!COVER_TYPES.includes(file.type)) {
        toast.error("Use a JPG, PNG, or WebP image.");
        return;
      }
      if (file.size > COVER_MAX_BYTES) {
        toast.error("Cover image must be under 5MB.");
        return;
      }

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `covers/${project.builderId}/${project.id}/${Date.now()}.${ext}`;
      const storageRef = ref(storage, path);
      const task = uploadBytesResumable(storageRef, file, {
        contentType: file.type,
      });
      setUploading(true);
      setProgress(0);
      task.on(
        "state_changed",
        (snapshot) => {
          setProgress(
            Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100),
          );
        },
        () => {
          toast.error("Cover upload failed.");
          setUploading(false);
          setProgress(0);
        },
        () => {
          void (async () => {
            const url = await getDownloadURL(task.snapshot.ref);
            await onUploaded(url);
            toast.success("Cover image updated");
            setUploading(false);
            setProgress(0);
          })();
        },
      );
    },
    [onUploaded, project.builderId, project.id],
  );

  return (
    <div className="overflow-hidden rounded-[16px] border border-[#FFFFFF10] bg-[#FFFFFF04]">
      {project.coverImageUrl ? (
        <img
          src={project.coverImageUrl}
          alt=""
          className="aspect-[16/7] w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[16/7] items-center justify-center text-[13px] text-[#5C6078]">
          No cover image
        </div>
      )}
      <div className="flex items-center justify-between gap-3 px-3 py-2">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-[#EAEDF3]">
            Project cover
          </p>
          {uploading && (
            <p className="text-[11px] text-[#5C6078]">{progress}% uploaded</p>
          )}
        </div>
        <label
          htmlFor={inputId}
          className="inline-flex h-8 cursor-pointer items-center rounded-[10px] bg-[#EAEDF3] px-3 text-[12px] font-semibold text-[#0A0D14] opacity-100 transition-opacity hover:opacity-90"
        >
          {uploading ? "Uploading..." : "Upload"}
        </label>
        <input
          id={inputId}
          type="file"
          accept={COVER_TYPES.join(",")}
          disabled={uploading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              uploadCover(file);
            }
            e.currentTarget.value = "";
          }}
          className="sr-only"
        />
      </div>
    </div>
  );
}

// ── Tag Editor ─────────────────────────────────────────────────────

function TagEditor({
  tags,
  onSave,
  onClose,
}: {
  tags: string[];
  onSave: (tags: string[]) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<string[]>(tags);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const addTag = () => {
    const trimmed = input.trim().toLowerCase();
    if (trimmed && !draft.includes(trimmed) && draft.length < 10) {
      setDraft([...draft, trimmed]);
      setInput("");
    }
  };

  const removeTag = (tag: string) => {
    setDraft(draft.filter((t) => t !== tag));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default backdrop-blur-[4px]"
        style={{ background: "rgba(10,13,20,0.6)" }}
      />
      <div className="relative z-10 w-full max-w-[400px] rounded-[20px] border border-[#FFFFFF10] bg-[#0A0D14] p-6 shadow-[0_24px_80px_rgba(0,0,0,0.5)]">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Edit Tags
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF08] hover:text-[#EAEDF3]"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {draft.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF08] px-3 py-1.5 text-[13px] font-medium text-[#EAEDF3]"
            >
              {tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[#8B8FA5] transition-colors hover:bg-[#FFFFFF10] hover:text-[#EAEDF3]"
              >
                <X size={12} strokeWidth={2} />
              </button>
            </span>
          ))}
          {draft.length === 0 && (
            <span className="text-[13px] text-[#5C6078]">No tags yet</span>
          )}
        </div>

        <div className="mb-4 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag();
              }
            }}
            placeholder="Add a tag..."
            maxLength={30}
            className="h-10 flex-1 rounded-[12px] border border-[#FFFFFF10] bg-[#FFFFFF06] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none focus:border-[rgba(59,130,246,0.4)]"
          />
          <button
            type="button"
            onClick={addTag}
            disabled={!input.trim() || draft.length >= 10}
            className="inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-4 text-[13px] font-semibold text-[#0A0D14] transition-opacity hover:opacity-90 disabled:opacity-40"
          >
            Add
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="inline-flex h-10 items-center rounded-[12px] bg-[rgba(59,130,246,0.15)] px-4 text-[13px] font-semibold text-[#3B82F6] transition-colors hover:bg-[rgba(59,130,246,0.25)]"
          >
            Save Tags
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────

type TabId = "overview" | "worklog" | "vouches";

function TabBar({
  active,
  onChange,
  counts,
}: {
  active: TabId;
  onChange: (t: TabId) => void;
  counts: { worklog: number; vouches: number };
}) {
  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "overview", label: "Overview" },
    { id: "worklog", label: "Work Log", count: counts.worklog },
    { id: "vouches", label: "Vouches", count: counts.vouches },
  ];

  return (
    <div className="flex gap-1 border-b border-[#FFFFFF08] pb-0">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative flex items-center gap-1.5 px-4 py-2.5 text-[13px] font-medium transition-colors ${
            active === tab.id
              ? "text-[#EAEDF3]"
              : "text-[#8B8FA5] hover:text-[#EAEDF3]"
          }`}
        >
          {tab.label}
          {tab.count !== undefined && tab.count > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                active === tab.id
                  ? "bg-[rgba(59,130,246,0.15)] text-[#3B82F6]"
                  : "bg-[#FFFFFF06] text-[#5C6078]"
              }`}
            >
              {tab.count}
            </span>
          )}
          {active === tab.id && (
            <span className="absolute bottom-0 left-0 right-0 h-[2px] rounded-t-full bg-[#3B82F6]" />
          )}
        </button>
      ))}
    </div>
  );
}

// ── Helpers — milestone parsing ─────────────────────────────────────

function milestoneFromApi(m: Milestone): MilestoneViewModel {
  return {
    id: m.id,
    date:
      m.createdAt instanceof Date
        ? m.createdAt
        : new Date(m.createdAt as unknown as string),
    shipped: m.shipped ?? "",
    learned: m.learned ?? "",
    next: m.next ?? "",
    evidenceLinks: m.evidenceLinks ?? [],
    publishedAt: m.publishedAt,
  };
}

// ── Main Screen ────────────────────────────────────────────────────

export function ProjectDetailScreen() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { builderHandle } = useAuthStore();

  const [project, setProject] = useState<Project | null>(null);
  const [milestones, setMilestones] = useState<MilestoneViewModel[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntry[]>([]);
  const [vouches, setVouches] = useState<Vouch[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [tagEditorOpen, setTagEditorOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [isImpactBuilder, setIsImpactBuilder] = useState(false);
  const [vouchLink, setVouchLink] = useState("");
  const [creatingVouchLink, setCreatingVouchLink] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const idToken = await getIdToken();
        if (!idToken) {
          return;
        }

        const authHeaders = { Authorization: `Bearer ${idToken}` };

        const [
          projectRes,
          builderRes,
          milestonesRes,
          workEntriesRes,
          vouchesRes,
        ] = await Promise.all([
          fetch(`/api/builder/projects/${projectId}`, {
            headers: authHeaders,
          }),
          fetch("/api/builder", { headers: authHeaders }),
          fetch(
            `/api/builder/me/milestones?projectId=${encodeURIComponent(projectId)}`,
            { headers: authHeaders },
          ),
          fetch(
            `/api/builder/work-entries?projectId=${encodeURIComponent(projectId)}&limit=100`,
            { headers: authHeaders },
          ),
          fetch("/api/builder/vouches", { headers: authHeaders }),
        ]);

        if (!projectRes.ok) {
          toast.error("Project not found");
          router.push("/dashboard/projects");
          return;
        }

        const data = (await projectRes.json()) as { project: Project };
        setProject(data.project);

        if (builderRes.ok) {
          const builderData = (await builderRes.json()) as {
            builder: Builder | null;
          };
          setIsImpactBuilder(builderData.builder?.evidenceTrack === "impact");
        }

        if (milestonesRes.ok) {
          const md = (await milestonesRes.json()) as {
            milestones: Milestone[];
          };
          setMilestones(md.milestones.map(milestoneFromApi));
        }

        if (workEntriesRes.ok) {
          const wd = (await workEntriesRes.json()) as {
            entries: WorkEntry[];
          };
          setWorkEntries(wd.entries);
        }

        if (vouchesRes.ok) {
          const vd = (await vouchesRes.json()) as { vouches: Vouch[] };
          const completed = vd.vouches.filter(
            (v) => v.completedAt && v.text && v.projectId === projectId,
          );
          setVouches(completed);
        }
      } catch (err) {
        logger.error("Failed to load project:", err);
        toast.error("Failed to load project");
      } finally {
        setLoading(false);
      }
    })();
  }, [projectId, router]);

  const patchProject = useCallback(
    async (patch: Partial<Project>) => {
      if (!project) {
        return;
      }
      const prev = project;
      setProject({ ...project, ...patch });
      try {
        const token = await getIdToken();
        if (!token) {
          return;
        }
        const res = await fetch(`/api/builder/projects/${project.id}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(patch),
        });
        if (!res.ok) {
          setProject(prev);
          toast.error("Couldn't save change");
        }
      } catch {
        setProject(prev);
        toast.error("Couldn't save change");
      }
    },
    [project],
  );

  const submitMilestone = useCallback(
    async (data: {
      shipped: string;
      learned: string;
      next: string;
      evidenceLinks: string[];
    }) => {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch("/api/builder/me/milestones", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ week: 1, projectId, ...data }),
      });
      if (res.ok) {
        const response = (await res.json()) as { milestone: Milestone };
        setMilestones((prev) => [
          milestoneFromApi(response.milestone),
          ...prev,
        ]);
        toast.success("Milestone saved");
      } else {
        toast.error("Couldn't save milestone");
      }
    },
    [projectId],
  );

  const updateMilestone = useCallback(
    async (m: MilestoneViewModel) => {
      const previous = milestones;
      setMilestones((prev) => prev.map((x) => (x.id === m.id ? m : x)));
      try {
        const token = await getIdToken();
        if (!token) {
          setMilestones(previous);
          return;
        }
        const res = await fetch(`/api/builder/me/milestones/${m.id}`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            shipped: m.shipped,
            learned: m.learned,
            next: m.next,
            evidenceLinks: m.evidenceLinks,
          }),
        });
        if (!res.ok) {
          setMilestones(previous);
          toast.error("Couldn't save milestone");
        }
      } catch {
        setMilestones(previous);
        toast.error("Couldn't save milestone");
      }
    },
    [milestones],
  );

  const toggleMilestonePublish = useCallback(
    async (m: MilestoneViewModel) => {
      const previous = milestones;
      const nextPublishedAt = m.publishedAt ? undefined : new Date();
      setMilestones((prev) =>
        prev.map((x) =>
          x.id === m.id ? { ...x, publishedAt: nextPublishedAt } : x,
        ),
      );
      try {
        const token = await getIdToken();
        if (!token) {
          setMilestones(previous);
          return;
        }
        const action = m.publishedAt ? "unpublish" : "publish";
        const res = await fetch(
          `/api/builder/me/milestones/${m.id}/${action}`,
          {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          },
        );
        if (!res.ok) {
          setMilestones(previous);
          toast.error("Couldn't update milestone visibility");
          return;
        }
        toast.success(
          m.publishedAt ? "Milestone unpublished" : "Milestone published",
        );
      } catch {
        setMilestones(previous);
        toast.error("Couldn't update milestone visibility");
      }
    },
    [milestones],
  );

  const deleteProject = useCallback(async () => {
    if (!project) {
      return;
    }
    setDeletingProject(true);
    try {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/projects/${project.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        toast.error("Couldn't delete project");
        return;
      }
      toast.success("Project deleted");
      router.push("/dashboard/projects");
    } catch {
      toast.error("Couldn't delete project");
    } finally {
      setDeletingProject(false);
    }
  }, [project, router]);

  const createProjectVouchLink = useCallback(async () => {
    setCreatingVouchLink(true);
    try {
      const token = await getIdToken();
      if (!token) {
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
          note: `Project vouch for ${project?.title ?? projectId}`,
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't create vouch link");
        return;
      }
      const data = (await res.json()) as { url: string };
      setVouchLink(data.url);
      await navigator.clipboard.writeText(data.url);
      toast.success("Project vouch link copied");
    } catch {
      toast.error("Couldn't create vouch link");
    } finally {
      setCreatingVouchLink(false);
    }
  }, [project?.title, projectId]);

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        <div className="relative z-10 max-w-[1100px] px-4 py-8 sm:px-8 md:pl-24">
          <div className="h-7 w-40 rounded bg-[rgba(255,255,255,0.03)]" />
          <div className="mt-4 h-12 w-[480px] rounded bg-[rgba(255,255,255,0.03)]" />
          <div className="mt-2 h-5 w-[680px] rounded bg-[rgba(255,255,255,0.03)]" />
          <div className="mt-6 h-[280px] rounded-[20px] bg-[rgba(255,255,255,0.024)]" />
        </div>
      </div>
    );
  }

  if (!project) {
    return null;
  }

  const tags = project.evidenceBindings?.customUrls ?? [];
  const hasGitHub = Boolean(project.githubRepoUrl);

  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute h-[500px] w-[600px] rounded-full opacity-40"
        style={{
          left: 200,
          top: 100,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.09) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-[1280px] px-4 py-8 sm:px-8 md:pl-24">
        {/* Back */}
        <div className="mb-5">
          <Link
            href="/dashboard/projects"
            className="inline-flex items-center gap-2 text-[13px] text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
            Back to Projects
          </Link>
        </div>

        <div className="grid grid-cols-[1fr_320px] gap-6">
          {/* Left column */}
          <div className="space-y-6">
            {/* Project Meta Card */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="flex items-start justify-between gap-4">
                <h1 className="text-[22px] font-semibold leading-[1.2] text-[#EAEDF3] font-[family-name:var(--font-geist)] flex-1">
                  <InlineText
                    value={project.title}
                    onSave={(t) => void patchProject({ title: t })}
                    placeholder="Project name"
                    className="text-[22px] font-semibold"
                  />
                </h1>
                {builderHandle && (
                  <Link
                    href={`/b/${builderHandle}/${project.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1.5 rounded-[10px] border border-[rgba(59,130,246,0.2)] bg-[rgba(59,130,246,0.06)] px-3 py-1.5 text-[12px] font-medium text-[#3B82F6] transition-colors hover:bg-[rgba(59,130,246,0.1)]"
                  >
                    <ExternalLink size={12} strokeWidth={1.5} />
                    View public page
                  </Link>
                )}
              </div>

              <div className="mt-3 text-[14px] text-[#8B8FA5]">
                <InlineText
                  value={project.description ?? ""}
                  onSave={(d) => void patchProject({ description: d })}
                  placeholder="Add a description…"
                  multiline
                  className="text-[14px]"
                />
              </div>

              <div className="mt-4">
                <CoverImageControl
                  project={project}
                  onUploaded={(coverImageUrl) =>
                    patchProject({ coverImageUrl })
                  }
                />
              </div>

              {/* URL rows — always show, even without GitHub */}
              <div className="mt-4 grid grid-cols-1 gap-2">
                <UrlRow
                  icon={<GitBranch size={14} strokeWidth={1.5} />}
                  value={project.githubRepoUrl ?? ""}
                  onSave={(v) => void patchProject({ githubRepoUrl: v })}
                  placeholder="github.com/you/repo (optional)"
                />
                <UrlRow
                  icon={<ExternalLink size={14} strokeWidth={1.5} />}
                  value={project.projectUrl ?? ""}
                  onSave={(v) => void patchProject({ projectUrl: v })}
                  placeholder="yourproject.com (optional)"
                />
              </div>

              <div className="mt-4 rounded-[14px] border border-[#FFFFFF08] bg-[#FFFFFF04] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-[13px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                    Evidence bindings
                  </p>
                  <p className="text-[11px] text-[#5C6078]">
                    Route synced evidence into this project
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <UrlRow
                    icon={<GitBranch size={14} strokeWidth={1.5} />}
                    value={project.evidenceBindings?.githubRepo ?? ""}
                    onSave={(v) =>
                      void patchProject({
                        evidenceBindings: {
                          ...project.evidenceBindings,
                          githubRepo: v,
                        },
                      })
                    }
                    placeholder="github repo, e.g. you/repo"
                  />
                  <UrlRow
                    icon={<Globe size={14} strokeWidth={1.5} />}
                    value={
                      project.evidenceBindings?.squareCatalogCategory ?? ""
                    }
                    onSave={(v) =>
                      void patchProject({
                        evidenceBindings: {
                          ...project.evidenceBindings,
                          squareCatalogCategory: v,
                        },
                      })
                    }
                    placeholder="Square catalog category"
                  />
                  <UrlRow
                    icon={<ExternalLink size={14} strokeWidth={1.5} />}
                    value={project.evidenceBindings?.instagramHandle ?? ""}
                    onSave={(v) =>
                      void patchProject({
                        evidenceBindings: {
                          ...project.evidenceBindings,
                          instagramHandle: v,
                        },
                      })
                    }
                    placeholder="Instagram handle"
                  />
                  <UrlRow
                    icon={<Link2 size={14} strokeWidth={1.5} />}
                    value={project.evidenceBindings?.substackUrl ?? ""}
                    onSave={(v) =>
                      void patchProject({
                        evidenceBindings: {
                          ...project.evidenceBindings,
                          substackUrl: v,
                        },
                      })
                    }
                    placeholder="Substack URL"
                  />
                </div>
              </div>

              {/* Tags */}
              {tags.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {tags.map((t) => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 rounded-full bg-[#FFFFFF06] px-2.5 py-1 text-[12px] font-medium text-[#EAEDF3]"
                    >
                      {t}
                    </span>
                  ))}
                  <button
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-[#8B8FA5] hover:text-[#EAEDF3]"
                    onClick={() => setTagEditorOpen(true)}
                  >
                    <Plus size={12} strokeWidth={1.5} />
                    Add tag
                  </button>
                </div>
              )}
              {tags.length === 0 && (
                <div className="mt-3">
                  <button
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[12px] text-[#5C6078] hover:text-[#8B8FA5] transition-colors"
                    onClick={() => setTagEditorOpen(true)}
                  >
                    <Plus size={12} strokeWidth={1.5} />
                    Add tag
                  </button>
                </div>
              )}

              {/* Tag Editor Modal */}
              {tagEditorOpen && (
                <TagEditor
                  tags={tags}
                  onSave={(newTags) => {
                    void patchProject({
                      evidenceBindings: {
                        ...project.evidenceBindings,
                        customUrls: newTags,
                      },
                    });
                    toast.success("Tags saved");
                  }}
                  onClose={() => setTagEditorOpen(false)}
                />
              )}
            </div>

            {/* Tabbed section */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] backdrop-blur-[56px] shadow-[0_8px_40px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.03)] overflow-hidden">
              <div className="px-6 pt-5">
                <TabBar
                  active={activeTab}
                  onChange={setActiveTab}
                  counts={{
                    worklog: workEntries.length,
                    vouches: vouches.length,
                  }}
                />
              </div>

              <div className="p-6 pt-5">
                {/* Overview tab */}
                {activeTab === "overview" && (
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <h2 className="text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                          Milestones
                        </h2>
                        <span className="rounded-full bg-[#FFFFFF06] px-2 py-0.5 text-[11px] font-medium text-[#5C6078]">
                          {milestones.length}
                        </span>
                      </div>
                      {builderHandle && (
                        <Link
                          href={`/b/${builderHandle}/${project.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12px] font-medium text-[rgba(59,130,246,0.75)] hover:text-[#3B82F6]"
                        >
                          View on project page
                        </Link>
                      )}
                    </div>

                    <MilestoneComposer
                      isImpactBuilder={isImpactBuilder}
                      onSubmit={submitMilestone}
                    />

                    <div className="mt-5 space-y-3">
                      {milestones.length === 0 ? (
                        <p className="py-6 text-center text-[13px] text-[#5C6078]">
                          Log your first milestone to start building your story.
                        </p>
                      ) : (
                        milestones.map((m) => (
                          <MilestoneRow
                            key={m.id}
                            milestone={m}
                            isImpactBuilder={isImpactBuilder}
                            onUpdate={updateMilestone}
                            onTogglePublish={toggleMilestonePublish}
                          />
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Work Log tab */}
                {activeTab === "worklog" && (
                  <div>
                    {!hasGitHub && workEntries.length === 0 && (
                      <div className="mb-4 rounded-[12px] border border-[#FFFFFF08] bg-[#FFFFFF04] px-4 py-3">
                        <p className="text-[13px] text-[#8B8FA5]">
                          Work entries are auto-imported from GitHub. Connect a
                          repo above, or they&apos;ll appear here once linked.
                          Manual entries from the{" "}
                          <Link
                            href="/dashboard/log"
                            className="text-[#3B82F6] hover:underline"
                          >
                            Log Work
                          </Link>{" "}
                          screen also show here.
                        </p>
                      </div>
                    )}

                    <div className="space-y-2">
                      {workEntries.length === 0 ? (
                        <p className="py-8 text-center text-[13px] text-[#5C6078]">
                          No work entries yet for this project.
                        </p>
                      ) : (
                        workEntries.map((entry) => (
                          <WorkEntryRow key={entry.id} entry={entry} />
                        ))
                      )}
                    </div>
                  </div>
                )}

                {/* Vouches tab */}
                {activeTab === "vouches" && (
                  <div>
                    <div className="mb-4 flex items-center justify-between">
                      <p className="text-[13px] text-[#5C6078]">
                        {vouches.length === 0
                          ? "No vouches yet."
                          : `${vouches.length} vouch${vouches.length === 1 ? "" : "es"}`}
                      </p>
                      <button
                        type="button"
                        onClick={() => void createProjectVouchLink()}
                        disabled={creatingVouchLink}
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[rgba(59,130,246,0.75)] hover:text-[#3B82F6] transition-colors"
                      >
                        <Plus size={12} strokeWidth={1.5} />
                        {creatingVouchLink ? "Creating..." : "Get a vouch"}
                      </button>
                    </div>

                    <div className="space-y-3">
                      {vouchLink && (
                        <div className="rounded-[12px] border border-[rgba(59,130,246,0.18)] bg-[rgba(59,130,246,0.06)] px-3 py-2">
                          <p className="text-[11px] font-medium uppercase tracking-[0.5px] text-[#3B82F6]">
                            Project vouch link
                          </p>
                          <p className="mt-1 truncate text-[12px] text-[#8B8FA5]">
                            {vouchLink}
                          </p>
                        </div>
                      )}
                      {vouches.length === 0 ? (
                        <div className="rounded-[14px] border border-[#FFFFFF08] bg-[#FFFFFF04] px-5 py-8 text-center">
                          <p className="text-[13px] text-[#5C6078]">
                            Vouches build credibility. Share your vouch link to
                            get colleagues and mentors to speak to your work.
                          </p>
                          <button
                            type="button"
                            onClick={() => void createProjectVouchLink()}
                            disabled={creatingVouchLink}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-[10px] bg-[rgba(59,130,246,0.08)] border border-[rgba(59,130,246,0.15)] px-4 py-2 text-[13px] font-medium text-[#3B82F6] transition-colors hover:bg-[rgba(59,130,246,0.12)]"
                          >
                            <ExternalLink size={13} strokeWidth={1.5} />
                            {creatingVouchLink
                              ? "Creating..."
                              : "Create project vouch link"}
                          </button>
                        </div>
                      ) : (
                        vouches.map((v) => <VouchRow key={v.id} vouch={v} />)
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right column - sticky */}
          <aside className="sticky top-8 space-y-4 self-start">
            {/* Status Panel */}
            <div className="rounded-[20px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF09] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_hsl(var(--glow-accent))]">
              <div className="flex items-center gap-2">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{
                    backgroundColor:
                      project.projectUrlStatus === "live"
                        ? "#5CB85C"
                        : project.projectUrlStatus === "down"
                          ? "#E85D5D"
                          : "#5C6078",
                  }}
                />
                <span className="text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  {project.projectUrlStatus === "live"
                    ? "Live"
                    : project.projectUrlStatus === "down"
                      ? "Down"
                      : hasGitHub
                        ? "No deploy data"
                        : "No URL connected"}
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-2">
                {hasGitHub ? (
                  <>
                    <SidebarRow
                      icon={<GitCommit size={14} strokeWidth={1.5} />}
                      label="Last commit"
                      value={relativeTime(project.lastActiveAt)}
                    />
                    <SidebarRow
                      icon={<Rocket size={14} strokeWidth={1.5} />}
                      label="Last deploy"
                      value={relativeTime(project.lastActiveAt)}
                    />
                  </>
                ) : (
                  <p className="text-[12px] text-[#5C6078] px-2">
                    Connect a GitHub repo to track commits and deploys.
                  </p>
                )}
                {builderHandle && (
                  <Link
                    href={`/b/${builderHandle}/${project.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-[10px] px-2 py-2 text-[13px] text-[#3B82F6] transition-colors hover:bg-[rgba(59,130,246,0.06)]"
                  >
                    <ExternalLink size={14} strokeWidth={1.5} />
                    View public page
                  </Link>
                )}
              </div>
            </div>

            {/* Work entries summary (sidebar) */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px]">
              <label
                htmlFor="project-privacy"
                className="text-[14px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]"
              >
                Visibility
              </label>
              <select
                id="project-privacy"
                value={project.privacy}
                onChange={(e) =>
                  void patchProject({
                    privacy: e.target.value as Project["privacy"],
                  })
                }
                className="mt-3 h-10 w-full rounded-[12px] border border-[#FFFFFF10] bg-[#FFFFFF06] px-3 text-[13px] text-[#EAEDF3] outline-none focus:border-[rgba(59,130,246,0.35)]"
              >
                <option value="public">Public</option>
                <option value="link">Link only</option>
                <option value="private">Private</option>
              </select>
              <p className="mt-2 text-[12px] leading-5 text-[#5C6078]">
                Public projects appear on your proof page. Link-only projects
                require a shared URL.
              </p>
            </div>

            {/* Work entries summary (sidebar) */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Activity
                </h3>
                <button
                  onClick={() => setActiveTab("worklog")}
                  className="text-[12px] font-medium text-[rgba(59,130,246,0.75)] hover:text-[#3B82F6] transition-colors"
                >
                  View all
                </button>
              </div>
              {workEntries.length === 0 ? (
                <p className="text-[12px] text-[#5C6078]">No entries yet</p>
              ) : (
                <div className="space-y-1.5">
                  {workEntries.slice(0, 5).map((entry) => (
                    <div key={entry.id} className="flex items-start gap-2">
                      <SourceBadge source={entry.source} />
                      <p className="flex-1 text-[12px] text-[#8B8FA5] line-clamp-1">
                        {entry.title}
                      </p>
                    </div>
                  ))}
                  {workEntries.length > 5 && (
                    <button
                      onClick={() => setActiveTab("worklog")}
                      className="mt-1 text-[11px] text-[#5C6078] hover:text-[#8B8FA5] transition-colors"
                    >
                      +{workEntries.length - 5} more
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Vouches sidebar */}
            <div className="rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[14px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  Vouches
                </h3>
                <button
                  onClick={() => {
                    setActiveTab("vouches");
                    if (vouches.length === 0) {
                      void createProjectVouchLink();
                    }
                  }}
                  className="text-[12px] font-medium text-[rgba(59,130,246,0.75)] hover:text-[#3B82F6] transition-colors"
                >
                  {vouches.length > 0 ? "View all" : "Get vouched"}
                </button>
              </div>
              {vouches.length === 0 ? (
                <p className="text-[12px] text-[#5C6078]">No vouches yet</p>
              ) : (
                <div className="space-y-2">
                  {vouches.slice(0, 2).map((v) => (
                    <div
                      key={v.id}
                      className="rounded-[10px] bg-[#FFFFFF04] p-2.5"
                    >
                      {v.text && (
                        <p className="text-[11px] text-[#8B8FA5] line-clamp-2">
                          &ldquo;{v.text}&rdquo;
                        </p>
                      )}
                      <p className="mt-1 text-[11px] font-medium text-[#5C6078]">
                        {v.authorName ?? "Anonymous"}
                        {v.authorRole ? ` · ${v.authorRole}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-[20px] border border-[rgba(232,93,93,0.18)] bg-[rgba(232,93,93,0.05)] p-4 backdrop-blur-[56px]">
              <h3 className="text-[14px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                Danger zone
              </h3>
              <p className="mt-2 text-[12px] leading-5 text-[#8B8FA5]">
                Delete this project and remove it from your dashboard and proof
                page.
              </p>
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(true)}
                className="mt-3 inline-flex h-9 items-center gap-2 rounded-[12px] bg-[#E85D5D] px-3 text-[13px] font-semibold text-white hover:bg-[#F87171]"
              >
                <Trash2 size={14} strokeWidth={1.5} />
                Delete project
              </button>
            </div>
          </aside>
        </div>
      </div>
      {deleteConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-project-title"
            className="w-full max-w-[420px] rounded-[20px] border border-[#FFFFFF10] bg-[#0F1320] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.45)]"
          >
            <h2
              id="delete-project-title"
              className="text-[18px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]"
            >
              Delete {project.title}?
            </h2>
            <p className="mt-2 text-[13px] leading-5 text-[#8B8FA5]">
              This permanently removes the project from your dashboard and proof
              page.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                disabled={deletingProject}
                className="inline-flex h-10 items-center rounded-[12px] px-4 text-[13px] font-medium text-[#8B8FA5] hover:bg-[#FFFFFF08] hover:text-[#EAEDF3] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void deleteProject()}
                disabled={deletingProject}
                className="inline-flex h-10 items-center rounded-[12px] bg-[#E85D5D] px-4 text-[13px] font-semibold text-white hover:bg-[#F87171] disabled:opacity-50"
              >
                {deletingProject ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function UrlRow({
  icon,
  value,
  onSave,
  placeholder,
}: {
  icon: ReactNode;
  value: string;
  onSave: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div className="flex items-center gap-2 rounded-[14px] bg-[#FFFFFF06] px-3 py-2.5">
      <span className="shrink-0 text-[#5C6078]">{icon}</span>
      <div className="flex-1 text-[13px] text-[#EAEDF3]">
        <InlineText
          value={value}
          onSave={onSave}
          placeholder={placeholder}
          className="text-[13px]"
        />
      </div>
      {value && (
        <button
          aria-label="Copy URL"
          onClick={() => {
            void navigator.clipboard.writeText(value);
            toast.success("Copied");
          }}
          className="shrink-0 text-[#5C6078] transition-colors hover:text-[#EAEDF3]"
        >
          <Copy size={14} strokeWidth={1.5} />
        </button>
      )}
    </div>
  );
}

function SidebarRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-2 py-1">
      <div className="flex items-center gap-2 text-[13px] text-[#8B8FA5]">
        <span className="text-[#5C6078]">{icon}</span>
        {label}
      </div>
      <span className="text-[13px] text-[#EAEDF3]">{value}</span>
    </div>
  );
}
