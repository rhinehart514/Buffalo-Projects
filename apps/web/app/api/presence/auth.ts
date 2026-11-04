import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyBuilderSubject } from "@/lib/networkAuth";
import { enforce } from "@/lib/rateLimit";
import { PresenceError } from "@/presence/store";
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
  const subject =
    (await verifyBuilderSubject(request)) ?? (await verifyApiKey(request));
  if (!subject) {
    return NextResponse.json(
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
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof ZodError || error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "That request isn't readable." },
        { status: 400 },
      );
    }
    logger.error("presence request failed", error);
    return NextResponse.json(
      { error: "That didn't save. Try again." },
      { status: 500 },
    );
  }
}
