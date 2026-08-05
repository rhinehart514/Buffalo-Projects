"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { m } from "framer-motion";

import { Button } from "./Button";

import { cn } from "@/lib/utils";

/**
 * ConfirmDialog — blocking confirm modal, built on Base UI's Dialog primitive.
 *
 * The public prop API is unchanged from the previous Radix-based version.
 * Base UI parts map as: Radix `Root`→`Dialog.Root`, `Portal`→`Dialog.Portal`,
 * `Overlay`→`Dialog.Backdrop`, `Content`→`Dialog.Popup`, `Title`→`Dialog.Title`,
 * `Description`→`Dialog.Description`, `Close`→`Dialog.Close`. Radix's `asChild`
 * (composing a framer-motion `m.div`) becomes Base UI's `render` prop, which
 * merges the primitive's props/ref onto the motion element identically, so the
 * dark hairline styling and the calm opacity motion are preserved.
 */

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
        <DialogPrimitive.Backdrop
          render={
            <m.div
              className="fixed inset-0 z-50 bg-background/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: open ? 1 : 0 }}
              transition={{ duration: 0.18 }}
            />
          }
        />
        <DialogPrimitive.Popup
          render={
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: open ? 1 : 0 }}
              transition={{ duration: 0.18 }}
              className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-dialog border border-border bg-card p-6 shadow-sm focus:outline-hidden"
            />
          }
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
            <DialogPrimitive.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  disabled={loading}
                  className="text-foreground-secondary hover:text-foreground"
                >
                  {cancelLabel}
                </Button>
              }
            />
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
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
