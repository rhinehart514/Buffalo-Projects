"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { m } from "framer-motion";

import { Button, Card, Input } from "@/components/ui-next";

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
        <DialogPrimitive.Overlay asChild>
          <m.div
            className="fixed inset-0 z-50 bg-background/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 1 : 0 }}
            transition={{ duration: 0.18 }}
          />
        </DialogPrimitive.Overlay>
        <DialogPrimitive.Content asChild>
          <m.div
            className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 focus:outline-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: open ? 1 : 0 }}
            transition={{ duration: 0.18 }}
          >
            <Card variant="panel" radius="lg" padding="lg">
              <DialogPrimitive.Title className="text-[18px] font-semibold text-foreground">
                Delete account
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-2 text-[14px] leading-relaxed text-foreground-secondary">
                This is permanent. To confirm, type your handle{" "}
                <span className="font-medium text-foreground">
                  {builderHandle}
                </span>{" "}
                below.
              </DialogPrimitive.Description>
              <Input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={builderHandle || "your-handle"}
                className="mt-4 h-10"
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
                >
                  Delete forever
                </Button>
              </div>
            </Card>
          </m.div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
