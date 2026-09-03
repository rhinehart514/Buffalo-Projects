"use client";

import { useEffect, useRef } from "react";

import { SmartProjectInput } from "@/components/SmartProjectInput";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { Surface } from "@/components/ui/Surface";
import { X } from "@/icons";

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  initialValue?: string;
  finalFocus?: HTMLElement | null;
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
  finalFocus,
}: NewProjectModalProps) {
  const wasOpenRef = useRef(open);

  useEffect(() => {
    if (wasOpenRef.current && !open) {
      finalFocus?.focus();
    }
    wasOpenRef.current = open;
  }, [finalFocus, open]);

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm motion-reduce:backdrop-blur-none" />
        <Dialog.Popup
          finalFocus={() => finalFocus ?? null}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 font-sans focus:outline-hidden"
        >
          <Surface
            variant="raised"
            radius="lg"
            padding="none"
            className="animate-in w-full"
          >
            <div className="flex items-start justify-between border-b border-border px-5 py-4">
              <div>
                <p className="eyebrow">Project</p>
                <Dialog.Title className="mt-1 text-lg font-semibold text-foreground">
                  Add work
                </Dialog.Title>
              </div>
              <Dialog.Close
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Close modal"
                  >
                    <X size={18} strokeWidth={1.8} />
                  </Button>
                }
              />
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
              <Dialog.Description className="mt-4 text-xs leading-5 text-foreground-tertiary">
                It saves privately the moment it&apos;s added — open it to
                adjust the name, links, or anything else.
              </Dialog.Description>
            </div>
          </Surface>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
