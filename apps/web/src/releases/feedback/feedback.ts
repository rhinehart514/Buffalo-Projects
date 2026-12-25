import { z } from "zod";

export const FEEDBACK_MAX = 2000;

/** How soon a person answers a note. */
export const REPLY_PROMISE = {
  short: "24–48h",
  long: "24–48 hours",
} as const;

/** What the Feedback tab sends: a kind and a note in the person's words. */
export const feedbackInputSchema = z.object({
  kind: z.enum(["broken", "idea"]),
  text: z.string().trim().min(1).max(FEEDBACK_MAX),
});
export type FeedbackInput = z.infer<typeof feedbackInputSchema>;
export type FeedbackKind = FeedbackInput["kind"];

export const feedbackReplySchema = z.object({
  text: z.string(),
  /** The person who replied, by first name. */
  by: z.string(),
  at: z.string(),
});

export const feedbackNoteSchema = z.object({
  id: z.string(),
  kind: z.enum(["broken", "idea"]),
  text: z.string(),
  sentAt: z.string(),
  reply: feedbackReplySchema.nullable(),
});
export type FeedbackNote = z.infer<typeof feedbackNoteSchema>;

export const feedbackViewSchema = z.object({
  notes: z.array(feedbackNoteSchema),
});

export const SEND_LABEL: Record<FeedbackKind, string> = {
  broken: "Send report",
  idea: "Send idea",
};

/** "replied in 19 hours", from the note and its reply. */
export function repliedIn(note: FeedbackNote): string | null {
  if (!note.reply) {
    return null;
  }
  const hours = Math.max(
    1,
    Math.round(
      (Date.parse(note.reply.at) - Date.parse(note.sentAt)) / 3_600_000,
    ),
  );
  return hours < 48
    ? `replied in ${hours} ${hours === 1 ? "hour" : "hours"}`
    : `replied in ${Math.round(hours / 24)} days`;
}
