"use client";

import {
  IconCheck,
  IconExternalLink,
  IconLoader2,
  IconAlertCircle,
  IconCircleDot,
} from "@tabler/icons-react";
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
          <IconCheck size={12} />
          Saved
        </span>
      );
    case "saving":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-foreground-secondary">
          <IconLoader2 size={12} className="animate-spin" />
          Saving...
        </span>
      );
    case "unsaved":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-yellow-500">
          <IconCircleDot size={12} />
          Unsaved
        </span>
      );
    case "error":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-red-500">
          <IconAlertCircle size={12} />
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
          <IconExternalLink size={12} />
          View live
        </a>

        <Link
          href="/dashboard"
          onClick={onExit}
          className="text-[11px] text-foreground-secondary hover:text-foreground transition-colors no-underline"
        >
          Exit
        </Link>
      </div>
    </div>
  );
}
