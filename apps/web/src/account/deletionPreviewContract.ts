import { accountKeptSchema } from "@buffalo/schema";
import type { z } from "zod";

import { counted } from "@/lib/counted";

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

function list(parts: readonly string[]) {
  if (parts.length <= 1) {
    return parts.join("");
  }
  return `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
}

/** The sentences the settings page and its confirm say, from one count. */
export function deletionPreviewWords(preview: AccountDeletionPreview) {
  const deleted = [
    preview.projectsDeleted && counted(preview.projectsDeleted, "project"),
    preview.savedItems && counted(preview.savedItems, "saved item"),
    preview.savedSearches &&
      counted(preview.savedSearches, "saved search", "saved searches"),
    preview.follows && counted(preview.follows, "follow"),
    preview.teamsDeleted && counted(preview.teamsDeleted, "team"),
    preview.organizationRequests &&
      counted(preview.organizationRequests, "organization request"),
    preview.shareLinks && counted(preview.shareLinks, "share link"),
    preview.emailSignups && counted(preview.emailSignups, "email sign-up"),
    preview.signInLinks && counted(preview.signInLinks, "unused sign-in link"),
  ].filter((part): part is string => Boolean(part));
  const left = [
    preview.projectsLeft && counted(preview.projectsLeft, "shared project"),
    preview.teamsLeft && counted(preview.teamsLeft, "shared team"),
  ].filter((part): part is string => Boolean(part));
  return {
    /** "3 projects, 5 saved items and your profile" */
    deleted: list([...deleted, "your profile"]),
    keys: preview.agentKeys
      ? `${counted(preview.agentKeys, "agent key stops", "agent keys stop")} working.`
      : null,
    left: left.length
      ? `You leave ${list(left)}; they stay with the people still on them.`
      : null,
    /** What the confirm checkbox repeats. */
    confirm: preview.projectsDeleted
      ? `I understand my ${counted(preview.projectsDeleted, "project")} will be deleted`
      : preview.savedItems
        ? `I understand my ${counted(preview.savedItems, "saved item")} will be deleted`
        : "I understand my profile will be deleted",
  };
}
