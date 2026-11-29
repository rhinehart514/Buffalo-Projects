"use client";

import { m, useReducedMotion } from "motion/react";

import s from "../components/Settings.module.css";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { Plate } from "@/components/ui/Plate";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import fi from "@/profile/Instrument.module.css";

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  builderHandle: string;
  confirmText: string;
  setConfirmText: (next: string) => void;
  onConfirm: () => void;
  deleting: boolean;
}

export function DeleteAccountDialog({
  open,
  onOpenChange,
  builderHandle,
  confirmText,
  setConfirmText,
  onConfirm,
  deleting,
}: DeleteAccountDialogProps) {
  const reduce = useReducedMotion() ?? false;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop
          render={
            <m.div
              className="fixed inset-0 z-50 bg-background/60"
              initial={{ opacity: 0 }}
              animate={{ opacity: open ? 1 : 0 }}
              transition={
                open ? ANIMATIONS.enter.transition : ANIMATIONS.exit.transition
              }
            />
          }
        />
        <Dialog.Popup
          render={
            <m.div
              data-instrument=""
              className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-110 -translate-x-1/2 -translate-y-1/2 font-sans focus:outline-hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: open ? 1 : 0 }}
              transition={
                reduce
                  ? ANIMATIONS.exit.transition
                  : open
                    ? ANIMATIONS.enter.transition
                    : ANIMATIONS.exit.transition
              }
            />
          }
        >
          <Plate radius="lg" padding="lg">
            <Dialog.Title className={cn("text-foreground", fi["setLead"])}>
              Type your handle to delete everything
            </Dialog.Title>
            <Dialog.Description
              className={cn("mt-2 text-foreground-secondary", fi["setBody"])}
            >
              Your account and everything in it is erased for good. To confirm,
              type{" "}
              <span className={cn("text-foreground", fi["setStrong"])}>
                {builderHandle}
              </span>
              .
            </Dialog.Description>
            <Input
              type="text"
              aria-label={`Type ${builderHandle} to confirm account deletion`}
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={builderHandle || "your-handle"}
              className="mt-4 h-10"
            />
            <div className="mt-5 flex justify-end gap-2">
              <Dialog.Close
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    className={cn(
                      "text-foreground-secondary hover:text-foreground",
                      fi["setAction"],
                    )}
                  >
                    Cancel
                  </Button>
                }
              />
              <Button
                type="button"
                disabled={deleting || confirmText !== builderHandle}
                onClick={onConfirm}
                variant="surface"
                className={cn("focus-blue", s["erase"])}
              >
                {deleting ? "Deleting…" : "Delete forever"}
              </Button>
            </div>
          </Plate>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
