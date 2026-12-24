import { ZodError } from "zod";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { jsonResponse } from "@/lib/http/response";
import { feedbackInputSchema } from "@/releases/feedback/feedback";
import { listFeedback, sendFeedback } from "@/releases/feedback/feedbackStore";
import { adminDb } from "@/services/firebaseAdmin";
import { enforce } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function asPerson(
  request: Request,
  write: boolean,
  run: (uid: string) => Promise<Response>,
): Promise<Response> {
  const subject = await selectBuilderIdentity(request, "session");
  if (!subject) {
    return jsonResponse(
      { error: "Sign in to send feedback." },
      { status: 401 },
    );
  }
  const limited = await enforce(write ? "api.write" : "api.read", subject.uid);
  if (limited) {
    return limited;
  }
  try {
    return await run(subject.uid);
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return jsonResponse(
        { error: "Write a note before sending." },
        { status: 400 },
      );
    }
    logger.error("feedback request failed", error);
    return jsonResponse(
      { error: "That didn't send. Try again." },
      { status: 500 },
    );
  }
}

/** GET /api/feedback: the signed-in person's notes and any replies. */
export function GET(request: Request) {
  return asPerson(request, false, async (uid) =>
    jsonResponse({ notes: await listFeedback(adminDb, uid) }),
  );
}

/** POST /api/feedback { kind, text }: a note a person reads within 24–48 hours. */
export function POST(request: Request) {
  return asPerson(request, true, async (uid) => {
    const input = feedbackInputSchema.parse(await request.json());
    const note = await sendFeedback(adminDb, uid, input, new Date());
    return jsonResponse({ note }, { status: 201 });
  });
}
