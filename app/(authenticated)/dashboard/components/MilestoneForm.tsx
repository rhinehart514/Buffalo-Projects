"use client";

import { useCallback, useEffect, useState } from "react";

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

  const addLink = useCallback(() => {
    const trimmed = linkInput.trim();
    if (trimmed && !evidenceLinks.includes(trimmed)) {
      setEvidenceLinks((prev) => [...prev, trimmed]);
      setLinkInput("");
    }
  }, [linkInput, evidenceLinks]);

  const removeLink = useCallback((url: string) => {
    setEvidenceLinks((prev) => prev.filter((l) => l !== url));
  }, []);

  const handleSubmit = async () => {
    if (!shipped.trim() || !learned.trim() || !next.trim()) {
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({ shipped, learned, next, evidenceLinks });
      localStorage.removeItem(DRAFT_KEY(week));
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
        <p className="text-xs text-white/25">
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
            onChange={(e) => setShipped(e.target.value)}
            placeholder="Describe what you shipped, built, or completed..."
            rows={3}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            What did you learn?
          </label>
          <textarea
            value={learned}
            onChange={(e) => setLearned(e.target.value)}
            placeholder="What surprised you? What assumption changed?"
            rows={3}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            What&apos;s next?
          </label>
          <textarea
            value={next}
            onChange={(e) => setNext(e.target.value)}
            placeholder="What's the plan for next week?"
            rows={2}
            className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20 resize-none"
          />
        </div>

        {/* Evidence links */}
        <div>
          <label className="block text-xs font-medium text-white/50 mb-1.5">
            Evidence links (optional)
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
              className="flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-white placeholder:text-white/20 focus:border-blue-500/40 focus:outline-none focus:ring-1 focus:ring-blue-500/20"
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
                  {new URL(url).hostname}
                  <button
                    onClick={() => removeLink(url)}
                    className="text-white/25 hover:text-white/60"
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
      <button
        onClick={() => void handleSubmit()}
        disabled={!isValid || submitting}
        className="w-full rounded-full bg-blue-500 px-6 py-3 text-sm font-medium text-white hover:brightness-110 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
      >
        {submitting ? "Submitting..." : "Submit Week " + week + " Milestone"}
      </button>
    </div>
  );
}
