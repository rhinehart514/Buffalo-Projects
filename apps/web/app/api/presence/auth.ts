import { ZodError } from "zod";

import { selectBuilderIdentity } from "@/builders/requestIdentity";
import { jsonResponse } from "@/lib/http/response";
import { PresenceError } from "@/presence/store";
import { enforce } from "@/services/http/rateLimit";
import { logger } from "@/utils/logger";

/**
 * Showing up is the person's own record, so either their signed-in session or
 * an API key they made (their CLI, MCP or agent) may read and write it.
 */
export async function presenceRequest(
  request: Request,
  run: (uid: string) => Promise<Response>,
  write = false,
): Promise<Response> {
  const subject = await selectBuilderIdentity(request, "session-or-key");
  if (!subject) {
    return jsonResponse(
      { error: "Sign in to say you're going." },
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
    if (error instanceof PresenceError) {
      return jsonResponse({ error: error.message }, { status: error.status });
    }
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return jsonResponse(
        { error: "That request isn't readable." },
        { status: 400 },
      );
    }
    logger.error("presence request failed", error);
    return jsonResponse(
      { error: "That didn't save. Try again." },
      { status: 500 },
    );
  }
}
