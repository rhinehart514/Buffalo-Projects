"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";

import { Button } from "./Button";

import { cn } from "@/lib/utils";

/**
 * The compound dialog is the public composition boundary for feature-owned
 * dialogs. Base UI remains an implementation detail of this module.
 */
export const Dialog = {
  Root: DialogPrimitive.Root,
  Trigger: DialogPrimitive.Trigger,
  Portal: DialogPrimitive.Portal,
  Backdrop: DialogPrimitive.Backdrop,
  Popup: DialogPrimitive.Popup,
  Title: DialogPrimitive.Title,
  Description: DialogPrimitive.Description,
  Close: DialogPrimitive.Close,
} as const;

const dialogBackdropClassName =
  "fixed inset-0 z-50 bg-foreground/45 transition-opacity duration-[var(--bp-motion-enter)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-[var(--bp-motion-exit)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none";

const dialogPopupClassName =
  "fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-sm origin-center [transform:translate(-50%,-50%)] rounded-dialog border border-border bg-card [background:var(--bp-surface-translucent-strong,hsl(var(--card)))] p-6 text-card-foreground shadow-lg [box-shadow:var(--bp-shadow-overlay,0_20px_56px_rgb(0_0_0_/_24%))] backdrop-blur-[var(--bp-blur-overlay,12px)] transition-[opacity,transform] duration-[var(--bp-motion-enter)] ease-[var(--bp-ease-enter)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:[transform:translate(-50%,-50%)_translateY(3px)_scale(.985)] data-[ending-style]:[transform:translate(-50%,-50%)_translateY(3px)_scale(.985)] data-[ending-style]:duration-[var(--bp-motion-exit)] data-[ending-style]:ease-[var(--bp-ease-exit)] data-[instant]:transition-none motion-reduce:transition-none [@media(prefers-reduced-transparency:reduce)]:bg-card [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none";

/** Blocking confirmation dialog with Buffalo's established visual treatment. */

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
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdropClassName} />
        <Dialog.Popup
          className={`${dialogPopupClassName} focus:outline-hidden`}
        >
          <Dialog.Title className="text-base font-semibold text-foreground">
            {title}
          </Dialog.Title>
          {description && (
            <Dialog.Description className="mt-2 text-sm text-foreground-secondary">
              {description}
            </Dialog.Description>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close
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
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
