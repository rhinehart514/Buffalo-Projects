import "server-only";

import { z } from "zod";

import { RecordRuleBroken } from "./core";
import { RECORD_ERROR_STATUS } from "./http";
import { orderPagesOpen } from "./orderPageStore";

import { BodyReadError, parseJsonBody } from "@/lib/http/body";
import { buildJson } from "@/lib/http/response";
import { enforceApiRateLimit } from "@/services/http/requestRateLimit";

// The way in for a buyer, who has no account: the link is what lets them in.

/** Every order page route answers 404 until ORDER_PAGES_OPEN=1. */
export function orderPagesClosed(): Response | null {
  return orderPagesOpen() ? null : buildJson({ error: "Not found" }, 404);
}

/** A page with no sign-in: a modest budget per address. */
const BUYER_BUDGET = 30;

export async function buyerRoute(
  request: Request,
  operation: () => Promise<Response>,
): Promise<Response> {
  const closed = orderPagesClosed();
  if (closed) {
    return closed;
  }
  const limited = await enforceApiRateLimit(request, undefined, {
    limit: BUYER_BUDGET,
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
      "[order-page] failed",
      error instanceof Error ? error.name : "UnknownError",
    );
    return buildJson({ error: "That didn’t work. Try again." }, 503);
  }
}

/** Thirty items and a note fit in 16 KiB. */
export function readBuyerBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  return parseJsonBody(request, schema, {
    maxBytes: 16_384,
    requireJson: true,
    requireBody: true,
    cancelFailure: "propagate",
  });
}
