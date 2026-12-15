"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { useEffect, useRef } from "react";
import type { ComponentProps, ReactNode } from "react";

import { Button } from "./Button";

import { cn } from "@/lib/utils";

/**
 * The compound dialog is the public composition boundary for feature-owned
 * dialogs. Base UI remains an implementation detail of this module.
 */
function DialogRoot(props: ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal(props: ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogBackdrop(
  props: ComponentProps<typeof DialogPrimitive.Backdrop>,
) {
  return <DialogPrimitive.Backdrop data-slot="dialog-backdrop" {...props} />;
}

// Adapted from Origin UI's 21st.dev dialog: viewport-bounded scrolling.
function DialogPopup({
  className,
  ...props
}: ComponentProps<typeof DialogPrimitive.Popup>) {
  return (
    <DialogPrimitive.Popup
      data-slot="dialog-popup"
      className={cn(
        "max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain rounded-control p-6",
        className,
      )}
      {...props}
    />
  );
}

function DialogTitle(props: ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" {...props} />;
}

function DialogDescription(
  props: ComponentProps<typeof DialogPrimitive.Description>,
) {
  return (
    <DialogPrimitive.Description data-slot="dialog-description" {...props} />
  );
}

function DialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

export const Dialog = {
  Root: DialogRoot,
  Trigger: DialogTrigger,
  Portal: DialogPortal,
  Backdrop: DialogBackdrop,
  Popup: DialogPopup,
  Title: DialogTitle,
  Description: DialogDescription,
  Close: DialogClose,
} as const;

/**
 * The same dialog as a sheet held at the foot of a phone: it follows a finger
 * down and closes when swiped away. The parts match `Dialog`, so a feature
 * picks one by width and keeps the same inside. The popup exposes
 * `--drawer-swipe-movement-y` and `data-swiping` for its own styles.
 */
export const Drawer = {
  Root: (props: ComponentProps<typeof DrawerPrimitive.Root>) => (
    <DrawerPrimitive.Root swipeDirection="down" {...props} />
  ),
  Portal: (props: ComponentProps<typeof DrawerPrimitive.Portal>) => (
    <DrawerPrimitive.Portal data-slot="dialog-portal" {...props} />
  ),
  Backdrop: (props: ComponentProps<typeof DrawerPrimitive.Backdrop>) => (
    <DrawerPrimitive.Backdrop data-slot="dialog-backdrop" {...props} />
  ),
  // The viewport is what follows the finger, so it always wraps the popup.
  Popup: (props: ComponentProps<typeof DrawerPrimitive.Popup>) => (
    <DrawerPrimitive.Viewport data-slot="drawer-viewport">
      <DrawerPrimitive.Popup data-slot="drawer-popup" {...props} />
    </DrawerPrimitive.Viewport>
  ),
  Content: (props: ComponentProps<typeof DrawerPrimitive.Content>) => (
    <DrawerPrimitive.Content data-slot="drawer-content" {...props} />
  ),
  Title: (props: ComponentProps<typeof DrawerPrimitive.Title>) => (
    <DrawerPrimitive.Title data-slot="dialog-title" {...props} />
  ),
  Close: (props: ComponentProps<typeof DrawerPrimitive.Close>) => (
    <DrawerPrimitive.Close data-slot="dialog-close" {...props} />
  ),
} as const;

const dialogBackdropClassName =
  "fixed inset-0 z-50 bg-ink/45 transition-opacity duration-[var(--duration-settle)] ease-[var(--ease-out)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[ending-style]:duration-[var(--duration-exit)] data-[ending-style]:ease-[var(--ease-exit)] data-[instant]:transition-none";

const dialogPopupClassName =
  "ui-confirm-dialog fixed left-1/2 top-1/2 z-50 w-[calc(100vw-3rem)] max-w-lg origin-center [transform:translate(-50%,-50%)] p-6 text-ink transition-[opacity,transform] duration-[var(--duration-settle)] ease-[var(--ease-out)] data-[starting-style]:opacity-0 data-[ending-style]:opacity-0 data-[starting-style]:[transform:translate(-50%,-50%)_translateY(3px)_scale(.985)] data-[ending-style]:[transform:translate(-50%,-50%)_translateY(3px)_scale(.985)] data-[ending-style]:duration-[var(--duration-exit)] data-[ending-style]:ease-[var(--ease-exit)] data-[instant]:transition-none motion-reduce:transition-opacity";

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
  /** Keeps the confirm off until the person has done what it asks (ticked a box). */
  confirmDisabled?: boolean;
  /** What the person must do before confirming, under the description. */
  children?: ReactNode;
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
  confirmDisabled = false,
  children,
  onConfirm,
}: ConfirmDialogProps) {
  const returnFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) {
      return;
    }
    const rememberFocus = () => {
      const element = document.activeElement;
      if (
        element instanceof HTMLElement &&
        element !== document.body &&
        !element.closest('[role="dialog"]')
      ) {
        returnFocus.current = element;
      }
    };
    rememberFocus();
    document.addEventListener("focusin", rememberFocus);
    return () => document.removeEventListener("focusin", rememberFocus);
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={dialogBackdropClassName} />
        <Dialog.Popup
          finalFocus={() =>
            returnFocus.current?.isConnected ? returnFocus.current : false
          }
          className={cn(dialogPopupClassName, "focus:outline-hidden")}
        >
          <Dialog.Title className="text-body font-medium text-ink">
            {title}
          </Dialog.Title>
          {description && (
            <Dialog.Description className="mt-2 text-read text-ink-2">
              {description}
            </Dialog.Description>
          )}
          {children}
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Dialog.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  disabled={loading}
                  className="text-ink-2 hover:text-ink"
                >
                  {cancelLabel}
                </Button>
              }
            />
            <Button
              type="button"
              variant={destructive ? "destructive" : "primary"}
              size="md"
              disabled={loading || confirmDisabled}
              status={loading ? "pending" : undefined}
              onClick={onConfirm}
              className={cn(
                destructive && "bg-error/10 text-error-ink hover:bg-error/15",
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
