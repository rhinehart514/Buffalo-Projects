"use client";

import { useEffect, useRef, useState } from "react";

import styles from "./NewProjectModal.module.css";

import { SmartProjectInput } from "@/components/SmartProjectInput";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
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
  const [busy, setBusy] = useState(false);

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
        if (!nextOpen && !busy) {
          onClose();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles["backdrop"]} />
        <Dialog.Popup
          finalFocus={() => finalFocus ?? null}
          className={styles["popup"]}
        >
          <header className={styles["header"]}>
            <Dialog.Title>New project</Dialog.Title>
            <Dialog.Close
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Close modal"
                  disabled={busy}
                >
                  <X size={20} aria-hidden />
                </Button>
              }
            />
          </header>
          <Dialog.Description className="sr-only">
            Add a link, description, or file, then review your project before
            creating it.
          </Dialog.Description>
          <SmartProjectInput
            autoFocus
            initialValue={initialValue}
            onBusyChange={setBusy}
            onCreated={(projectId) => {
              onCreated(projectId);
              onClose();
            }}
          />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
