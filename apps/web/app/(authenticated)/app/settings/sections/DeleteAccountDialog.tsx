"use client";

import { type DeletionWords, deletionSentence } from "./DangerSection";

import { Checkbox } from "@/components/ui/Checkbox";
import { ConfirmDialog } from "@/components/ui/Dialog";

interface DeleteAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  words: DeletionWords | null | "failed";
  understood: boolean;
  setUnderstood: (next: boolean) => void;
  onConfirm: () => void;
  deleting: boolean;
}

/** Says exactly what goes, counted, and asks for a box that repeats it. */
export function DeleteAccountDialog({
  open,
  onOpenChange,
  words,
  understood,
  setUnderstood,
  onConfirm,
  deleting,
}: DeleteAccountDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Delete your account?"
      description={deletionSentence(words)}
      confirmLabel={deleting ? "Deleting…" : "Delete forever"}
      destructive
      loading={deleting}
      confirmDisabled={!understood || words === null}
      onConfirm={onConfirm}
    >
      <Checkbox
        className="mt-4"
        checked={understood}
        disabled={words === null}
        onCheckedChange={(checked) => setUnderstood(checked)}
        label={
          words && words !== "failed"
            ? words.confirm
            : "I understand my account and everything in it will be deleted"
        }
      />
    </ConfirmDialog>
  );
}
