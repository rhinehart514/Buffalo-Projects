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
  onCreated: (projectId: string | null) => void;
  initialValue?: string;
  finalFocus?: HTMLElement | null;
}

/** Creates a private Project and returns it to the owning surface for continuation. */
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
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto -translate-x-1/2 -translate-y-1/2 font-sans focus:outline-hidden"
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
                onCreated={(projectId) => {
                  onCreated(projectId);
                  onClose();
                }}
              />
              <Dialog.Description className="mt-4 text-xs leading-5 text-foreground-tertiary">
                Your Project starts private. You’ll go straight into it to keep
                working.
              </Dialog.Description>
            </div>
          </Surface>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
