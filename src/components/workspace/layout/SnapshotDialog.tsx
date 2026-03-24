"use client";

import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Textarea,
} from "@/components/unified";
import { Loader2 } from "@/icons";

interface SnapshotDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapshotNote: string;
  onSnapshotNoteChange: (note: string) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function SnapshotDialog({
  open,
  onOpenChange,
  snapshotNote,
  onSnapshotNoteChange,
  onSave,
  isSaving,
}: SnapshotDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-white/10 bg-[#0b0d0f]/95 backdrop-blur-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-white">
            Save snapshot & journal entry
          </DialogTitle>
          <DialogDescription className="text-sm text-neutral-400">
            Capture this moment in your project&apos;s history. Your note will
            be saved to both the version snapshot and your journal.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={snapshotNote}
          onChange={(event) => onSnapshotNoteChange(event.target.value)}
          placeholder="Example: Added evidence from customer interviews and updated revenue streams. Realized our target audience is actually small businesses, not consumers."
          rows={5}
        />
        <DialogFooter className="gap-2">
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="rounded-full px-4 text-xs uppercase tracking-[0.24em] text-neutral-400 hover:text-white hover:bg-white/10"
          >
            Cancel
          </Button>
          <Button
            onClick={onSave}
            disabled={isSaving}
            className="flex items-center gap-2 rounded-full px-4 text-xs uppercase tracking-[0.24em]"
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                <span className="whitespace-nowrap">Saving…</span>
              </>
            ) : (
              <span className="whitespace-nowrap">Save snapshot</span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
