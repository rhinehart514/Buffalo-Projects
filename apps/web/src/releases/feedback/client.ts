import { z } from "zod";

import {
  feedbackNoteSchema,
  feedbackViewSchema,
  type FeedbackInput,
  type FeedbackNote,
} from "./feedback";

import { getIdToken } from "@/services/http/getIdToken";

const errorSchema = z.object({ error: z.string() });

async function call<T>(
  schema: z.ZodType<T>,
  init: RequestInit = {},
): Promise<T> {
  const token = await getIdToken();
  if (!token) {
    throw new Error("Sign in to send feedback.");
  }
  const response = await fetch("/api/feedback", {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(20000),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const failed = errorSchema.safeParse(data);
    throw new Error(
      failed.success ? failed.data.error : "That didn't send. Try again.",
    );
  }
  return schema.parse(data);
}

export async function fetchFeedback(): Promise<FeedbackNote[]> {
  return (await call(feedbackViewSchema)).notes;
}

export async function postFeedback(
  input: FeedbackInput,
): Promise<FeedbackNote> {
  const sent = await call(z.object({ note: feedbackNoteSchema }), {
    method: "POST",
    body: JSON.stringify(input),
  });
  return sent.note;
}
