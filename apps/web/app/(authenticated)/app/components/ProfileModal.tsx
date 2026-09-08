"use client";
import { useState } from "react";

import { Introduction } from "../profile/Introduction";

import styles from "./NewProjectModal.module.css";

import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { X } from "@/icons";

export function ProfileModal({
  open,
  onClose,
  finalFocus,
}: {
  open: boolean;
  onClose: () => void;
  finalFocus: HTMLElement | null;
}) {
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const close = () => {
    if (busy) {
      return;
    }
    if (dirty) {
      setConfirmClose(true);
    } else {
      onClose();
    }
  };
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Backdrop className={styles["backdrop"]} />
        <Dialog.Popup className={styles["popup"]} finalFocus={() => finalFocus}>
          <header className={styles["header"]}>
            <Dialog.Title>Edit profile</Dialog.Title>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Close profile"
              disabled={busy}
              onClick={close}
            >
              <X aria-hidden />
            </Button>
          </header>
          <Dialog.Description className="sr-only">
            Edit your introduction, photo, and sharing settings without leaving
            your collection.
          </Dialog.Description>
          {confirmClose && (
            <div className={styles["discard"]} role="alert">
              <p>Discard your unsaved profile changes?</p>
              <Button
                variant="secondary"
                onClick={() => setConfirmClose(false)}
              >
                Keep editing
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Discard and close
              </Button>
            </div>
          )}
          <Introduction modal onDirtyChange={setDirty} onBusyChange={setBusy} />
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
