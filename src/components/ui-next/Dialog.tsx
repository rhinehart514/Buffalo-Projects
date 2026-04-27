"use client";

import { AnimatePresence, m } from "framer-motion";
import { useEffect } from "react";

import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
}

/**
 * Lightweight glass dialog used for destructive confirms in Admin.
 * Spec: scrim is rgba(10,13,20,0.6) + 8px blur; centered glass-strong card.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onOpenChange]);

  return (
    <AnimatePresence>
      {open && (
        <m.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => onOpenChange(false)}
            className="absolute inset-0 cursor-default backdrop-blur-[8px]"
            style={{ background: "rgba(10,13,20,0.6)" }}
          />
          <m.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-dialog-title"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="relative w-full max-w-sm rounded-[20px] border border-glass-border-strong bg-glass-fill-strong p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-surface"
          >
            <h2
              id="confirm-dialog-title"
              className="text-base font-semibold text-foreground"
            >
              {title}
            </h2>
            {description && (
              <p className="mt-2 text-sm text-foreground-secondary">
                {description}
              </p>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                disabled={loading}
                className="h-9 rounded-md px-4 text-sm font-medium text-foreground-secondary transition-colors hover:text-foreground disabled:opacity-50"
              >
                {cancelLabel}
              </button>
              <button
                type="button"
                onClick={onConfirm}
                disabled={loading}
                className={cn(
                  "h-9 rounded-md px-4 text-sm font-medium transition-colors disabled:opacity-50",
                  destructive
                    ? "bg-destructive/10 text-destructive hover:bg-destructive/15"
                    : "bg-white text-black hover:bg-white/90",
                )}
              >
                {loading ? "Working..." : confirmLabel}
              </button>
            </div>
          </m.div>
        </m.div>
      )}
    </AnimatePresence>
  );
}
