"use client";

import {
  BookOpen,
  ChevronDown,
  Cloud,
  FolderOpen,
  Link2,
  Paperclip,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import React from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { getIdToken } from "@/lib/getIdToken";
import { useAuthStore } from "@/stores/authStore";
import type { Builder, Project, WorkEntry } from "@/types/accelerator";

// ── Types ───────────────────────────────────────────────────────────

interface LogPayload {
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks: string[];
}

type SaveState = "saved" | "saving" | "unsaved" | "restored";
type EntryMode = "describe" | "link" | "manual";

// ── Helpers ─────────────────────────────────────────────────────────

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todaySubtitle(): string {
  const d = new Date();
  return d.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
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

function parseEntryAnnotation(entry: WorkEntry): LogPayload {
  if (!entry.annotation) {
    return {
      shipped: entry.title || "",
      learned: "",
      next: "",
      evidenceLinks: [],
    };
  }
  try {
    const parsed = JSON.parse(entry.annotation) as LogPayload;
    if (
      typeof parsed.shipped === "string" &&
      typeof parsed.learned === "string" &&
      typeof parsed.next === "string"
    ) {
      return {
        shipped: parsed.shipped,
        learned: parsed.learned,
        next: parsed.next,
        evidenceLinks: Array.isArray(parsed.evidenceLinks)
          ? parsed.evidenceLinks
          : [],
      };
    }
  } catch {
    /* fallthrough */
  }
  return {
    shipped: entry.title || "",
    learned: entry.annotation || "",
    next: "",
    evidenceLinks: [],
  };
}

function entryDate(e: WorkEntry): Date {
  if (e.createdAt instanceof Date) {
    return e.createdAt;
  }
  if (typeof e.createdAt === "string") {
    return new Date(e.createdAt);
  }
  return new Date(e.dateKey + "T00:00:00");
}

function weekGroup(d: Date): string {
  const today = new Date();
  const diffDays = Math.floor(
    (today.getTime() - d.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diffDays < 7) {
    return "This week";
  }
  if (diffDays < 14) {
    return "Last week";
  }
  const start = new Date(d);
  start.setDate(d.getDate() - d.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const fmt = (x: Date) =>
    x.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${fmt(start)}–${fmt(end)}`;
}

function dateChip(d: Date): string {
  return d
    .toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    })
    .replace(",", "");
}

// ── Mode Tab ─────────────────────────────────────────────────────────

function ModeTab({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium transition-colors ${
        active
          ? "bg-[#FFFFFF10] text-[#EAEDF3]"
          : "text-[#8B8FA5] hover:text-[#EAEDF3]"
      }`}
    >
      {children}
    </button>
  );
}

// ── Project Picker (inline in compose) ──────────────────────────────

function ProjectPicker({
  projects,
  value,
  onChange,
}: {
  projects: Project[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const selected = projects.find((p) => p.id === value);
  return (
    <div className="relative inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-2.5">
      <FolderOpen size={12} strokeWidth={1.5} className="text-[#5C6078]" />
      <select
        aria-label="Project"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="appearance-none bg-transparent pr-4 text-[13px] text-[#EAEDF3] outline-none"
      >
        <option value="" className="bg-[#0A0D14]">
          No project
        </option>
        {projects.map((p) => (
          <option key={p.id} value={p.id} className="bg-[#0A0D14]">
            {p.title}
          </option>
        ))}
      </select>
      <ChevronDown
        size={10}
        strokeWidth={1.5}
        className="pointer-events-none absolute right-2 text-[#5C6078]"
      />
      {selected && (
        <span className="sr-only"> — {selected.title} selected</span>
      )}
    </div>
  );
}

// ── Compose Card ────────────────────────────────────────────────────

function ComposeCard({
  builder,
  projects,
  selectedProjectId,
  onProjectChange,
  onSubmitted,
}: {
  builder: Builder;
  projects: Project[];
  selectedProjectId: string | null;
  onProjectChange: (id: string | null) => void;
  onSubmitted: (entry: WorkEntry) => void;
}) {
  const isImpactBuilder = builder.evidenceTrack === "impact";
  const storageKey = `wp:log-draft:${builder.uid}:${todayKey()}`;

  const [mode, setMode] = useState<EntryMode>("describe");
  const [shipped, setShipped] = useState("");
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkNote, setLinkNote] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [evidence, setEvidence] = useState<string[]>([]);
  const [evidenceInput, setEvidenceInput] = useState("");
  const [showEvidenceInput, setShowEvidenceInput] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [submitting, setSubmitting] = useState(false);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoreShownRef = useRef(false);

  // Restore draft on mount
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      return;
    }
    try {
      const draft = JSON.parse(raw) as LogPayload;
      setShipped(draft.shipped || "");
      setLearned(draft.learned || "");
      setNext(draft.next || "");
      setEvidence(draft.evidenceLinks || []);
      if (
        (draft.shipped || draft.learned || draft.next) &&
        !restoreShownRef.current
      ) {
        restoreShownRef.current = true;
        setSaveState("restored");
        setTimeout(() => setSaveState("saved"), 2000);
      }
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  // Autosave debounced 800ms (describe mode only)
  useEffect(() => {
    if (typeof window === "undefined" || mode !== "describe") {
      return;
    }
    const empty = !shipped && !learned && !next && evidence.length === 0;
    if (empty) {
      localStorage.removeItem(storageKey);
      return;
    }
    setSaveState("unsaved");
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      setSaveState("saving");
      const draft: LogPayload = {
        shipped,
        learned,
        next,
        evidenceLinks: evidence,
      };
      localStorage.setItem(storageKey, JSON.stringify(draft));
      setSaveState("saved");
    }, 800);
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [shipped, learned, next, evidence, storageKey, mode]);

  const canSubmit = (() => {
    if (mode === "describe") {
      return !!(shipped.trim() || learned.trim() || next.trim());
    }
    if (mode === "link") {
      return !!linkUrl.trim();
    }
    if (mode === "manual") {
      return !!manualTitle.trim();
    }
    return false;
  })();

  const buildPayload = (): { title: string; annotation: string } => {
    if (mode === "link") {
      const payload: LogPayload = {
        shipped: linkNote.trim() || linkUrl.trim(),
        learned: "",
        next: "",
        evidenceLinks: [linkUrl.trim()],
      };
      return {
        title: (linkNote.trim() || domainOf(linkUrl)).slice(0, 200),
        annotation: JSON.stringify(payload),
      };
    }
    if (mode === "manual") {
      const payload: LogPayload = {
        shipped: manualTitle.trim(),
        learned: "",
        next: "",
        evidenceLinks: [],
      };
      return {
        title: manualTitle.trim().slice(0, 200),
        annotation: JSON.stringify(payload),
      };
    }
    // describe
    const payload: LogPayload = {
      shipped: shipped.trim(),
      learned: learned.trim(),
      next: next.trim(),
      evidenceLinks: evidence,
    };
    const title =
      payload.shipped || payload.learned || payload.next || "Work logged";
    return { title: title.slice(0, 200), annotation: JSON.stringify(payload) };
  };

  const submit = useCallback(async () => {
    if (!canSubmit || submitting) {
      return;
    }
    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        toast.error("Sign in required");
        return;
      }
      const { title, annotation } = buildPayload();
      const res = await fetch("/api/builder/work-entries", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title,
          annotation,
          projectId: selectedProjectId ?? undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Couldn't save. Try again.");
        return;
      }
      const data = (await res.json()) as { entry: WorkEntry };
      onSubmitted(data.entry);
      setShipped("");
      setLearned("");
      setNext("");
      setLinkUrl("");
      setLinkNote("");
      setManualTitle("");
      setEvidence([]);
      localStorage.removeItem(storageKey);
      toast.success("Work logged.");
    } catch {
      toast.error("Couldn't save. Try again.");
    } finally {
      setSubmitting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    canSubmit,
    submitting,
    mode,
    shipped,
    learned,
    next,
    linkUrl,
    linkNote,
    manualTitle,
    evidence,
    selectedProjectId,
    onSubmitted,
    storageKey,
  ]);

  const addEvidence = () => {
    const v = evidenceInput.trim();
    if (!v || evidence.length >= 5) {
      setEvidenceInput("");
      setShowEvidenceInput(false);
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

  const shippedPlaceholder = isImpactBuilder
    ? "What did you finish, deliver, or move forward?"
    : "What did you build, launch, or complete?";
  const nextPlaceholder = isImpactBuilder
    ? "What's the next concrete action?"
    : "What are you building next?";

  return (
    <div
      className="rounded-[20px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF09] p-6 backdrop-blur-[56px] shadow-[0_8px_40px_hsl(var(--glow-accent)),inset_0_1px_0_rgba(255,255,255,0.03)]"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void submit();
        }
      }}
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="text-[16px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Log work
          </h2>
          {/* Project picker inline */}
          <ProjectPicker
            projects={projects}
            value={selectedProjectId}
            onChange={onProjectChange}
          />
        </div>
        {mode === "describe" && <SaveIndicator state={saveState} />}
      </div>

      {/* No GitHub notice */}
      <p className="mt-2.5 text-[12px] text-[#5C6078]">
        Any progress counts — writing, research, calls, shipping code, whatever
        moved things forward. No GitHub required.
      </p>

      {/* Mode tabs */}
      <div className="mt-4 flex items-center gap-1">
        <ModeTab
          active={mode === "describe"}
          onClick={() => setMode("describe")}
        >
          Describe
        </ModeTab>
        <ModeTab active={mode === "link"} onClick={() => setMode("link")}>
          <Link2 size={12} strokeWidth={1.5} />
          Link
        </ModeTab>
        <ModeTab active={mode === "manual"} onClick={() => setMode("manual")}>
          <Pencil size={12} strokeWidth={1.5} />
          Quick entry
        </ModeTab>
      </div>

      {/* Mode body */}
      <div className="mt-4">
        {mode === "describe" && (
          <div className="flex flex-col gap-4">
            <ComposeField
              label="Shipped"
              value={shipped}
              onChange={setShipped}
              placeholder={shippedPlaceholder}
            />
            <ComposeField
              label="Learned"
              value={learned}
              onChange={setLearned}
              placeholder="What changed your thinking or surprised you?"
            />
            <ComposeField
              label="Next"
              value={next}
              onChange={setNext}
              placeholder={nextPlaceholder}
            />
            {/* Evidence chip row */}
            <div className="flex flex-wrap items-center gap-1.5">
              {evidence.map((url) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF06] px-2 py-1 text-[12px] text-[#EAEDF3]"
                >
                  {favicon(url) && (
                    <img
                      src={favicon(url)}
                      alt=""
                      className="h-3 w-3 rounded-sm"
                    />
                  )}
                  <span className="max-w-[180px] truncate">
                    {domainOf(url)}
                  </span>
                  <button
                    onClick={() =>
                      setEvidence(evidence.filter((u) => u !== url))
                    }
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
          </div>
        )}

        {mode === "link" && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
                URL
              </span>
              <input
                type="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="h-10 rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[rgba(59,130,246,0.2)] focus:shadow-[0_0_0_2px_rgba(59,130,246,0.08)]"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
                Note{" "}
                <span className="font-normal text-[#5C6078]">(optional)</span>
              </span>
              <input
                type="text"
                value={linkNote}
                onChange={(e) => setLinkNote(e.target.value)}
                placeholder="What is this? What did it unlock?"
                className="h-10 rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[rgba(59,130,246,0.2)] focus:shadow-[0_0_0_2px_rgba(59,130,246,0.08)]"
              />
            </div>
          </div>
        )}

        {mode === "manual" && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
              What did you do?
            </span>
            <textarea
              aria-label="Work description"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="Finished onboarding flow, fixed pricing bug, wrote 3 cold emails..."
              className="min-h-[80px] w-full resize-y rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 py-2.5 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[rgba(59,130,246,0.2)] focus:shadow-[0_0_0_2px_rgba(59,130,246,0.08)]"
            />
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-5 flex items-center justify-between">
        <span className="text-[12px] text-[#5C6078] font-[family-name:var(--font-geist)]">
          Cmd+Enter to submit
        </span>
        <button
          onClick={() => void submit()}
          aria-disabled={!canSubmit}
          className={`inline-flex h-10 items-center rounded-[12px] bg-[#EAEDF3] px-5 text-[13px] font-semibold text-[#0A0D14] transition-opacity ${
            !canSubmit ? "cursor-not-allowed opacity-40" : "hover:bg-white"
          }`}
        >
          {submitting ? "Logging..." : "Log work"}
        </button>
      </div>
    </div>
  );
}

function ComposeField({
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
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="min-h-[72px] w-full resize-y rounded-[12px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-3 py-2.5 text-[14px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none transition-colors focus:border-[rgba(59,130,246,0.2)] focus:shadow-[0_0_0_2px_rgba(59,130,246,0.08)]"
      />
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text =
    state === "saving"
      ? "Saving..."
      : state === "unsaved"
        ? "Unsaved changes"
        : state === "restored"
          ? "Draft restored"
          : "Saved";
  return (
    <div
      aria-live="polite"
      className="flex items-center gap-1.5 text-[12px] text-[#5C6078] transition-opacity"
    >
      <Cloud size={14} strokeWidth={1.5} />
      <span>{text}</span>
    </div>
  );
}

// ── Past entry row ──────────────────────────────────────────────────

function PastEntryRow({
  entry,
  onUpdate,
  onDelete,
  isImpactBuilder,
}: {
  entry: WorkEntry;
  onUpdate: (id: string, payload: LogPayload) => Promise<void>;
  onDelete: (entry: WorkEntry) => void;
  isImpactBuilder: boolean;
}) {
  const initial = useMemo(() => parseEntryAnnotation(entry), [entry]);
  const [editing, setEditing] = useState(false);
  const [shipped, setShipped] = useState(initial.shipped);
  const [learned, setLearned] = useState(initial.learned);
  const [next, setNext] = useState(initial.next);

  if (editing) {
    return (
      <div
        className="rounded-[14px] border border-[rgba(59,130,246,0.18)] bg-[#FFFFFF09] p-4"
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void onUpdate(entry.id, {
              shipped,
              learned,
              next,
              evidenceLinks: initial.evidenceLinks,
            }).then(() => setEditing(false));
          }
          if (e.key === "Escape") {
            setShipped(initial.shipped);
            setLearned(initial.learned);
            setNext(initial.next);
            setEditing(false);
          }
        }}
      >
        <ComposeField
          label="Shipped"
          value={shipped}
          onChange={setShipped}
          placeholder={
            isImpactBuilder
              ? "What did you finish, deliver, or move forward?"
              : "What did you build, launch, or complete?"
          }
        />
        <div className="mt-3">
          <ComposeField
            label="Learned"
            value={learned}
            onChange={setLearned}
            placeholder="What changed your thinking?"
          />
        </div>
        <div className="mt-3">
          <ComposeField
            label="Next"
            value={next}
            onChange={setNext}
            placeholder={
              isImpactBuilder
                ? "What's the next concrete action?"
                : "What are you building next?"
            }
          />
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button
            onClick={() => setEditing(false)}
            className="inline-flex h-9 items-center rounded-[12px] px-4 text-[13px] text-[#8B8FA5] hover:text-[#EAEDF3]"
          >
            Cancel
          </button>
          <button
            onClick={() =>
              void onUpdate(entry.id, {
                shipped,
                learned,
                next,
                evidenceLinks: initial.evidenceLinks,
              }).then(() => setEditing(false))
            }
            className="inline-flex h-9 items-center rounded-[12px] bg-[#EAEDF3] px-4 text-[13px] font-semibold text-[#0A0D14]"
          >
            Update
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[14px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-4 backdrop-blur-[56px]">
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-md bg-[#FFFFFF06] px-2 py-1 text-[12px] font-semibold text-[#5C6078] font-[family-name:var(--font-geist)]">
          {dateChip(entryDate(entry))}
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditing(true)}
            aria-label="Edit"
            className="text-[#8B8FA5] transition-colors hover:text-[#EAEDF3]"
          >
            <Pencil size={16} strokeWidth={1.5} />
          </button>
          <button
            onClick={() => onDelete(entry)}
            aria-label="Delete"
            className="text-[#8B8FA5] transition-colors hover:text-[#E85D5D]"
          >
            <Trash2 size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        {(["shipped", "learned", "next"] as const).map((k) => (
          <div key={k}>
            <p className="text-[13px] font-semibold text-[#8B8FA5] font-[family-name:var(--font-geist)]">
              {k.charAt(0).toUpperCase() + k.slice(1)}
            </p>
            <p className="mt-0.5 text-[13px] text-[#EAEDF3]">
              {initial[k] || <span className="text-[#5C6078]">—</span>}
            </p>
          </div>
        ))}
      </div>
      {initial.evidenceLinks.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {initial.evidenceLinks.map((url) => (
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

// ── Main Screen ─────────────────────────────────────────────────────

export function LogWorkScreen() {
  const { user, loading: authLoading } = useAuthStore();
  const [builder, setBuilder] = useState<Builder | null>(null);
  const [entries, setEntries] = useState<WorkEntry[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [filterProjectId, setFilterProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) {
      if (!user) {
        setLoading(false);
      }
      return;
    }
    void (async () => {
      const token = await getIdToken();
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const [entriesRes, builderRes, projectsRes] = await Promise.all([
          fetch("/api/builder/work-entries?limit=100", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/builder", {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch("/api/builder/projects", {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (entriesRes.ok) {
          const d = (await entriesRes.json()) as { entries: WorkEntry[] };
          setEntries(d.entries ?? []);
        }
        if (builderRes.ok) {
          const d = (await builderRes.json()) as { builder: Builder | null };
          setBuilder(d.builder);
        }
        if (projectsRes.ok) {
          const d = (await projectsRes.json()) as { projects: Project[] };
          setProjects(d.projects ?? []);
        }
      } catch {
        toast.error("Couldn't load your log");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, authLoading]);

  const handleSubmitted = useCallback((entry: WorkEntry) => {
    setEntries((prev) => [entry, ...prev]);
  }, []);

  const handleUpdateEntry = useCallback(
    async (id: string, payload: LogPayload) => {
      const token = await getIdToken();
      if (!token) {
        return;
      }
      const res = await fetch(`/api/builder/work-entries/${id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ annotation: JSON.stringify(payload) }),
      });
      if (res.ok) {
        setEntries((prev) =>
          prev.map((e) =>
            e.id === id ? { ...e, annotation: JSON.stringify(payload) } : e,
          ),
        );
      } else {
        toast.error("Couldn't update");
      }
    },
    [],
  );

  const handleDeleteEntry = useCallback(
    (entry: WorkEntry) => {
      toast("Delete this work entry?", {
        description: entry.title,
        action: {
          label: "Delete",
          onClick: () => {
            void (async () => {
              const previous = entries;
              setEntries((prev) => prev.filter((e) => e.id !== entry.id));
              try {
                const token = await getIdToken();
                if (!token) {
                  setEntries(previous);
                  return;
                }
                const res = await fetch(
                  `/api/builder/work-entries/${entry.id}`,
                  {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` },
                  },
                );
                if (!res.ok) {
                  setEntries(previous);
                  toast.error("Couldn't delete work entry");
                  return;
                }
                toast.success("Work entry deleted");
              } catch {
                setEntries(previous);
                toast.error("Couldn't delete work entry");
              }
            })();
          },
        },
      });
    },
    [entries],
  );

  // Group by week — filtered by filterProjectId (history filter, separate from compose)
  const grouped = useMemo(() => {
    const groups = new Map<string, WorkEntry[]>();
    const filtered = filterProjectId
      ? entries.filter((e) => e.projectId === filterProjectId)
      : entries;
    for (const e of filtered) {
      const k = weekGroup(entryDate(e));
      const arr = groups.get(k) ?? [];
      arr.push(e);
      groups.set(k, arr);
    }
    return Array.from(groups.entries());
  }, [entries, filterProjectId]);

  const isImpactBuilder = builder?.evidenceTrack === "impact";

  if (!authLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center px-6">
        <div className="text-center">
          <h1 className="text-[24px] font-bold text-[#EAEDF3]">
            Sign in required
          </h1>
          <Link
            href="/signin"
            className="mt-4 inline-block text-[14px] text-[#3B82F6]"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Ambient glow */}
      <div
        className="pointer-events-none absolute h-[500px] w-[500px] rounded-full opacity-40"
        style={{
          left: 250,
          top: 80,
          background:
            "radial-gradient(ellipse at center, rgba(59,130,246,0.1) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-[900px] px-4 py-8 sm:px-8 md:pl-24">
        {/* Title Row */}
        <div className="mb-6">
          <h1 className="text-[28px] font-bold leading-[1.1] tracking-[-0.01em] text-[#EAEDF3] font-[family-name:var(--font-geist)]">
            Work log
          </h1>
          <p className="mt-1 text-[13px] text-[#5C6078]">
            Today, {todaySubtitle()}
          </p>
        </div>

        {/* Compose Card (sticky) */}
        {builder && (
          <div className="sticky top-8 z-20 mb-8">
            <ComposeCard
              builder={builder}
              projects={projects}
              selectedProjectId={selectedProjectId}
              onProjectChange={setSelectedProjectId}
              onSubmitted={handleSubmitted}
            />
          </div>
        )}

        {/* History filter — separate from compose project */}
        {entries.length > 0 && projects.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <span className="text-[12px] text-[#5C6078]">Filter:</span>
            <div className="relative inline-flex h-7 items-center gap-1.5 rounded-[10px] border border-[#FFFFFF10] bg-[rgba(255,255,255,0.03)] px-2.5">
              <select
                aria-label="Filter by project"
                value={filterProjectId ?? ""}
                onChange={(e) => setFilterProjectId(e.target.value || null)}
                className="appearance-none bg-transparent pr-4 text-[12px] text-[#8B8FA5] outline-none"
              >
                <option value="" className="bg-[#0A0D14]">
                  All projects
                </option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="bg-[#0A0D14]">
                    {p.title}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={10}
                strokeWidth={1.5}
                className="pointer-events-none absolute right-2 text-[#5C6078]"
              />
            </div>
          </div>
        )}

        {/* Past Entries */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 rounded-[14px] bg-[rgba(255,255,255,0.024)]"
              />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[20px] border border-[#FFFFFF10] bg-[#FFFFFF06] p-10 text-center backdrop-blur-[56px]">
            <BookOpen size={24} strokeWidth={1.5} className="text-[#5C6078]" />
            <p className="text-[14px] text-[#8B8FA5]">
              Start logging your work. It builds your story over time.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {grouped.map(([groupLabel, groupEntries]) => (
              <div key={groupLabel}>
                <h3 className="mb-2 text-[13px] font-medium text-[#8B8FA5] font-[family-name:var(--font-geist)]">
                  {groupLabel}
                </h3>
                <div className="flex flex-col gap-2">
                  {groupEntries.map((e) => (
                    <PastEntryRow
                      key={e.id}
                      entry={e}
                      onUpdate={handleUpdateEntry}
                      onDelete={handleDeleteEntry}
                      isImpactBuilder={!!isImpactBuilder}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
