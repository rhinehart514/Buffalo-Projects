"use client";

import {
  SectionCard,
  SettingsInlineAction,
  SettingsLine,
} from "../components/SettingsAtoms";

import type { deletionPreviewWords } from "@/builders/deletionPreviewContract";

export type DeletionWords = ReturnType<typeof deletionPreviewWords>;

interface DangerSectionProps {
  onDelete: () => void;
  /** What deletion removes, counted; null while counting, "failed" if it couldn't. */
  words: DeletionWords | null | "failed";
}

/** The counted sentence settings and the confirm both say. */
export function deletionSentence(words: DeletionWords | null | "failed") {
  if (words === null) {
    return "Counting what goes…";
  }
  if (words === "failed") {
    return "Erased for good, with everything in it.";
  }
  return [`Erases ${words.deleted}, for good.`, words.keys, words.left]
    .filter(Boolean)
    .join(" ");
}

export function DangerSection({ onDelete, words }: DangerSectionProps) {
  return (
    <SectionCard id="danger" title="Delete account">
      <SettingsLine name="Your account" says={deletionSentence(words)}>
        <SettingsInlineAction onClick={onDelete}>
          Delete everything
        </SettingsInlineAction>
      </SettingsLine>
    </SectionCard>
  );
}
