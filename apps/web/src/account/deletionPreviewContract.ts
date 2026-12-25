import { accountKeptSchema } from "@buffalo/schema";
import type { z } from "zod";

import { counted, listOf } from "@/lib/counted";

/** What deleting an account removes, counted; read by settings before the delete. */
export const accountDeletionPreviewSchema = accountKeptSchema.omit({
  agentCalls: true,
  finishedHandoffs: true,
  applications: true,
  nights: true,
});
export type AccountDeletionPreview = z.infer<
  typeof accountDeletionPreviewSchema
>;

type DeletedLine = Exclude<
  keyof AccountDeletionPreview,
  "projectsLeft" | "teamsLeft" | "agentKeys"
>;

/** What each count is called, in the order it is said; a new one must be named. */
const DELETED: Readonly<
  Record<DeletedLine, readonly [one: string, many?: string]>
> = {
  projectsDeleted: ["project"],
  photos: ["photo"],
  savedItems: ["saved item"],
  savedSearches: ["saved search", "saved searches"],
  follows: ["follow"],
  teamsDeleted: ["team"],
  organizationRequests: ["organization request"],
  shareLinks: ["share link"],
  scoutAnswers: ["note of who you asked", "notes of who you asked"],
  orders: ["order people sent you", "orders people sent you"],
  emailSignups: ["email sign-up"],
  signInLinks: ["unused sign-in link"],
};

/** The sentences the settings page and its confirm say, from one count. */
export function deletionPreviewWords(preview: AccountDeletionPreview) {
  const deleted = (Object.keys(DELETED) as DeletedLine[]).flatMap((line) =>
    preview[line] ? [counted(preview[line], ...DELETED[line])] : [],
  );
  const left = [
    preview.projectsLeft && counted(preview.projectsLeft, "shared project"),
    preview.teamsLeft && counted(preview.teamsLeft, "shared team"),
  ].filter((part): part is string => Boolean(part));
  return {
    /** "3 projects, 5 saved items and your profile" */
    deleted: listOf([...deleted, "your profile"]),
    keys: preview.agentKeys
      ? `${counted(preview.agentKeys, "agent key stops", "agent keys stop")} working.`
      : null,
    left: left.length
      ? `You leave ${listOf(left)}; they stay with the people still on them.`
      : null,
    /** What the confirm checkbox repeats. */
    confirm: preview.projectsDeleted
      ? `I understand my ${counted(preview.projectsDeleted, "project")} will be deleted`
      : preview.savedItems
        ? `I understand my ${counted(preview.savedItems, "saved item")} will be deleted`
        : "I understand my profile will be deleted",
  };
}
