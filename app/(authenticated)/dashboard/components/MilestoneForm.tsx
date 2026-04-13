"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import type { Track, Week } from "@/types/accelerator";
import { WEEK_PROMPTS } from "@/types/accelerator";

interface MilestoneFormProps {
  week: Week;
  track: Track;
  onSubmit: (data: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  }) => Promise<void>;
  /** When provided, the form pre-fills with these values and shows "Update" instead of "Submit". */
  initialValues?: {
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks: string[];
  };
  /** Label override for the submit button (e.g. "Update milestone"). */
  submitLabel?: string;
  /** Called when the user cancels an edit. */
  onCancelEdit?: () => void;
}

const MAX_FIELD_LENGTH = 5000;
const DRAFT_KEY = (week: Week) => `buffalo-milestone-draft-w${week}`;

export function MilestoneForm({
  week,
  track,
  onSubmit,
  initialValues,
  submitLabel,
  onCancelEdit,
}: MilestoneFormProps) {
  const weekPrompts = WEEK_PROMPTS[week];
  const prompt =
    track in weekPrompts
      ? weekPrompts[track as keyof typeof weekPrompts]
      : weekPrompts.builder;
  const [shipped, setShipped] = useState(initialValues?.shipped ?? "");
  const [learned, setLearned] = useState(initialValues?.learned ?? "");
  const [next, setNext] = useState(initialValues?.next ?? "");
  const [linkInput, setLinkInput] = useState("");
  const [evidenceLinks, setEvidenceLinks] = useState<string[]>(
    initialValues?.evidenceLinks ?? [],
  );
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const isEditMode = !!initialValues;
  const formRef = useRef<HTMLDivElement>(null);

  // Cmd+Enter / Ctrl+Enter to submit
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        // Only handle if focus is within the form
        if (formRef.current?.contains(document.activeElement)) {
          e.preventDefault();
          void handleSubmit();
        }
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  });

  // Load draft from localStorage (only when NOT editing an existing milestone)
  useEffect(() => {
    if (isEditMode) {
      return;
    }
    try {
      const raw = localStorage.getItem(DRAFT_KEY(week));
      if (raw) {
        const draft = JSON.parse(raw) as {
          shipped?: string;
          learned?: string;
          next?: string;
          evidenceLinks?: string[];
        };
        if (draft.shipped) {
          setShipped(draft.shipped);
        }
        if (draft.learned) {
          setLearned(draft.learned);
        }
        if (draft.next) {
          setNext(draft.next);
        }
        if (draft.evidenceLinks) {
          setEvidenceLinks(draft.evidenceLinks);
        }
      }
    } catch (_err) {
      // ignore parse errors
    }
  }, [week, isEditMode]);

  // Auto-save draft (only when NOT editing)
  useEffect(() => {
    if (isEditMode) {
      return;
    }
    const timer = setTimeout(() => {
      localStorage.setItem(
        DRAFT_KEY(week),
        JSON.stringify({ shipped, learned, next, evidenceLinks }),
      );
    }, 1000);
    return () => clearTimeout(timer);
  }, [shipped, learned, next, evidenceLinks, week, isEditMode]);

  const MAX_EVIDENCE_LINKS = 10;

  const addLink = useCallback(() => {
    const trimmed = linkInput.trim();
    if (!trimmed || evidenceLinks.includes(trimmed)) {
      return;
    }
    if (evidenceLinks.length >= MAX_EVIDENCE_LINKS) {
      toast.error(`Maximum ${MAX_EVIDENCE_LINKS} evidence links allowed.`);
      return;
    }
    try {
      const url = new URL(trimmed);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        toast.error("Only http and https links are supported.");
        return;
      }
      setEvidenceLinks((prev) => [...prev, url.href]);
      setLinkInput("");
    } catch {
      toast.error("Please enter a valid URL (e.g. https://example.com)");
    }
  }, [linkInput, evidenceLinks]);

  const removeLink = useCallback((url: string) => {
    setEvidenceLinks((prev) => prev.filter((l) => l !== url));
  }, []);

  const handleSubmit = async () => {
    if (!shipped.trim() || !learned.trim() || !next.trim()) {
      return;
    }
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setSubmitting(true);
    setConfirming(false);
    try {
      await onSubmit({
        shipped: shipped.trim(),
        learned: learned.trim(),
        next: next.trim(),
        evidenceLinks,
      });
      // Clear draft AFTER successful submit (not before)
      if (!isEditMode) {
        try {
          localStorage.removeItem(DRAFT_KEY(week));
        } catch (_err) {
          /* ok */
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isValid = shipped.trim() && learned.trim() && next.trim();

  const defaultLabel = isEditMode
    ? `Update Week ${week} Milestone`
    : `Submit Week ${week} Milestone`;

  return (
    <div
      ref={formRef}
      id="milestone-form"
      className="rounded-xl border border-border bg-card p-6 space-y-5"
    >
      {/* Prompt */}
      <div className="space-y-1">
        <p className="text-xs font-mono text-primary/70 uppercase tracking-wider">
          Week {week} — {prompt.title}
        </p>
        <p className="text-sm text-muted-foreground">{prompt.prompt}</p>
        <p className="text-xs text-muted-foreground">
          Deliverable: {prompt.deliverable}
        </p>
      </div>

      {/* Fields */}
      <div className="space-y-4">
        <div>
          <label
            htmlFor={`milestone-shipped-w${week}`}
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            What did you ship this week?
          </label>
          <textarea
            id={`milestone-shipped-w${week}`}
            value={shipped}
            onChange={(e) =>
              setShipped(e.target.value.slice(0, MAX_FIELD_LENGTH))
            }
            placeholder="Describe what you shipped, built, or completed..."
            rows={3}
            maxLength={MAX_FIELD_LENGTH}
            aria-required
            aria-invalid={!shipped.trim() && confirming}
            className={`w-full rounded-lg border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none ${!shipped.trim() && confirming ? "border-destructive/40" : "border-border"}`}
          />
          <div className="flex items-center justify-between mt-0.5">
            {!shipped.trim() && confirming ? (
              <p className="text-[10px] text-destructive/70">Required</p>
            ) : (
              <span />
            )}
            <p className="text-[10px] text-foreground/30">
              {shipped.length} / {MAX_FIELD_LENGTH}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor={`milestone-learned-w${week}`}
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            What did you learn?
          </label>
          <textarea
            id={`milestone-learned-w${week}`}
            value={learned}
            onChange={(e) =>
              setLearned(e.target.value.slice(0, MAX_FIELD_LENGTH))
            }
            placeholder="What surprised you? What assumption changed?"
            rows={3}
            maxLength={MAX_FIELD_LENGTH}
            aria-required
            aria-invalid={!learned.trim() && confirming}
            className={`w-full rounded-lg border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none ${!learned.trim() && confirming ? "border-destructive/40" : "border-border"}`}
          />
          <div className="flex items-center justify-between mt-0.5">
            {!learned.trim() && confirming ? (
              <p className="text-[10px] text-destructive/70">Required</p>
            ) : (
              <span />
            )}
            <p className="text-[10px] text-foreground/30">
              {learned.length} / {MAX_FIELD_LENGTH}
            </p>
          </div>
        </div>

        <div>
          <label
            htmlFor={`milestone-next-w${week}`}
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            What&apos;s next?
          </label>
          <textarea
            id={`milestone-next-w${week}`}
            value={next}
            onChange={(e) => setNext(e.target.value.slice(0, MAX_FIELD_LENGTH))}
            placeholder="What's the plan for next week?"
            rows={2}
            maxLength={MAX_FIELD_LENGTH}
            aria-required
            aria-invalid={!next.trim() && confirming}
            className={`w-full rounded-lg border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20 resize-none ${!next.trim() && confirming ? "border-destructive/40" : "border-border"}`}
          />
          <div className="flex items-center justify-between mt-0.5">
            {!next.trim() && confirming ? (
              <p className="text-[10px] text-destructive/70">Required</p>
            ) : (
              <span />
            )}
            <p className="text-[10px] text-foreground/30">
              {next.length} / {MAX_FIELD_LENGTH}
            </p>
          </div>
        </div>

        {/* Evidence links */}
        <div>
          <label
            htmlFor={`milestone-evidence-w${week}`}
            className="block text-xs font-medium text-muted-foreground mb-1.5"
          >
            Evidence links (optional, max {MAX_EVIDENCE_LINKS})
          </label>
          <div className="flex gap-2">
            <input
              id={`milestone-evidence-w${week}`}
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.preventDefault(), addLink())
              }
              placeholder="https://..."
              className="flex-1 rounded-lg border border-border bg-input px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground/50 focus:border-ring/40 focus:outline-none focus:ring-1 focus:ring-ring/20"
            />
            <button
              type="button"
              onClick={addLink}
              className="rounded-lg border border-border bg-input px-3 py-2 text-xs text-muted-foreground hover:text-muted-foreground hover:border-border-hover transition-colors"
            >
              Add
            </button>
          </div>
          {evidenceLinks.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {evidenceLinks.map((url) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1.5 rounded-full bg-secondary border border-border px-2.5 py-1 text-xs text-muted-foreground"
                >
                  {(() => {
                    try {
                      return new URL(url).hostname;
                    } catch (_err) {
                      return url;
                    }
                  })()}
                  <button
                    onClick={() => removeLink(url)}
                    className="text-muted-foreground hover:text-muted-foreground"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Submit */}
      <div className="space-y-2">
        {confirming && !isEditMode && (
          <p className="text-xs text-warning/70 text-center">
            This will advance you to{" "}
            {week < 5 ? `Week ${week + 1}` : "program completion"}. Click again
            to confirm.
          </p>
        )}
        {confirming && isEditMode && (
          <p className="text-xs text-warning/70 text-center">
            Click again to confirm your changes.
          </p>
        )}
        <div className="flex gap-2">
          {confirming && (
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 rounded-full border border-border bg-card px-6 py-3 text-sm text-muted-foreground hover:text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          )}
          {!confirming && onCancelEdit && (
            <button
              onClick={onCancelEdit}
              className="flex-1 rounded-full border border-border bg-card px-6 py-3 text-sm text-muted-foreground hover:text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            onClick={() => void handleSubmit()}
            disabled={!isValid || submitting}
            className={`flex-1 rounded-full px-6 py-3 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
              confirming ? "bg-warning" : "bg-primary"
            }`}
          >
            {submitting
              ? isEditMode
                ? "Updating..."
                : "Submitting..."
              : confirming
                ? isEditMode
                  ? "Confirm & Update"
                  : "Confirm & Submit"
                : (submitLabel ?? defaultLabel)}
          </button>
        </div>
        {!confirming && !submitting && isValid && (
          <p className="text-[10px] text-foreground/25 text-center">
            Press{" "}
            {typeof navigator !== "undefined" &&
            /Mac/i.test(navigator.userAgent)
              ? "Cmd"
              : "Ctrl"}
            +Enter to submit
          </p>
        )}
      </div>
    </div>
  );
}
