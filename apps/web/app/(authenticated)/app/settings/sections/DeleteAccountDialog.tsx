"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";

import { Button, Input } from "@/components/ui-next";

export interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  builderHandle: string;
  confirmText: string;
  setConfirmText: (next: string) => void;
  onConfirm: () => void;
}

export function DeleteAccountDialog({
  open,
  onOpenChange,
  builderHandle,
  confirmText,
  setConfirmText,
  onConfirm,
}: DeleteAccountDialogProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-background/70" />
        <DialogPrimitive.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-overlay border border-glass-border-strong bg-glass-fill-strong p-6 shadow-2xl">
          <DialogPrimitive.Title className="text-[18px] font-semibold text-destructive">
            Delete account
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-2 text-[14px] text-foreground-secondary">
            This is permanent. To confirm, type your handle{" "}
            <span className="text-foreground">{builderHandle}</span> below.
          </DialogPrimitive.Description>
          <Input
            type="text"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder={builderHandle || "your-handle"}
            className="mt-4 h-10 rounded-input focus:border-destructive/40"
          />
          <div className="mt-5 flex justify-end gap-2">
            <DialogPrimitive.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="md"
                className="text-foreground-secondary hover:text-foreground"
              >
                Cancel
              </Button>
            </DialogPrimitive.Close>
            <Button
              type="button"
              disabled={confirmText !== builderHandle}
              onClick={onConfirm}
              variant="danger"
              size="md"
              className="border border-destructive/30 bg-destructive/15 text-destructive hover:bg-destructive/25"
            >
              Delete forever
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
