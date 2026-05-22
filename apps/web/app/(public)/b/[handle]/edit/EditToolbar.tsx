"use client";

import {
  AlertCircle,
  Check,
  CircleDot,
  ExternalLink,
  Loader2,
} from "lucide-react";
import Link from "next/link";

import { Button, Card, Filter } from "@/components/ui-next";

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
        <span className="flex items-center gap-1.5 text-[11px] text-success">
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
        <span className="flex items-center gap-1.5 text-[11px] text-warning">
          <CircleDot size={12} strokeWidth={1.5} />
          Unsaved
        </span>
      );
    case "error":
      return (
        <span className="flex items-center gap-1.5 text-[11px] text-destructive">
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
    <div className="sticky bottom-4 z-50 mt-10 flex justify-center md:fixed md:bottom-6 md:left-1/2 md:mt-0 md:-translate-x-1/2">
      <Card
        variant="raised"
        padding="xs"
        className="flex max-w-[calc(100vw-2rem)] flex-wrap items-center justify-center gap-3 bg-card/95 px-4 py-2.5"
      >
        {/* Save status */}
        <SaveIndicator status={saveStatus} />

        <span className="w-px h-4 bg-border" />

        {/* Edit / Preview toggle */}
        <div className="flex items-center rounded-button bg-muted p-0.5">
          <Filter
            type="button"
            onClick={() => isPreviewMode && onTogglePreview()}
            active={!isPreviewMode}
            animated={false}
            size="sm"
            tone="quiet"
            className="h-7 border-0 px-3"
          >
            Edit
          </Filter>
          <Filter
            type="button"
            onClick={() => !isPreviewMode && onTogglePreview()}
            active={isPreviewMode}
            animated={false}
            size="sm"
            tone="quiet"
            className="h-7 border-0 px-3"
          >
            Preview
          </Filter>
        </div>

        <span className="w-px h-4 bg-border" />

        {/* Actions */}
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px]"
        >
          <a href={`/b/${handle}`} target="_blank" rel="noopener noreferrer">
            <ExternalLink strokeWidth={1.5} />
            View live
          </a>
        </Button>

        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-[11px]"
        >
          <Link href="/app" onClick={onExit}>
            Exit
          </Link>
        </Button>
      </Card>
    </div>
  );
}
