import { handoffOutsideMoveSchema } from "@buffalo/schema";
import { z } from "zod";

import { BodyReadError, parseJsonBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { RecordRuleBroken } from "@/projectRecord/core";
import { moveByLink, readByLink } from "@/projectRecord/handoffStore";
import { RECORD_ERROR_STATUS } from "@/projectRecord/http";
import { adminDb } from "@/services/firebaseAdmin";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

interface RouteContext {
  params: Promise<{ token: string }>;
}

/** A page with no sign-in: a modest budget per address. */
const LINK_BUDGET = 30;

async function linkRoute(
  request: Request,
  operation: () => Promise<Response>,
): Promise<Response> {
  const limited = await enforceApiRateLimit(request, undefined, {
    limit: LINK_BUDGET,
  });
  if (!limited.allowed) {
    return limited.response;
  }
  try {
    return await operation();
  } catch (error) {
    if (error instanceof RecordRuleBroken) {
      return buildJson(
        { error: error.message },
        RECORD_ERROR_STATUS[error.code],
      );
    }
    if (error instanceof BodyReadError || error instanceof SyntaxError) {
      return buildJson({ error: "Send one JSON object" }, 400);
    }
    if (error instanceof z.ZodError) {
      return buildJson(
        { error: error.issues[0]?.message ?? "Invalid request" },
        400,
      );
    }
    console.error(
      "[handoff-link] failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return buildJson({ error: "Unable to complete this." }, 503);
  }
}

/**
 * GET /api/handoffs/link/:token: what someone outside a project was handed,
 * by the private link the asker passed on. No sign-in; only the ask, its
 * detail, address, done-when and moves.
 */
export function GET(request: Request, context: RouteContext) {
  return linkRoute(request, async () => {
    const { token } = await context.params;
    const handoff = await readByLink(adminDb, token);
    return handoff
      ? buildJson({ handoff }, 200)
      : buildJson({ error: "This link isn't open" }, 404);
  });
}

/**
 * POST /api/handoffs/link/:token { state, message?, artifacts? }: on it
 * (working), a question (input-required), done with a link (completed), or
 * declined (failed).
 */
export function POST(request: Request, context: RouteContext) {
  return linkRoute(request, async () => {
    const { token } = await context.params;
    const move = await parseJsonBody(request, handoffOutsideMoveSchema, {
      maxBytes: 16_384,
      requireJson: true,
      requireBody: true,
      cancelFailure: "propagate",
    });
    return buildJson(
      { handoff: await moveByLink(adminDb, token, move, new Date()) },
      200,
    );
  });
}
