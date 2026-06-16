/**
 * DropField — the universal input.
 *
 * One field that accepts a pasted link/description, a dragged-in file, and a
 * file picker, with an honest client-side source marker beneath it. It folds
 * the three separate input methods of the old join flow (textarea + dropzone +
 * picker) into a single move.
 *
 * File drop/pick is opt-in: pass `onFiles` to enable drag-drop + the picker
 * affordance. Omit it and DropField is a pure paste-and-submit field (e.g. a
 * future "log work" box on the hub). Reuses `fieldBase` chrome from Input so
 * the focus ring, tokens, and calm motion are identical across every field.
 */

"use client";

import { useRef, useState, type DragEvent } from "react";

import { CatchButton } from "./CatchButton";

import { FileText, Folder, Upload } from "@/icons";
import { detectSource } from "@/lib/sourceDetection";
import { cn } from "@/lib/utils";

export interface DropFieldProps {
  value: string;
  onValueChange: (next: string) => void;
  /** Parse/add the current text. Fired by the button and by Enter. */
  onSubmit: () => void;
  /** Enables drag-drop + the file/folder picker. Omit for a pure text field. */
  onFiles?: (files: File[]) => void;
  /** Allow picking a whole folder (web only). Requires `onFiles`. */
  allowFolders?: boolean;
  placeholder?: string;
  /** Button label. Default "Add". */
  submitLabel?: string;
  /**
   * Bump by 1 on each REAL add to play the canonical catch confirm beat
   * (arrow → check + one blue ring). Stays at its initial value to keep the
   * send at rest. Leave unset for a pure submit with no beat.
   */
  caughtKey?: number;
  isLoading?: boolean;
  disabled?: boolean;
  error?: string;
  autoFocus?: boolean;
  rows?: number;
  /** Show the honest "<source> detected" marker under the field. Default true. */
  showSourceMarker?: boolean;
  /** Accessible name for the textarea (visually carried by surrounding copy). */
  ariaLabel?: string;
  className?: string;
  containerClassName?: string;
}

export function DropField({
  value,
  onValueChange,
  onSubmit,
  onFiles,
  allowFolders = false,
  placeholder = "Paste a repo, a link, a doc — or describe one thing you shipped…",
  submitLabel = "Add",
  caughtKey = 0,
  isLoading = false,
  disabled = false,
  error,
  autoFocus = false,
  rows = 3,
  showSourceMarker = true,
  ariaLabel = "What you shipped",
  className,
  containerClassName,
}: DropFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const trimmed = value.trim();
  const canSubmit = Boolean(trimmed) && !isLoading && !disabled;
  const source = trimmed ? detectSource(value) : null;
  const dropEnabled = Boolean(onFiles) && !disabled;

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (!onFiles) {
      return;
    }
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.length > 0) {
      onFiles(files);
    }
  };

  return (
    <div className={cn("w-full", containerClassName)}>
      <div
        onDragOver={
          dropEnabled
            ? (e) => {
                e.preventDefault();
                setDragging(true);
              }
            : undefined
        }
        onDragLeave={
          dropEnabled
            ? (e) => {
                e.preventDefault();
                setDragging(false);
              }
            : undefined
        }
        onDrop={dropEnabled ? handleDrop : undefined}
        className={cn(
          // Field chrome, mirrored from Input's fieldBase so focus + tokens
          // stay identical. Focus-within (not focus-visible) lifts the whole
          // wrapper since the real focus target is the inner textarea.
          "relative w-full rounded-input bg-background",
          "border border-border transition-[background-color,border-color,box-shadow] duration-150",
          "hover:border-border-hover",
          // The one focus-ring law: field focus routes through `--ring`.
          "focus-within:border-success focus-ring-within",
          dragging && "border-success ring-2 ring-ring/35",
          error &&
            "border-destructive/55 focus-within:border-destructive focus-within:ring-destructive/35",
          disabled && "opacity-60",
          className,
        )}
      >
        <textarea
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter submits; Shift+Enter keeps a newline.
            if (e.key === "Enter" && !e.shiftKey && canSubmit) {
              e.preventDefault();
              onSubmit();
            }
          }}
          placeholder={placeholder}
          rows={rows}
          disabled={disabled}
          autoFocus={autoFocus}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          className={cn(
            "w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[0.9375rem] text-foreground",
            "placeholder:text-foreground-secondary/55",
            "outline-hidden",
          )}
        />

        {/* Action row: source marker on the left, inputs + submit on the right */}
        <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-1">
          <p
            className="min-h-4 min-w-0 flex-1 truncate text-[11.5px] leading-4 text-foreground-tertiary"
            aria-live="polite"
          >
            {showSourceMarker && source && (
              <>
                <span
                  className={cn(
                    "font-medium",
                    source.variant === "success"
                      ? "text-success"
                      : "text-foreground-secondary",
                  )}
                >
                  {source.label} detected
                </span>
                {" — "}
                {source.helper}
              </>
            )}
          </p>

          <div className="flex shrink-0 items-center gap-1.5">
            {dropEnabled && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex size-8 items-center justify-center rounded-control text-foreground-tertiary transition-colors hover:bg-muted/40 hover:text-foreground focus-blue"
                  aria-label="Upload files"
                >
                  <FileText className="size-4" strokeWidth={1.6} />
                </button>
                {allowFolders && (
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className="flex size-8 items-center justify-center rounded-control text-foreground-tertiary transition-colors hover:bg-muted/40 hover:text-foreground focus-blue"
                    aria-label="Upload folder"
                  >
                    <Folder className="size-4" strokeWidth={1.6} />
                  </button>
                )}
              </>
            )}
            <CatchButton
              enabled={canSubmit}
              caughtKey={caughtKey}
              onClick={onSubmit}
              label={submitLabel}
              isLoading={isLoading}
              ariaLabel={submitLabel}
            />
          </div>
        </div>

        {/* Drag overlay — only while a file is over the field */}
        {dragging && dropEnabled && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 rounded-input bg-background/90">
            <Upload className="size-5 text-success" strokeWidth={1.6} />
            <p className="text-[13px] font-medium text-foreground">
              Drop to add to your record
            </p>
          </div>
        )}

        {/* Hidden inputs for the picker affordances */}
        {dropEnabled && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.json,text/*,application/pdf,image/*"
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onFiles?.(Array.from(e.target.files));
                }
                e.target.value = "";
              }}
            />
            {allowFolders && (
              <input
                ref={folderInputRef}
                type="file"
                multiple
                // @ts-expect-error — non-standard but supported by Chromium/WebKit.
                webkitdirectory=""
                className="hidden"
                aria-hidden="true"
                tabIndex={-1}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    onFiles?.(Array.from(e.target.files));
                  }
                  e.target.value = "";
                }}
              />
            )}
          </>
        )}
      </div>

      {error && (
        <p className="mt-1.5 text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

DropField.displayName = "DropField";
