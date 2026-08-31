"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";

import { SmartProjectInput } from "@/components/SmartProjectInput";
import { Button } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";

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
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose();
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/80" />
        <DialogPrimitive.Popup
          finalFocus={() => finalFocus ?? null}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 focus:outline-hidden"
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
                <DialogPrimitive.Title className="mt-1 text-[17px] font-semibold text-foreground">
                  Add work
                </DialogPrimitive.Title>
              </div>
              <DialogPrimitive.Close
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
              <DialogPrimitive.Description className="mt-4 text-[11.5px] leading-4 text-foreground-tertiary">
                It saves privately the moment it&apos;s added — open it to
                adjust the name, links, or anything else.
              </DialogPrimitive.Description>
            </div>
          </Surface>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
