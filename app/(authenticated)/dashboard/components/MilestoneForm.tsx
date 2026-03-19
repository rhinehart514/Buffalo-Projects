"use client";

import { useCallback, useEffect, useState } from "react";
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
}

const DRAFT_KEY = (week: Week) => `buffalo-milestone-draft-w${week}`;

export function MilestoneForm({ week, track, onSubmit }: MilestoneFormProps) {
  const prompt = WEEK_PROMPTS[week][track];
  const [shipped, setShipped] = useState("");
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");
  const [linkInput, setLinkInput] = useState("");
  const [evidenceLinks, setEvidenceLinks] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Load draft from localStorage
  useEffect(() => {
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
    } catch {
      // ignore parse errors
    }
  }, [week]);

  // Auto-save draft
  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem(
        DRAFT_KEY(week),
        JSON.stringify({ shipped, learned, next, evidenceLinks }),
      );
    }, 1000);
    return () => clearTimeout(timer);
  }, [shipped, learned, next, evidenceLinks, week]);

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
      await onSubmit({ shipped, learned, next, evidenceLinks });
      // Clear draft AFTER successful submit (not before)
      try {
        localStorage.removeItem(DRAFT_KEY(week));
      } catch {
        /* ok */
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isValid = shipped.trim() && learned.trim() && next.trim();

  return (
    <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 space-y-5">
      {/* Prompt */}
      <div className="space-y-1">
        <p className="text-xs font-mono text-blue-400/70 uppercase tracking-wider">
          Week {week} — {prompt.title}
        </p>
        <p className="text-sm text-white/40">{prompt.prompt}</p>
        <p className="text-xs text-white/40">
          Deliverable: {prompt.deliverable}
        </p>
      </div>

      {/* Fields */}
      <div className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            What did you ship this week?
          </label>
          <textarea
            value={shipped}
            onChange={(e) => setShipped(e.target.value.slice(0, 5000))}
            placeholder="Describe what you shipped, built, or completed..."
            rows={3}
            maxLength={5000}
            aria-required
            aria-invalid={!shipped.trim() && confirming}
            className={`w-full rounded-lg border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none ${!shipped.trim() && confirming ? "border-red-500/40" : "border-white/[0.08]"}`}
          />
          {!shipped.trim() && confirming && (
            <p className="text-[10px] text-red-400/70 mt-0.5">Required</p>
          )}
          {shipped.length > 4500 && (
            <p className="text-[10px] text-amber-400/60 mt-0.5">
              {shipped.length}/5000
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            What did you learn?
          </label>
          <textarea
            value={learned}
            onChange={(e) => setLearned(e.target.value.slice(0, 5000))}
            placeholder="What surprised you? What assumption changed?"
            rows={3}
            maxLength={5000}
            aria-required
            aria-invalid={!learned.trim() && confirming}
            className={`w-full rounded-lg border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none ${!learned.trim() && confirming ? "border-red-500/40" : "border-white/[0.08]"}`}
          />
          {!learned.trim() && confirming && (
            <p className="text-[10px] text-red-400/70 mt-0.5">Required</p>
          )}
          {learned.length > 4500 && (
            <p className="text-[10px] text-amber-400/60 mt-0.5">
              {learned.length}/5000
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            What&apos;s next?
          </label>
          <textarea
            value={next}
            onChange={(e) => setNext(e.target.value.slice(0, 5000))}
            placeholder="What's the plan for next week?"
            rows={2}
            maxLength={5000}
            aria-required
            aria-invalid={!next.trim() && confirming}
            className={`w-full rounded-lg border bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none ${!next.trim() && confirming ? "border-red-500/40" : "border-white/[0.08]"}`}
          />
          {!next.trim() && confirming && (
            <p className="text-[10px] text-red-400/70 mt-0.5">Required</p>
          )}
        </div>

        {/* Evidence links */}
        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            Evidence links (optional, max {MAX_EVIDENCE_LINKS})
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.preventDefault(), addLink())
              }
              placeholder="https://..."
              className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
            />
            <button
              type="button"
              onClick={addLink}
              className="rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs text-white/40 hover:text-white/60 hover:border-white/15 transition-colors"
            >
              Add
            </button>
          </div>
          {evidenceLinks.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {evidenceLinks.map((url) => (
                <span
                  key={url}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] px-2.5 py-1 text-xs text-white/50"
                >
                  {(() => {
                    try {
                      return new URL(url).hostname;
                    } catch {
                      return url;
                    }
                  })()}
                  <button
                    onClick={() => removeLink(url)}
                    className="text-white/40 hover:text-white/60"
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
        {confirming && (
          <p className="text-xs text-amber-400/70 text-center">
            This will advance you to{" "}
            {week < 5 ? `Week ${week + 1}` : "program completion"}. Click again
            to confirm.
          </p>
        )}
        <div className="flex gap-2">
          {confirming && (
            <button
              onClick={() => setConfirming(false)}
              className="flex-1 rounded-full border border-white/[0.08] bg-white/[0.02] px-6 py-3 text-sm text-white/40 hover:text-white/60 transition-colors"
            >
              Cancel
            </button>
          )}
          <button
            onClick={() => void handleSubmit()}
            disabled={!isValid || submitting}
            className={`flex-1 rounded-full px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed ${
              confirming ? "bg-amber-500" : "bg-blue-500"
            }`}
          >
            {submitting
              ? "Submitting..."
              : confirming
                ? "Confirm & Submit"
                : `Submit Week ${week} Milestone`}
          </button>
        </div>
      </div>
    </div>
  );
}
