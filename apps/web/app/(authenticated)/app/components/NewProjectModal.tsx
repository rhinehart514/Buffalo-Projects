"use client";

import { X } from "lucide-react";

import { SmartProjectInput } from "@/components/SmartProjectInput";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  /** Kept for caller compatibility — the smart box handles photos natively. */
  initialMode?: "url" | "photo";
  initialValue?: string;
}

/**
 * One smart box, instant create. Paste a link, describe the work, or drop a
 * file/screenshot — the project exists immediately (private) and the toast
 * links to it for adjustments. The old two-tab, six-field form is gone; the
 * extraction engine (same as /join) does the typing.
 */
export function NewProjectModal({
  open,
  onClose,
  onCreated,
  initialValue,
}: NewProjectModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <Surface
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-project-title"
        variant="raised"
        radius="lg"
        padding="none"
        className="animate-in w-full max-w-[520px]"
      >
        <div className="flex items-start justify-between border-b border-border px-5 py-4">
          <div>
            <p className="eyebrow">Project</p>
            <h2
              id="new-project-title"
              className="mt-1 text-[17px] font-semibold text-foreground"
            >
              Add work
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} strokeWidth={1.8} />
          </Button>
        </div>

        <div className="px-5 py-5">
          <SmartProjectInput
            autoFocus
            initialValue={initialValue}
            onCreated={() => {
              onCreated();
              onClose();
            }}
          />
          <p className="mt-4 text-[11.5px] leading-4 text-foreground-tertiary">
            It saves privately the moment it&apos;s added — open it to adjust
            the name, links, or anything else.
          </p>
        </div>
      </Surface>
    </div>
  );
}
