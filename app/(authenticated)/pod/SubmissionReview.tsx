/* eslint-disable @typescript-eslint/no-misused-promises */
"use client";

import { useState } from "react";

import type { Submission, Stage } from "@/types/accelerator";
import { STAGE_META } from "@/types/accelerator";

interface SubmissionReviewProps {
  submission: Submission;
  builderName: string;
  onApprove: (builderId: string, stage: Stage) => Promise<void>;
  onReject: (submissionId: string) => Promise<void>;
}

export default function SubmissionReview({
  submission,
  builderName,
  onApprove,
  onReject,
}: SubmissionReviewProps) {
  const [loading, setLoading] = useState(false);
  const stageMeta = STAGE_META[submission.stage];
  const createdAt = new Date(submission.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const handleApprove = async () => {
    setLoading(true);
    try {
      await onApprove(submission.builderId, submission.stage);
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async () => {
    setLoading(true);
    try {
      await onReject(submission.id);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-white/5 bg-white/[0.02] p-4">
      {/* Header */}
      <div className="mb-3 flex items-start justify-between">
        <div>
          <span className="text-sm font-medium text-white">
            {submission.title}
          </span>
          <div className="mt-1 flex items-center gap-2 font-mono text-[10px] text-white/40">
            <span>{builderName}</span>
            <span>·</span>
            <span>{stageMeta?.label ?? submission.stage}</span>
            <span>·</span>
            <span>{createdAt}</span>
          </div>
        </div>
        <span className="font-mono text-[10px] uppercase tracking-wider text-white/30">
          {submission.type}
        </span>
      </div>

      {/* Content */}
      <p className="mb-3 text-sm leading-relaxed text-white/60">
        {submission.content}
      </p>

      {submission.url && (
        <a
          href={submission.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mb-3 inline-block font-mono text-xs text-[#3B82F6] hover:underline"
        >
          {submission.url}
        </a>
      )}

      {/* Actions */}
      <div className="flex gap-2 pt-2">
        <button
          onClick={handleApprove}
          disabled={loading}
          className="rounded bg-[#3B82F6] px-3 py-1.5 font-mono text-xs font-medium text-white transition-opacity hover:opacity-80 disabled:opacity-40"
        >
          {loading ? "..." : "approve stage"}
        </button>
        <button
          onClick={handleReject}
          disabled={loading}
          className="rounded border border-white/10 px-3 py-1.5 font-mono text-xs text-white/50 transition-colors hover:border-white/20 hover:text-white/70 disabled:opacity-40"
        >
          {loading ? "..." : "request changes"}
        </button>
      </div>
    </div>
  );
}
