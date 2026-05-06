"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { m } from "framer-motion";

import { Button } from "./Button";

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
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay asChild>
          <m.div
            className="fixed inset-0 z-50 bg-background/60 backdrop-blur-[8px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 1 : 0 }}
            transition={{ duration: 0.18 }}
          />
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild>
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 1 : 0 }}
            transition={{ duration: 0.18 }}
            className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-[20px] border border-glass-border-strong bg-glass-fill-strong p-6 shadow-[0_24px_60px_rgba(0,0,0,0.4)] backdrop-blur-surface"
          >
            <DialogPrimitive.Title className="text-base font-semibold text-foreground">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-2 text-sm text-foreground-secondary">
                {description}
              </DialogPrimitive.Description>
            )}
            <div className="mt-6 flex justify-end gap-2">
              <DialogPrimitive.Close asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  disabled={loading}
                  className="text-foreground-secondary hover:text-foreground"
                >
                  {cancelLabel}
                </Button>
              </DialogPrimitive.Close>
              <Button
                type="button"
                variant={destructive ? "danger" : "primary"}
                size="md"
                disabled={loading}
                isLoading={loading}
                onClick={onConfirm}
                className={cn(
                  destructive &&
                    "bg-destructive/10 text-destructive hover:bg-destructive/15",
                )}
              >
                {confirmLabel}
              </Button>
            </div>
          </m.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
