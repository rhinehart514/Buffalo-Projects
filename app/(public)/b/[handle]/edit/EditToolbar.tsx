"use client";

import {
  AlertCircle,
  Check,
  CircleDot,
  ExternalLink,
  Loader2,
} from "lucide-react";
import Link from "next/link";

type SaveStatus = "saved" | "saving" | "unsaved" | "error";

interface EditToolbarProps {
  saveStatus: SaveStatus;
  isPreviewMode: boolean;
  onTogglePreview: () => void;
  onExit: () => void;
  handle: string;
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  switch (status) {
    case "saved":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-green-500">
          <Check size={12} strokeWidth={1.5} />
          Saved
        </span>
      );
    case "saving":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-foreground-secondary">
          <Loader2 size={12} strokeWidth={1.5} className="animate-spin" />
          Saving...
        </span>
      );
    case "unsaved":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-yellow-500">
          <CircleDot size={12} strokeWidth={1.5} />
          Unsaved
        </span>
      );
    case "error":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-red-500">
          <AlertCircle size={12} strokeWidth={1.5} />
          Error
        </span>
      );
  }
}

export function EditToolbar({
  saveStatus,
  isPreviewMode,
  onTogglePreview,
  onExit,
  handle,
}: EditToolbarProps) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50">
      <div className="flex items-center gap-3 rounded-2xl border border-glass-border bg-glass-fill/95 backdrop-blur-sm px-4 py-2.5 shadow-lg">
        {/* Save status */}
        <SaveIndicator status={saveStatus} />

        <span className="w-px h-4 bg-glass-border" />

        {/* Edit / Preview toggle */}
        <div className="flex items-center rounded-full bg-glass-fill-elevated p-0.5">
          <button
            onClick={() => isPreviewMode && onTogglePreview()}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              !isPreviewMode
                ? "bg-glass-fill text-foreground shadow-sm"
                : "text-foreground-secondary hover:text-foreground"
            }`}
          >
            Edit
          </button>
          <button
            onClick={() => !isPreviewMode && onTogglePreview()}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              isPreviewMode
                ? "bg-glass-fill text-foreground shadow-sm"
                : "text-foreground-secondary hover:text-foreground"
            }`}
          >
            Preview
          </button>
        </div>

        <span className="w-px h-4 bg-glass-border" />

        {/* Actions */}
        <a
          href={`/b/${handle}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-[11px] text-foreground-secondary hover:text-foreground transition-colors"
        >
          <ExternalLink size={12} strokeWidth={1.5} />
          View live
        </a>

        <Link
          href="/app"
          onClick={onExit}
          className="text-[11px] text-foreground-secondary hover:text-foreground transition-colors no-underline"
        >
          Exit
        </Link>
      </div>
    </div>
  );
}
